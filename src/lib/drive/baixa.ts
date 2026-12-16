import "server-only";
import { listarDrive, type ArquivoDrive } from "./google";
import { criarClienteAdmin } from "@/lib/supabase/admin";

// Padroniza texto para comparar nomes (sem acento, maiúsculas, só letras/números)
export function normalizar(v: string) {
  return v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

const SUFIXOS = / (LTDA|ME|EPP|EIRELI|S A|SA|SLU|MEI)$/;
const semSufixo = (v: string) => {
  let s = normalizar(v);
  while (SUFIXOS.test(s)) s = s.replace(SUFIXOS, "");
  return s;
};

type Cliente = { id: string; cnpj: string; razao_social: string; nome_fantasia: string | null };
type Obrigacao = { id: string; nome: string; palavras_drive: string[] };
type Tarefa = { id: string; cliente_id: string; obrigacao_id: string; competencia: string; status: string };

export type ResultadoBaixa = { lidos: number; novos: number; baixas: number; semCorrespondencia: number; detalhes: string[] };

// Lê os PDFs da pasta FISCAL (e subpastas) e conclui as tarefas correspondentes.
// Regra: cliente pelo CNPJ no nome do arquivo (ex.: PGDASD-DAS-<CNPJ 8 dígitos><AAAAMM>) ou pelo nome da pasta do cliente;
// competência pelo nome do arquivo ou pela pasta MM-AAAA; obrigação pelas palavras cadastradas em Obrigações.
export async function baixarPeloDrive(diasAtras = 60): Promise<ResultadoBaixa> {
  const raiz = process.env.DRIVE_PASTA_RAIZ;
  if (!raiz) throw new Error("DRIVE_PASTA_RAIZ não configurada na Vercel.");
  const db = criarClienteAdmin();

  const desde = new Date(Date.now() - diasAtras * 86400e3).toISOString();
  const [pastas, arquivos] = await Promise.all([
    listarDrive("mimeType = 'application/vnd.google-apps.folder'"),
    listarDrive(`mimeType = 'application/pdf' and createdTime > '${desde}'`),
  ]);
  const pasta = new Map(pastas.map((p) => [p.id, p]));

  // Caminho de pastas até a raiz; arquivos fora da raiz são ignorados
  const caminho = (a: ArquivoDrive) => {
    const nomes: string[] = [];
    let atual = a.parents?.[0];
    for (let i = 0; atual && i < 12; i++) {
      if (atual === raiz) return nomes;
      const p = pasta.get(atual);
      if (!p) return null;
      nomes.unshift(p.name);
      atual = p.parents?.[0];
    }
    return null;
  };

  const ids = arquivos.map((a) => a.id);
  const [{ data: vistos }, { data: clientes }, { data: obrigacoes }] = await Promise.all([
    ids.length ? db.from("drive_arquivos").select("arquivo_id").in("arquivo_id", ids) : Promise.resolve({ data: [] }),
    db.from("clientes").select("id, cnpj, razao_social, nome_fantasia").eq("ativo", true),
    db.from("obrigacoes").select("id, nome, palavras_drive").eq("ativo", true),
  ]);
  const jaVisto = new Set((vistos ?? []).map((v: { arquivo_id: string }) => v.arquivo_id));
  const listaClientes = (clientes ?? []) as Cliente[];
  const listaObrig = ((obrigacoes ?? []) as Obrigacao[]).filter((o) => o.palavras_drive.length > 0);

  const res: ResultadoBaixa = { lidos: arquivos.length, novos: 0, baixas: 0, semCorrespondencia: 0, detalhes: [] };

  for (const a of arquivos) {
    if (jaVisto.has(a.id)) continue;
    const pastasDoArquivo = caminho(a);
    if (!pastasDoArquivo) continue; // fora da pasta FISCAL
    res.novos++;
    const nome = normalizar(a.name);

    // Obrigação
    const obrig = listaObrig.find((o) => o.palavras_drive.some((p) => nome.includes(normalizar(p))));

    // Competência: AAAAMM logo após o CNPJ (DAS) ou pasta MM-AAAA
    let competencia: string | null = null;
    const das = a.name.match(/PGDASD-DAS-(\d{8})(\d{4})(\d{2})/i);
    if (das) competencia = `${das[2]}-${das[3]}-01`;
    if (!competencia) {
      const p = [...pastasDoArquivo].reverse().find((n) => /^\d{2}[-_ ]\d{4}$/.test(n.trim()));
      if (p) competencia = `${p.trim().slice(3, 7)}-${p.trim().slice(0, 2)}-01`;
    }

    // Cliente: CNPJ no nome do arquivo; senão nome de alguma pasta do caminho
    let cliente: Cliente | undefined;
    const cnpj14 = a.name.replace(/\D/g, " ").match(/\b\d{14}\b/)?.[0];
    if (das) cliente = listaClientes.find((c) => c.cnpj.startsWith(das[1]));
    else if (cnpj14) cliente = listaClientes.find((c) => c.cnpj === cnpj14);
    if (!cliente) {
      for (const n of pastasDoArquivo) {
        const alvo = semSufixo(n);
        cliente = listaClientes.find((c) => semSufixo(c.razao_social) === alvo || (c.nome_fantasia && semSufixo(c.nome_fantasia) === alvo));
        if (cliente) break;
      }
    }

    let tarefaId: string | null = null;
    let resultado = "sem correspondência";
    if (obrig && cliente && competencia) {
      const { data } = await db
        .from("tarefas")
        .select("id, cliente_id, obrigacao_id, competencia, status")
        .eq("cliente_id", cliente.id)
        .eq("obrigacao_id", obrig.id)
        .eq("competencia", competencia)
        .maybeSingle();
      const t = data as Tarefa | null;
      if (!t) resultado = "tarefa não encontrada";
      else if (t.status === "concluida") {
        tarefaId = t.id;
        resultado = "já estava concluída";
      } else {
        const { error } = await db
          .from("tarefas")
          .update({ status: "concluida", concluida_em: a.createdTime, arquivo_url: a.webViewLink, arquivo_nome: a.name })
          .eq("id", t.id);
        tarefaId = t.id;
        resultado = error ? "erro ao concluir" : "baixa automática";
        if (!error) {
          res.baixas++;
          res.detalhes.push(`${obrig.nome} · ${cliente.nome_fantasia || cliente.razao_social} · ${competencia.slice(5, 7)}/${competencia.slice(0, 4)}`);
        }
      }
    } else {
      const falta = [!obrig && "obrigação", !cliente && "cliente", !competencia && "competência"].filter(Boolean).join(", ");
      resultado = `não identificado: ${falta}`;
    }
    if (!tarefaId) res.semCorrespondencia++;

    // Só registra como visto o que foi resolvido; o resto tenta de novo na próxima leitura
    if (tarefaId) {
      await db.from("drive_arquivos").upsert({
        arquivo_id: a.id,
        nome: a.name,
        caminho: pastasDoArquivo.join(" / "),
        criado_drive: a.createdTime,
        tarefa_id: tarefaId,
        resultado,
      });
    }
  }
  return res;
}
