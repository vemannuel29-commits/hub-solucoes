import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { concluirEmLote } from "./actions";
import { BotaoWhatsApp } from "@/components/botao-whatsapp";
import { StatusTarefa } from "@/components/status-tarefa";
import { Aviso, Botao, Campo, Cartao, Celula, Selecao, Tabela, Titulo } from "@/components/ui";
import { formatarCompetencia, formatarData, hojeIso } from "@/lib/formato";
import { exigirEquipe } from "@/lib/sessao";
import { DEPARTAMENTOS, NOME_DEPARTAMENTO, type Cliente, type Perfil, type Tarefa } from "@/lib/tipos";

type Filtros = { [chave: string]: string | undefined };
type Linha = Pick<Tarefa, "id" | "titulo" | "vencimento" | "status" | "cliente_id" | "responsavel_id" | "competencia" | "arquivo_url" | "arquivo_nome"> & {
  obrigacao_id: string | null;
  obrigacoes: { nome: string } | null;
};

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const aberta = (t: Pick<Tarefa, "status">) => t.status === "pendente" || t.status === "em_andamento";

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}
function deslocarMes(mes: string, n: number) {
  const d = new Date(`${mes}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return iso(d).slice(0, 7);
}

// Agrupa as tarefas de um dia por obrigação (ou título, nas avulsas)
function agrupar(lista: Linha[]) {
  const grupos = new Map<string, Linha[]>();
  for (const t of lista) {
    const nome = t.obrigacoes?.nome ?? t.titulo;
    grupos.set(nome, [...(grupos.get(nome) ?? []), t]);
  }
  return [...grupos.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
}

export default async function Calendario({ searchParams }: { searchParams: Promise<Filtros> }) {
  const filtros = await searchParams;
  const { supabase } = await exigirEquipe();
  const hoje = hojeIso();
  const mes = filtros.mes && /^\d{4}-\d{2}$/.test(filtros.mes) ? filtros.mes : hoje.slice(0, 7);
  const ocultarConcluidas = filtros.ocultar === "1";

  // Grade de semanas completas (domingo a sábado) que cobre o mês
  const primeiro = new Date(`${mes}-01T00:00:00Z`);
  const inicio = new Date(primeiro);
  inicio.setUTCDate(1 - primeiro.getUTCDay());
  const ultimo = new Date(`${deslocarMes(mes, 1)}-01T00:00:00Z`);
  ultimo.setUTCDate(0);
  const fim = new Date(ultimo);
  fim.setUTCDate(ultimo.getUTCDate() + (6 - ultimo.getUTCDay()));
  const dias: string[] = [];
  for (const d = new Date(inicio); d <= fim; d.setUTCDate(d.getUTCDate() + 1)) dias.push(iso(d));

  let consulta = supabase
    .from("tarefas")
    .select("id, titulo, vencimento, status, cliente_id, responsavel_id, competencia, arquivo_url, arquivo_nome, obrigacao_id, obrigacoes(nome)")
    .gte("vencimento", dias[0])
    .lte("vencimento", dias[dias.length - 1])
    .neq("status", "cancelada")
    .order("vencimento")
    .limit(3000);
  if (ocultarConcluidas) consulta = consulta.in("status", ["pendente", "em_andamento"]);
  if (filtros.responsavel) consulta = consulta.eq("responsavel_id", filtros.responsavel);
  if (filtros.cliente) consulta = consulta.eq("cliente_id", filtros.cliente);
  if (filtros.departamento) consulta = consulta.eq("departamento", filtros.departamento);

  const [{ data: tarefas }, { data: equipe }, { data: clientes }] = await Promise.all([
    consulta,
    supabase.from("perfis").select("id, nome").neq("papel", "cliente").order("nome"),
    supabase.from("clientes").select("id, razao_social, nome_fantasia, cnpj, telefone").eq("ativo", true).order("razao_social"),
  ]);
  const lista = (tarefas ?? []) as unknown as Linha[];
  const pessoas = (equipe ?? []) as Pick<Perfil, "id" | "nome">[];
  const empresas = (clientes ?? []) as Pick<Cliente, "id" | "razao_social" | "nome_fantasia" | "cnpj" | "telefone">[];
  const nomePessoa = new Map(pessoas.map((p) => [p.id, p.nome]));
  const empresa = new Map(empresas.map((c) => [c.id, c]));

  const porDia = new Map<string, Linha[]>();
  for (const t of lista) porDia.set(t.vencimento, [...(porDia.get(t.vencimento) ?? []), t]);

  // Mantém os filtros ao navegar
  const base = new URLSearchParams();
  for (const k of ["responsavel", "cliente", "departamento", "ocultar", "visao"]) if (filtros[k]) base.set(k, filtros[k]!);
  const link = (extra: Record<string, string>) => {
    const p = new URLSearchParams(base);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `/app/calendario?${p.toString()}`;
  };

  const diaSel = filtros.dia && porDia.has(filtros.dia) ? filtros.dia : null;
  const [ano, m] = mes.split("-").map(Number);
  const doMes = lista.filter((t) => t.vencimento.startsWith(mes));
  const feitas = doMes.filter((t) => t.status === "concluida").length;
  const porCliente = filtros.visao === "clientes";

  // Visão por cliente: uma linha por cliente, uma coluna por obrigação do mês
  const colunas = [...new Set(doMes.filter((t) => t.cliente_id).map((t) => t.obrigacoes?.nome ?? t.titulo))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const linhasCliente = new Map<string, Map<string, Linha>>();
  for (const t of doMes) {
    if (!t.cliente_id) continue;
    const mapa = linhasCliente.get(t.cliente_id) ?? new Map<string, Linha>();
    mapa.set(t.obrigacoes?.nome ?? t.titulo, t);
    linhasCliente.set(t.cliente_id, mapa);
  }
  const clientesDoMes = [...linhasCliente.keys()]
    .map((id) => empresa.get(id))
    .filter((c) => !!c)
    .sort((a, b) => a.razao_social.localeCompare(b.razao_social, "pt-BR"));
  const p = new URLSearchParams(base);
  p.delete("visao");
  p.set("mes", mes);
  const linkVisao = (v: string) => `/app/calendario?${p.toString()}${v ? `&visao=${v}` : ""}`;

  return (
    <>
      <Titulo subtitulo="Vencimentos das obrigações por dia. Clique em um dia para ver os clientes.">Calendário</Titulo>
      {filtros.aviso && <Aviso>{filtros.aviso}</Aviso>}

      <Cartao className="mb-6">
        <form className="grid grid-cols-2 items-end gap-3 md:grid-cols-5">
          <input type="hidden" name="mes" value={mes} />
          <Campo rotulo="Cliente">
            <Selecao name="cliente" defaultValue={filtros.cliente ?? ""}>
              <option value="">Todos</option>
              {empresas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razao_social}
                </option>
              ))}
            </Selecao>
          </Campo>
          <Campo rotulo="Responsável">
            <Selecao name="responsavel" defaultValue={filtros.responsavel ?? ""}>
              <option value="">Todos</option>
              {pessoas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </Selecao>
          </Campo>
          <Campo rotulo="Departamento">
            <Selecao name="departamento" defaultValue={filtros.departamento ?? ""}>
              <option value="">Todos</option>
              {DEPARTAMENTOS.map((d) => (
                <option key={d} value={d}>
                  {NOME_DEPARTAMENTO[d]}
                </option>
              ))}
            </Selecao>
          </Campo>
          <label className="flex h-10 items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" name="ocultar" value="1" defaultChecked={ocultarConcluidas} className="h-4 w-4 accent-marca-600" />
            Ocultar concluídas
          </label>
          <Botao type="submit" variante="secundario">
            Filtrar
          </Botao>
          {porCliente && <input type="hidden" name="visao" value="clientes" />}
        </form>
      </Cartao>

      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1 text-sm">
        <Link href={linkVisao("")} className={`rounded-md px-3 py-1.5 font-medium ${!porCliente ? "bg-marca-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          Por dia
        </Link>
        <Link href={linkVisao("clientes")} className={`rounded-md px-3 py-1.5 font-medium ${porCliente ? "bg-marca-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          Por cliente
        </Link>
      </div>

      {porCliente && (
        <Cartao semEspaco className="mb-6">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <Link href={link({ mes: deslocarMes(mes, -1) })} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Mês anterior">
                <ChevronLeft className="h-5 w-5" />
              </Link>
              <h2 className="w-44 text-center text-base font-semibold text-slate-900">
                {MESES[m - 1]} {ano}
              </h2>
              <Link href={link({ mes: deslocarMes(mes, 1) })} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Próximo mês">
                <ChevronRight className="h-5 w-5" />
              </Link>
            </div>
            <p className="text-sm text-slate-500">
              {clientesDoMes.length} clientes · <span className="font-semibold text-slate-900">{feitas}</span> de {doMes.length} concluídas
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="sticky left-0 bg-slate-50 px-4 py-2.5">Cliente (razão social)</th>
                  {colunas.map((c) => (
                    <th key={c} className="px-3 py-2.5 text-center whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {clientesDoMes.length === 0 && (
                  <tr>
                    <td colSpan={colunas.length + 1} className="px-4 py-8 text-center text-slate-500">
                      Nenhuma obrigação neste mês.
                    </td>
                  </tr>
                )}
                {clientesDoMes.map((c) => {
                  const mapa = linhasCliente.get(c.id)!;
                  return (
                    <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className="sticky left-0 bg-white px-4 py-2">
                        <Link href={`/app/clientes/${c.id}?aba=obrigacoes`} className="font-medium text-slate-900 hover:text-marca-600">
                          {c.razao_social}
                        </Link>
                      </td>
                      {colunas.map((col) => {
                        const t = mapa.get(col);
                        if (!t) return <td key={col} className="px-3 py-2 text-center text-slate-300">—</td>;
                        const cor =
                          t.status === "concluida"
                            ? "bg-emerald-100 text-emerald-700"
                            : t.vencimento < hoje
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800";
                        return (
                          <td key={col} className="px-3 py-2 text-center">
                            <Link
                              href={`${link({ mes, dia: t.vencimento })}#dia`}
                              title={`${col} · vence ${formatarData(t.vencimento)}${t.responsavel_id ? ` · ${nomePessoa.get(t.responsavel_id) ?? ""}` : ""}`}
                              className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${cor}`}
                            >
                              {t.status === "concluida" ? "✓ " : ""}
                              {t.vencimento.slice(8)}/{t.vencimento.slice(5, 7)}
                            </Link>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-4 px-5 py-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-400" /> Atrasada</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> A fazer</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Concluída</span>
            <span>O número é o dia do vencimento. Clique para abrir o dia.</span>
          </div>
        </Cartao>
      )}

      {!porCliente && (
      <Cartao semEspaco className="mb-6">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Link href={link({ mes: deslocarMes(mes, -1) })} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Mês anterior">
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <h2 className="w-44 text-center text-base font-semibold text-slate-900">
              {MESES[m - 1]} {ano}
            </h2>
            <Link href={link({ mes: deslocarMes(mes, 1) })} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Próximo mês">
              <ChevronRight className="h-5 w-5" />
            </Link>
            {mes !== hoje.slice(0, 7) && (
              <Link href={link({ mes: hoje.slice(0, 7) })} className="ml-2 text-sm font-medium text-marca-600 hover:text-marca-700">
                Hoje
              </Link>
            )}
          </div>
          <p className="text-sm text-slate-500">
            <span className="font-semibold text-slate-900">{feitas}</span> de {doMes.length} concluídas no mês
          </p>
        </div>
        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {SEMANA.map((s) => (
            <div key={s} className="py-2">
              {s}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {dias.map((dia) => {
            const doDia = porDia.get(dia) ?? [];
            const grupos = agrupar(doDia);
            const foraDoMes = !dia.startsWith(mes);
            const selecionado = dia === diaSel;
            const conteudo = (
              <>
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                      dia === hoje ? "bg-marca-600 text-white" : foraDoMes ? "text-slate-300" : "text-slate-600"
                    }`}
                  >
                    {Number(dia.slice(8))}
                  </span>
                  {doDia.length > 0 && (
                    <span className="text-[10px] tabular-nums text-slate-400">
                      {doDia.filter((t) => t.status === "concluida").length}/{doDia.length}
                    </span>
                  )}
                </div>
                <div className="space-y-0.5">
                  {grupos.slice(0, 3).map(([nome, itens]) => {
                    const abertas = itens.filter(aberta).length;
                    const concluidas = itens.length - abertas;
                    const atrasado = abertas > 0 && dia < hoje;
                    return (
                      <div key={nome} className="flex items-center gap-1 text-[11px] leading-5">
                        {abertas > 0 && (
                          <span
                            className={`min-w-5 rounded-full px-1 text-center font-semibold tabular-nums ${
                              atrasado ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {abertas}
                          </span>
                        )}
                        {concluidas > 0 && (
                          <span className="min-w-5 rounded-full bg-emerald-100 px-1 text-center font-semibold tabular-nums text-emerald-700">
                            {concluidas}
                          </span>
                        )}
                        <span className="truncate text-slate-600">{nome}</span>
                      </div>
                    );
                  })}
                  {grupos.length > 3 && <p className="text-[11px] font-medium text-marca-600">+{grupos.length - 3} obrigações</p>}
                </div>
              </>
            );
            const classe = `min-h-28 border-b border-r border-slate-100 p-1.5 md:p-2 ${foraDoMes ? "bg-slate-50/60" : "bg-white"} ${
              selecionado ? "ring-2 ring-inset ring-marca-500" : ""
            }`;
            return doDia.length > 0 ? (
              <Link key={dia} href={`${link({ mes, dia })}#dia`} scroll={false} className={`${classe} block transition hover:bg-marca-50/50`}>
                {conteudo}
              </Link>
            ) : (
              <div key={dia} className={classe}>
                {conteudo}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-4 px-5 py-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-400" /> Atrasadas</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> A fazer</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Concluídas</span>
        </div>
      </Cartao>
      )}

      {diaSel && (
        <form action={concluirEmLote} id="dia" className="scroll-mt-6">
          <input type="hidden" name="volta" value={link({ mes, dia: diaSel })} />
          <Cartao
            titulo={`Vencimentos de ${formatarData(diaSel)}`}
            descricao="Marque os clientes já entregues e conclua de uma vez"
            acao={<Botao type="submit">Concluir selecionadas</Botao>}
            semEspaco
          >
            {agrupar(porDia.get(diaSel) ?? []).map(([nome, itens]) => (
              <div key={nome} className="border-t border-slate-100 first:border-t-0">
                <div className="flex items-center justify-between bg-slate-50/70 px-5 py-2.5">
                  <h3 className="text-sm font-semibold text-slate-900">{nome}</h3>
                  <span className="text-xs text-slate-500">
                    {itens.filter((t) => t.status === "concluida").length}/{itens.length} concluídas
                  </span>
                </div>
                <Tabela cabecalho={["", "Cliente", "Competência", "Responsável", "Situação", "Contato"]}>
                  {itens.map((t) => {
                    const c = t.cliente_id ? empresa.get(t.cliente_id) : null;
                    return (
                      <tr key={t.id}>
                        <Celula className="w-10">
                          {aberta(t) && <input type="checkbox" name="ids" value={t.id} className="h-4 w-4 accent-marca-600" aria-label="Selecionar" />}
                        </Celula>
                        <Celula>
                          {c ? (
                            <Link href={`/app/clientes/${c.id}`} className="font-medium text-slate-900 hover:text-marca-600">
                              {c.razao_social}
                            </Link>
                          ) : (
                            <span className="text-slate-400">Interna</span>
                          )}
                        </Celula>
                        <Celula className="tabular-nums">{t.competencia ? formatarCompetencia(t.competencia) : "-"}</Celula>
                        <Celula>{t.responsavel_id ? nomePessoa.get(t.responsavel_id) ?? "-" : <span className="text-slate-400">Sem responsável</span>}</Celula>
                        <Celula>
                          <div className="flex items-center gap-2">
                            <StatusTarefa tarefa={t} />
                            {t.arquivo_url && (
                              <a href={t.arquivo_url} target="_blank" rel="noopener noreferrer" title={t.arquivo_nome ?? "Arquivo no Drive"} className="text-xs font-medium text-marca-600 hover:underline">
                                Arquivo
                              </a>
                            )}
                          </div>
                        </Celula>
                        <Celula className="whitespace-nowrap">
                          {c && (
                            <div className="flex items-center gap-2">
                              <BotaoWhatsApp
                                telefone={c.telefone}
                                rotulo="WhatsApp"
                                texto={`Olá, ${c.nome_fantasia || c.razao_social}! Referente a ${nome}${
                                  t.competencia ? ` (competência ${formatarCompetencia(t.competencia)})` : ""
                                }, com vencimento em ${formatarData(t.vencimento)}: `}
                              />
                              <Link
                                href={`/app/solicitacoes?${new URLSearchParams({ cliente: c.id, tarefa: t.id, assunto: `${nome}${t.competencia ? ` ${formatarCompetencia(t.competencia)}` : ""}` }).toString()}#novo`}
                                className="text-xs font-medium text-marca-600 hover:underline"
                              >
                                Registrar atendimento
                              </Link>
                              {t.obrigacao_id && t.competencia && (
                                <Link
                                  href={`/app/arquivos?${new URLSearchParams({ cliente: c.id, obrigacao: t.obrigacao_id, mes: t.competencia.slice(0, 7) }).toString()}#enviar`}
                                  className="text-xs font-medium text-marca-600 hover:underline"
                                >
                                  Anexar arquivo
                                </Link>
                              )}
                            </div>
                          )}
                        </Celula>
                      </tr>
                    );
                  })}
                </Tabela>
              </div>
            ))}
          </Cartao>
        </form>
      )}
    </>
  );
}
