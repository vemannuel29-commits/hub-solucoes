"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Loader2, UploadCloud, X, XCircle } from "lucide-react";
import { analisarArquivo, enviarArquivo } from "./actions";
import { Botao, Campo, Entrada, Selecao } from "@/components/ui";

type Empresa = { id: string; nome: string; cnpj: string };
type Obrig = { id: string; nome: string; palavras: string[] };
type Linha = {
  chave: string;
  arquivo: File;
  cliente: string;
  obrigacao: string;
  mes: string;
  estado: "lendo" | "pronto" | "enviando" | "ok" | "erro";
  msg?: string;
  lido?: string; // o que foi reconhecido no conteúdo do PDF
};

const LIMITE = 10 * 1024 * 1024;

// Atalhos comuns nos nomes dos recibos -> trecho do nome da obrigação cadastrada
const APELIDOS: [RegExp, string][] = [
  [/sped fiscal|efd icms|efd ipi|sped icms/, "sped fiscal"],
  [/efd contrib|sped contrib|efd pis|pis cofins/, "efd contribu"],
  [/dctf ?web/, "dctfweb"],
  [/reinf/, "reinf"],
  [/pgmei|das mei/, "das-mei"],
  [/pgdasd|das simples/, "das - simples"],
  [/fgts/, "fgts"],
  [/esocial/, "esocial"],
  [/defis/, "defis"],
  [/dirf/, "dirf"],
];

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function adivinhar(nome: string, empresas: Empresa[], obrigs: Obrig[]) {
  const n = normal(nome).replace(/\.pdf$/, "");
  const texto = n.replace(/[^a-z0-9-]+/g, " ");
  const digitos = n.replace(/[^0-9]/g, " ");

  // Cliente: CNPJ completo no nome ou a raiz de 8 dígitos (padrão do PGDAS-D)
  let cliente = "";
  const blocos = digitos.split(" ").filter(Boolean);
  for (const b of blocos) {
    const e =
      empresas.find((x) => x.cnpj && b.includes(x.cnpj)) ??
      empresas.find((x) => x.cnpj && b.length >= 8 && b.startsWith(x.cnpj.slice(0, 8)) && x.cnpj.slice(8, 12) === "0001");
    if (e) {
      cliente = e.id;
      break;
    }
  }

  // Obrigação: palavras cadastradas, apelidos ou o próprio nome da obrigação
  let obrigacao = "";
  const achar = (trecho: string) => obrigs.find((o) => normal(o.nome).includes(trecho));
  for (const o of obrigs) if (o.palavras.some((p) => p && n.includes(normal(p)))) obrigacao ||= o.id;
  if (!obrigacao) for (const [re, trecho] of APELIDOS) if (re.test(texto)) obrigacao ||= achar(trecho)?.id ?? "";
  if (!obrigacao) obrigacao = obrigs.find((o) => texto.includes(normal(o.nome).replace(/[^a-z0-9-]+/g, " ").trim()))?.id ?? "";

  // Competência: MM-AAAA, MM_AAAA, AAAA-MM ou AAAAMM
  let mes = "";
  const m1 = n.match(/(?:^|[^0-9])(0[1-9]|1[0-2])[-_. ]?(20\d{2})(?![0-9])/);
  const m2 = n.match(/(20\d{2})[-_. ]?(0[1-9]|1[0-2])(?:[^0-9]|$|0)/);
  if (m1) mes = `${m1[2]}-${m1[1]}`;
  else if (m2) mes = `${m2[1]}-${m2[2]}`;
  return { cliente, obrigacao, mes };
}

