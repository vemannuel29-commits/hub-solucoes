import Link from "next/link";
import { FileText } from "lucide-react";
import { enviarRecibo, excluirRecibo } from "./actions";
import { Aviso, Botao, Campo, Cartao, Celula, Entrada, Etiqueta, Selecao, Tabela, Titulo } from "@/components/ui";
import { formatarCompetencia, formatarData, hojeIso } from "@/lib/formato";
import { exigirEquipe } from "@/lib/sessao";
import type { Cliente, Obrigacao, Perfil } from "@/lib/tipos";

type Filtros = { [chave: string]: string | undefined };
type Recibo = {
  id: string;
  cliente_id: string;
  obrigacao_id: string | null;
  nome: string;
  competencia: string | null;
  visivel_cliente: boolean;
  enviado_por: string | null;
  criado_em: string;
};

function mesAnterior(hoje: string) {
  const d = new Date(`${hoje.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
}

export default async function Arquivos({ searchParams }: { searchParams: Promise<Filtros> }) {
  const f = await searchParams;
  const { supabase } = await exigirEquipe();
  const competenciaPadrao = mesAnterior(hojeIso());

  let consulta = supabase
    .from("documentos")
    .select("id, cliente_id, obrigacao_id, nome, competencia, visivel_cliente, enviado_por, criado_em")
    .eq("categoria", "recibo")
    .order("criado_em", { ascending: false })
    .limit(300);
  if (f.cliente) consulta = consulta.eq("cliente_id", f.cliente);
  if (f.obrigacao) consulta = consulta.eq("obrigacao_id", f.obrigacao);
  if (f.mes && /^\d{4}-\d{2}$/.test(f.mes)) consulta = consulta.eq("competencia", `${f.mes}-01`);

  const [{ data: recibos }, { data: clientes }, { data: obrigacoes }, { data: equipe }] = await Promise.all([
    consulta,
    supabase.from("clientes").select("id, razao_social, nome_fantasia, cnpj").eq("ativo", true).order("razao_social"),
    supabase.from("obrigacoes").select("id, nome, ativo").order("nome"),
    supabase.from("perfis").select("id, nome").neq("papel", "cliente"),
  ]);
  const lista = (recibos ?? []) as Recibo[];
  const empresas = (clientes ?? []) as Pick<Cliente, "id" | "razao_social" | "nome_fantasia" | "cnpj">[];
  const obrigs = (obrigacoes ?? []) as Pick<Obrigacao, "id" | "nome" | "ativo">[];
  const nomeCliente = new Map(empresas.map((c) => [c.id, c.nome_fantasia || c.razao_social]));
  const nomeObrig = new Map(obrigs.map((o) => [o.id, o.nome]));
  const nomePessoa = new Map(((equipe ?? []) as Pick<Perfil, "id" | "nome">[]).map((p) => [p.id, p.nome]));

  return (
    <>
      <Titulo subtitulo="Recibos e arquivos de entrega (SPED, EFD ICMS/IPI, EFD Contribuições, DCTFWeb, EFD-Reinf...) por cliente e competência">
        Arquivos das obrigações acessórias
      </Titulo>
      {f.erro && <Aviso>{f.erro}</Aviso>}
      {f.ok && <Aviso tipo="ok">{f.ok}</Aviso>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Cartao semEspaco>
            <form className="grid grid-cols-2 items-end gap-3 border-b border-slate-100 p-4 md:grid-cols-4">
              <Campo rotulo="Cliente">
                <Selecao name="cliente" defaultValue={f.cliente ?? ""}>
                  <option value="">Todos</option>
                  {empresas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_fantasia || c.razao_social}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Obrigação">
                <Selecao name="obrigacao" defaultValue={f.obrigacao ?? ""}>
                  <option value="">Todas</option>
                  {obrigs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nome}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Competência">
                <Entrada type="month" name="mes" defaultValue={f.mes ?? ""} />
              </Campo>
              <Botao type="submit" variante="secundario">
                Filtrar
              </Botao>
            </form>
            <Tabela cabecalho={["Cliente", "Obrigação", "Compet.", "Arquivo", "Enviado", "Portal", ""]} vazio={lista.length === 0}>
              {lista.map((r) => (
                <tr key={r.id}>
                  <Celula>
                    <Link href={`/app/clientes/${r.cliente_id}`} className="font-medium text-slate-900 hover:text-marca-600">
                      {nomeCliente.get(r.cliente_id) ?? "-"}
                    </Link>
                  </Celula>
                  <Celula>{r.obrigacao_id ? nomeObrig.get(r.obrigacao_id) ?? "-" : "-"}</Celula>
                  <Celula className="tabular-nums">{formatarCompetencia(r.competencia)}</Celula>
                  <Celula>
                    <a href={`/arquivo/${r.id}`} target="_blank" className="inline-flex max-w-56 items-center gap-1.5 text-marca-600 hover:underline">
                      <FileText className="h-4 w-4 shrink-0" />
                      <span className="truncate">{r.nome}</span>
                    </a>
                  </Celula>
                  <Celula className="whitespace-nowrap text-xs text-slate-500">
                    {formatarData(r.criado_em)}
                    {r.enviado_por && <span className="block">{nomePessoa.get(r.enviado_por)}</span>}
                  </Celula>
                  <Celula>{r.visivel_cliente ? <Etiqueta cor="verde">Visível</Etiqueta> : <Etiqueta>Oculto</Etiqueta>}</Celula>
                  <Celula>
                    <form action={excluirRecibo}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="text-xs text-red-600 hover:underline">Excluir</button>
                    </form>
                  </Celula>
                </tr>
              ))}
            </Tabela>
          </Cartao>
        </div>

        <div id="enviar" className="scroll-mt-6">
          <Cartao titulo="Anexar arquivo" descricao="PDF até 10 MB. Conclui a tarefa da obrigação no mês, se existir.">
            <form action={enviarRecibo} className="flex flex-col gap-3">
              <Campo rotulo="Cliente">
                <Selecao name="cliente_id" defaultValue={f.cliente ?? ""} required>
                  <option value="">Selecione</option>
                  {empresas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_fantasia || c.razao_social}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Obrigação">
                <Selecao name="obrigacao_id" defaultValue={f.obrigacao ?? ""} required>
                  <option value="">Selecione</option>
                  {obrigs
                    .filter((o) => o.ativo)
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nome}
                      </option>
                    ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Competência">
                <Entrada type="month" name="competencia" defaultValue={f.mes ?? competenciaPadrao} required />
              </Campo>
              <Campo rotulo="Arquivo (PDF)">
                <Entrada type="file" name="arquivo" accept="application/pdf,.pdf" required />
              </Campo>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" name="concluir" defaultChecked className="h-4 w-4 accent-marca-600" />
                Concluir a tarefa desta obrigação
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" name="visivel_cliente" defaultChecked className="h-4 w-4 accent-marca-600" />
                Cliente pode ver no portal
              </label>
              <Botao type="submit">Anexar arquivo</Botao>
              <p className="text-xs text-slate-500">
                Não achou a obrigação? Peça ao gestor para cadastrar em <Link href="/app/obrigacoes" className="text-marca-600 hover:underline">Obrigações</Link>.
              </p>
            </form>
          </Cartao>
        </div>
      </div>
    </>
  );
}