export function EnvioEmLote({
  empresas,
  obrigs,
  padrao,
}: {
  empresas: Empresa[];
  obrigs: Obrig[];
  padrao: { cliente: string; obrigacao: string; mes: string };
}) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const contador = useRef(0);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [concluir, setConcluir] = useState(true);
  const [visivel, setVisivel] = useState(true);
  const [geral, setGeral] = useState(padrao);

  function adicionar(lista: FileList | File[]) {
    const novos: Linha[] = [];
    for (const arquivo of Array.from(lista)) {
      const pdf = arquivo.type === "application/pdf" || arquivo.name.toLowerCase().endsWith(".pdf");
      const palpite = adivinhar(arquivo.name, empresas, obrigs);
      novos.push({
        chave: `${arquivo.name}-${arquivo.size}-${++contador.current}`,
        arquivo,
        cliente: palpite.cliente || geral.cliente,
        obrigacao: palpite.obrigacao || geral.obrigacao,
        mes: palpite.mes || geral.mes,
        estado: !pdf || arquivo.size > LIMITE ? "erro" : "lendo",
        msg: !pdf ? "Não é PDF." : arquivo.size > LIMITE ? "Maior que 10 MB." : undefined,
      });
    }
    setLinhas((l) => [...l.filter((x) => x.estado !== "ok"), ...novos]);
    for (const n of novos) if (n.estado === "lendo") lerConteudo(n);
  }

  // Lê o conteúdo do PDF no servidor: CNPJ, tipo de obrigação e competência
  async function lerConteudo(linha: Linha) {
    const fd = new FormData();
    fd.set("arquivo", linha.arquivo);
    let r: Awaited<ReturnType<typeof analisarArquivo>> = null;
    try {
      r = await analisarArquivo(fd);
    } catch {}
    const partes: string[] = [];
    if (r?.semTexto) partes.push("PDF sem texto (escaneado?)");
    if (r?.cnpjConfere) partes.push("CNPJ ✓");
    else if (r && !r.semTexto) partes.push("CNPJ não reconhecido");
    if (r?.tipo) partes.push(r.tipo);
    if (r?.competencia) partes.push(`competência ${r.competencia.split("-").reverse().join("/")}`);
    setLinhas((l) =>
      l.map((x) =>
        x.chave === linha.chave
          ? {
              ...x,
              estado: "pronto",
              cliente: r?.clienteId ?? x.cliente,
              obrigacao: r?.obrigacaoId ?? x.obrigacao,
              mes: r?.competencia ?? x.mes,
              lido: partes.length ? `Lido no PDF: ${partes.join(" · ")}` : "Não consegui ler o PDF; confira os campos.",
            }
          : x,
      ),
    );
  }

  function alterar(chave: string, campo: "cliente" | "obrigacao" | "mes", valor: string) {
    setLinhas((l) => l.map((x) => (x.chave === chave ? { ...x, [campo]: valor } : x)));
  }

  // Aplica os valores gerais às linhas que ainda estão sem aquele campo
  function aplicarGeral(campo: "cliente" | "obrigacao" | "mes", valor: string) {
    setGeral((g) => ({ ...g, [campo]: valor }));
    setLinhas((l) => l.map((x) => (x.estado === "pronto" && !x[campo] ? { ...x, [campo]: valor } : x)));
  }

  async function enviarTudo() {
    setEnviando(true);
    for (const linha of linhas) {
      if (linha.estado !== "pronto") continue;
      if (!linha.cliente || !linha.obrigacao || !linha.mes) {
        setLinhas((l) => l.map((x) => (x.chave === linha.chave ? { ...x, msg: "Falta cliente, obrigação ou competência." } : x)));
        continue;
      }
      setLinhas((l) => l.map((x) => (x.chave === linha.chave ? { ...x, estado: "enviando", msg: undefined } : x)));
      const fd = new FormData();
      fd.set("cliente_id", linha.cliente);
      fd.set("obrigacao_id", linha.obrigacao);
      fd.set("competencia", linha.mes);
      fd.set("arquivo", linha.arquivo);
      if (concluir) fd.set("concluir", "on");
      if (visivel) fd.set("visivel_cliente", "on");
      let r: { ok: boolean; msg: string };
      try {
        r = await enviarArquivo(fd);
      } catch {
        r = { ok: false, msg: "Falha no envio. Tente de novo." };
      }
      setLinhas((l) => l.map((x) => (x.chave === linha.chave ? { ...x, estado: r.ok ? "ok" : "pronto", msg: r.msg } : x)));
    }
    setEnviando(false);
    router.refresh();
  }

  function soltar(e: DragEvent) {
    e.preventDefault();
    setArrastando(false);
    if (e.dataTransfer.files.length) adicionar(e.dataTransfer.files);
  }

  const prontos = linhas.filter((l) => l.estado === "pronto").length;
  const lendo = linhas.some((l) => l.estado === "lendo");
  const enviados = linhas.filter((l) => l.estado === "ok").length;

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={soltar}
        onClick={() => entrada.current?.click()}
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center text-sm transition ${
          arrastando ? "border-marca-500 bg-marca-50" : "border-slate-300 bg-slate-50 hover:border-marca-500"
        }`}
      >
        <UploadCloud className="h-7 w-7 text-marca-600" />
        <span className="font-medium text-slate-700">Arraste os PDFs aqui</span>
        <span className="text-xs text-slate-500">ou clique para escolher vários de uma vez</span>
        <input
          ref={entrada}
          type="file"
          multiple
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) adicionar(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <p className="text-xs text-slate-500">
        O Hub lê cada PDF e reconhece o cliente pelo CNPJ, o tipo de obrigação (SPED Fiscal, EFD Contribuições, DCTFWeb, PGDAS-D...) e a competência. O que não reconhecer usa os valores abaixo. Confira e clique em Anexar para dar a baixa.
      </p>

      <div className="grid gap-2">
        <Campo rotulo="Cliente (padrão)">
          <Selecao value={geral.cliente} onChange={(e) => aplicarGeral("cliente", e.target.value)}>
            <option value="">Selecione</option>
            {empresas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Selecao>
        </Campo>
        <div className="grid grid-cols-2 gap-2">
          <Campo rotulo="Obrigação (padrão)">
            <Selecao value={geral.obrigacao} onChange={(e) => aplicarGeral("obrigacao", e.target.value)}>
              <option value="">Selecione</option>
              {obrigs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                </option>
              ))}
            </Selecao>
          </Campo>
          <Campo rotulo="Competência (padrão)">
            <Entrada type="month" value={geral.mes} onChange={(e) => aplicarGeral("mes", e.target.value)} />
          </Campo>
        </div>
      </div>

      {linhas.length > 0 && (
        <ul className="flex flex-col gap-2">
          {linhas.map((l) => (
            <li key={l.chave} className="rounded-lg border border-slate-200 p-2.5 text-sm">
              <div className="flex items-center gap-2">
                {l.estado === "ok" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : l.estado === "enviando" || l.estado === "lendo" ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-marca-600" />
                ) : l.estado === "erro" ? (
                  <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                <span className="min-w-0 flex-1 truncate font-medium text-slate-800" title={l.arquivo.name}>
                  {l.arquivo.name}
                </span>
                {l.estado !== "enviando" && l.estado !== "ok" && (
                  <button type="button" onClick={() => setLinhas((x) => x.filter((y) => y.chave !== l.chave))} title="Remover da lista">
                    <X className="h-4 w-4 text-slate-400 hover:text-red-600" />
                  </button>
                )}
              </div>
              {l.estado === "lendo" && <p className="mt-1 text-xs text-marca-700">Lendo o PDF...</p>}
              {l.lido && l.estado === "pronto" && <p className="mt-1 text-xs text-slate-600">{l.lido}</p>}
              {l.estado === "pronto" && (
                <div className="mt-2 grid gap-1.5">
                  <select value={l.cliente} onChange={(e) => alterar(l.chave, "cliente", e.target.value)} className="h-8 rounded-md border border-slate-300 px-2 text-xs">
                    <option value="">Cliente?</option>
                    {empresas.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-[1fr_8.5rem] gap-1.5">
                    <select value={l.obrigacao} onChange={(e) => alterar(l.chave, "obrigacao", e.target.value)} className="h-8 rounded-md border border-slate-300 px-2 text-xs">
                      <option value="">Obrigação?</option>
                      {obrigs.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.nome}
                        </option>
                      ))}
                    </select>
                    <input type="month" value={l.mes} onChange={(e) => alterar(l.chave, "mes", e.target.value)} className="h-8 rounded-md border border-slate-300 px-2 text-xs" />
                  </div>
                </div>
              )}
              {l.msg && <p className={`mt-1 text-xs ${l.estado === "ok" ? "text-emerald-700" : "text-red-600"}`}>{l.msg}</p>}
            </li>
          ))}
        </ul>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={concluir} onChange={(e) => setConcluir(e.target.checked)} className="h-4 w-4 accent-marca-600" />
        Dar baixa na obrigação (concluir a tarefa)
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={visivel} onChange={(e) => setVisivel(e.target.checked)} className="h-4 w-4 accent-marca-600" />
        Cliente pode ver no portal
      </label>
      <Botao type="button" onClick={enviarTudo} disabled={enviando || lendo || prontos === 0}>
        {enviando ? "Enviando..." : lendo ? "Lendo os PDFs..." : prontos > 1 ? `Anexar ${prontos} arquivos` : "Anexar arquivo"}
      </Botao>
      {!enviando && enviados > 0 && prontos === 0 && <p className="text-xs text-emerald-700">{enviados} arquivo(s) anexado(s).</p>}
    </div>
  );
}
