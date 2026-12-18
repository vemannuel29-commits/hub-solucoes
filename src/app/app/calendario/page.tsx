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
type Linha = Pick<Tarefa, "id" | "titulo" | "vencimento" | "status" | "cliente_id" | "responsavel_id" | "competencia" | "arquivo_url" | "arquivo_nome" | "concluida_em"> & {
  obrigacao_id: string | null;
  obrigacoes: { nome: string; meta_dias: number } | null;
  ref: string; // data usada no calendário (vencimento ou meta interna)
};
type Situacao = "fora" | "hoje" | "dentro" | "ok" | "okAtraso";
const SITUACOES: { chave: Situacao; rotulo: string; bolinha: string }[] = [
  { chave: "fora", rotulo: "Fora do prazo", bolinha: "bg-red-600 text-white" },
  { chave: "hoje", rotulo: "Vence hoje", bolinha: "bg-amber-400 text-amber-950" },
  { chave: "dentro", rotulo: "Dentro do prazo", bolinha: "bg-slate-300 text-slate-800" },
  { chave: "ok", rotulo: "Concluído no prazo", bolinha: "bg-emerald-300 text-emerald-950" },
  { chave: "okAtraso", rotulo: "Concluído fora do prazo", bolinha: "bg-rose-300 text-rose-950" },
];
const BOLINHA = Object.fromEntries(SITUACOES.map((x) => [x.chave, x.bolinha])) as Record<Situacao, string>;

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const aberta = (t: Pick<Tarefa, "status">) => t.status === "pendente" || t.status === "em_andamento";
function situacao(t: Linha, hoje: string): Situacao {
  if (t.status === "concluida") return t.concluida_em && t.concluida_em.slice(0, 10) > t.ref ? "okAtraso" : "ok";
  return t.ref < hoje ? "fora" : t.ref === hoje ? "hoje" : "dentro";
}
function contar(lista: Linha[], hoje: string) {
  const c: Record<Situacao, number> = { fora: 0, hoje: 0, dentro: 0, ok: 0, okAtraso: 0 };
  for (const t of lista) c[situacao(t, hoje)]++;
  return c;
}

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}
function menosDias(data: string, n: number) {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  // Meta que cai no fim de semana volta para a sexta-feira
  if (n > 0) while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return iso(d);
}
function Bolinha({ n, sit, titulo }: { n: number; sit: Situacao; titulo?: string }) {
  return (
    <span title={titulo} className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${BOLINHA[sit]}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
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

// Agrupa por obrigação (Por atividade) ou por cliente
function agruparLista(lista: Linha[], porCliente: boolean, empresa: Map<string, { razao_social: string }>) {
  const grupos = new Map<string, Linha[]>();
  for (const t of lista) {
    const nome = porCliente ? (t.cliente_id ? empresa.get(t.cliente_id)?.razao_social ?? "Cliente" : "Interna") : t.obrigacoes?.nome ?? t.titulo;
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
  const modoMeta = filtros.data === "meta";
  const listaPorCliente = filtros.lista === "cliente";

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
    .select("id, titulo, vencimento, status, cliente_id, responsavel_id, competencia, arquivo_url, arquivo_nome, concluida_em, obrigacao_id, obrigacoes(nome, meta_dias)")
    .gte("vencimento", dias[0])
    .lte("vencimento", modoMeta ? menosDias(dias[dias.length - 1], -40) : dias[dias.length - 1])
    .neq("status", "cancelada")
    .order("vencimento")
    .limit(3000);
  if (ocultarConcluidas) consulta = consulta.in("status", ["pendente", "em_andamento"]);
  if (filtros.responsavel) consulta = consulta.eq("responsavel_id", filtros.responsavel);
  if (filtros.cliente) consulta = consulta.eq("cliente_id", filtros.cliente);
  if (filtros.departamento) consulta = consulta.eq("departamento", filtros.departamento);

  // Pendências de meses anteriores (em aberto, vencidas antes do mês exibido)
  let anteriores = supabase
    .from("tarefas")
    .select("id, titulo, vencimento, status, cliente_id, responsavel_id, competencia, arquivo_url, arquivo_nome, concluida_em, obrigacao_id, obrigacoes(nome, meta_dias)")
    .lt("vencimento", `${mes}-01`)
    .in("status", ["pendente", "em_andamento"])
    .order("vencimento")
    .limit(2000);
  if (filtros.responsavel) anteriores = anteriores.eq("responsavel_id", filtros.responsavel);
  if (filtros.cliente) anteriores = anteriores.eq("cliente_id", filtros.cliente);
  if (filtros.departamento) anteriores = anteriores.eq("departamento", filtros.departamento);

  const [{ data: tarefas }, { data: atrasadasAntes }, { data: equipe }, { data: clientes }] = await Promise.all([
    consulta,
    anteriores,
    supabase.from("perfis").select("id, nome").neq("papel", "cliente").order("nome"),
    supabase.from("clientes").select("id, razao_social, nome_fantasia, cnpj, telefone").eq("ativo", true).order("razao_social"),
  ]);
  const comRef = (t: Linha): Linha => ({ ...t, ref: modoMeta && t.obrigacoes?.meta_dias ? menosDias(t.vencimento, t.obrigacoes.meta_dias) : t.vencimento });
  const lista = ((tarefas ?? []) as unknown as Linha[]).map(comRef).filter((t) => t.ref >= dias[0] && t.ref <= dias[dias.length - 1]);
  const pendAnteriores = ((atrasadasAntes ?? []) as unknown as Linha[]).map(comRef);
  const pessoas = (equipe ?? []) as Pick<Perfil, "id" | "nome">[];
  const empresas = (clientes ?? []) as Pick<Cliente, "id" | "razao_social" | "nome_fantasia" | "cnpj" | "telefone">[];
  const nomePessoa = new Map(pessoas.map((p) => [p.id, p.nome]));
  const empresa = new Map(empresas.map((c) => [c.id, c]));

  const porDia = new Map<string, Linha[]>();
  for (const t of lista) porDia.set(t.ref, [...(porDia.get(t.ref) ?? []), t]);

  // Mantém os filtros ao navegar
  const base = new URLSearchParams();
  for (const k of ["responsavel", "cliente", "departamento", "ocultar", "visao", "data", "lista"]) if (filtros[k]) base.set(k, filtros[k]!);
  const link = (extra: Record<string, string>) => {
    const p = new URLSearchParams(base);
    for (const [k, v] of Object.entries(extra)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    return `/app/calendario?${p.toString()}`;
  };

  const diaSel = filtros.dia && porDia.has(filtros.dia) ? filtros.dia : null;
  const [ano, m] = mes.split("-").map(Number);
  const doMes = lista.filter((t) => t.ref.startsWith(mes));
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
      <Titulo subtitulo="Obrigações do mês por situação. Clique em um dia para ver os clientes e concluir em lote.">Calendário</Titulo>
      {filtros.aviso && <Aviso>{filtros.aviso}</Aviso>}

      <Cartao className="mb-6">
        <form className="grid grid-cols-2 items-end gap-3 md:grid-cols-4">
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
          {ocultarConcluidas && <input type="hidden" name="ocultar" value="1" />}
          {modoMeta && <input type="hidden" name="data" value="meta" />}
          {listaPorCliente && <input type="hidden" name="lista" value="cliente" />}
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
        <div className="mb-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <Cartao semEspaco>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-1">
                <Link href={link({ mes: deslocarMes(mes, -1), dia: "" })} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Mês anterior">
                  <ChevronLeft className="h-5 w-5" />
                </Link>
                <h2 className="w-36 text-center text-base font-semibold text-slate-900">
                  {MESES[m - 1].slice(0, 3)}/{ano}
                </h2>
                <Link href={link({ mes: deslocarMes(mes, 1), dia: "" })} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Próximo mês">
                  <ChevronRight className="h-5 w-5" />
                </Link>
                {mes !== hoje.slice(0, 7) && (
                  <Link href={link({ mes: hoje.slice(0, 7), dia: "" })} className="ml-1 text-sm font-medium text-marca-600 hover:text-marca-700">
                    Hoje
                  </Link>
                )}
              </div>
              <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-xs font-medium">
                <Link href={link({ mes, data: "meta", dia: "" })} className={`rounded-full px-3 py-1.5 ${modoMeta ? "bg-white text-marca-700 shadow-sm" : "text-slate-500"}`}>
                  Meta interna
                </Link>
                <Link href={link({ mes, data: "", dia: "" })} className={`rounded-full px-3 py-1.5 ${!modoMeta ? "bg-white text-marca-700 shadow-sm" : "text-slate-500"}`}>
                  Vencimento
                </Link>
              </div>
              <Link href={link({ mes, ocultar: ocultarConcluidas ? "" : "1" })} className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <span className={`relative h-5 w-9 rounded-full transition ${!ocultarConcluidas ? "bg-marca-600" : "bg-slate-300"}`}>
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${!ocultarConcluidas ? "left-[18px]" : "left-0.5"}`} />
                </span>
                Exibir concluídos
              </Link>
            </div>
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {SEMANA.map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {dias.map((dia, i) => {
                const doDia = porDia.get(dia) ?? [];
                const c = contar(doDia, hoje);
                const foraDoMes = !dia.startsWith(mes);
                const fimDeSemana = i % 7 === 0 || i % 7 === 6;
                const selecionado = dia === diaSel;
                const conteudo = (
                  <>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                        dia === hoje ? "bg-marca-600 text-white" : foraDoMes ? "text-slate-300" : "text-slate-700"
                      }`}
                    >
                      {Number(dia.slice(8))}
                    </span>
                    <div className="mt-1 flex flex-wrap gap-0.5">
                      {SITUACOES.map((x) => (c[x.chave] > 0 ? <Bolinha key={x.chave} n={c[x.chave]} sit={x.chave} titulo={x.rotulo} /> : null))}
                    </div>
                  </>
                );
                const classe = `min-h-20 border-b border-r border-slate-100 p-1.5 ${foraDoMes || fimDeSemana ? "bg-slate-50/70" : "bg-white"} ${
                  selecionado ? "bg-marca-50 ring-2 ring-inset ring-marca-500" : ""
                }`;
                return doDia.length > 0 ? (
                  <Link key={dia} href={`${link({ mes, dia })}#dia`} scroll={false} className={`${classe} block transition hover:bg-marca-50/60`}>
                    {conteudo}
                  </Link>
                ) : (
                  <div key={dia} className={classe}>
                    {conteudo}
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 px-4 py-3 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-slate-600">Em aberto</span>
                {SITUACOES.slice(0, 3).map((x) => (
                  <span key={x.chave} className="flex items-center gap-1.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${x.bolinha}`} /> {x.rotulo}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-slate-600">Concluído</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" /> Dentro do prazo</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-300" /> Fora do prazo</span>
              </div>
              {modoMeta && <p className="w-full">Meta interna = vencimento menos os dias definidos em Obrigações (se cair no fim de semana, volta para sexta).</p>}
            </div>
          </Cartao>

          <Cartao semEspaco>
            <div className="flex gap-1 border-b border-slate-100 px-4">
              {[
                ["", "Por atividade"],
                ["cliente", "Por cliente"],
              ].map(([v, r]) => (
                <Link
                  key={r}
                  href={link({ mes, lista: v })}
                  scroll={false}
                  className={`border-b-2 px-3 py-3 text-sm font-medium ${(v === "cliente") === listaPorCliente ? "border-marca-600 text-marca-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}
                >
                  {r}
                </Link>
              ))}
            </div>
            <div className="max-h-[46rem] overflow-y-auto">
              {pendAnteriores.length > 0 && (
                <details className="border-b border-slate-100">
                  <summary className="flex cursor-pointer items-center justify-between px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50">
                    Meses anteriores
                    <Bolinha n={pendAnteriores.length} sit="fora" />
                  </summary>
                  <ul className="space-y-1.5 px-4 pb-3">
                    {agruparLista(pendAnteriores, listaPorCliente, empresa).map(([nome, itens]) => (
                      <li key={nome} className="flex items-center gap-2 text-xs text-slate-700">
                        <Bolinha n={itens.length} sit="fora" />
                        <span className="truncate">{nome}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {[...porDia.entries()]
                .filter(([d]) => d.startsWith(mes))
                .sort((a, b) => a[0].localeCompare(b[0]))
                .map(([d, itens]) => {
                  const abertos = itens.filter(aberta);
                  const feitosDia = itens.filter((t) => !aberta(t));
                  const data = new Date(`${d}T12:00:00Z`);
                  return (
                    <div key={d} className={`border-b border-slate-100 px-4 py-3 ${d === diaSel ? "bg-marca-50/60" : ""}`}>
                      <Link href={`${link({ mes, dia: d })}#dia`} scroll={false} className="mb-2 flex items-center justify-between text-sm font-semibold text-slate-800 hover:text-marca-700">
                        <span>
                          {SEMANA[data.getUTCDay()].toUpperCase()}, {formatarData(d)}
                        </span>
                        <span className="text-xs font-medium tabular-nums text-slate-500">
                          ✓ {feitosDia.length}/{itens.length}
                        </span>
                      </Link>
                      <ul className="space-y-1.5">
                        {agruparLista(abertos, listaPorCliente, empresa).map(([nome, grupo]) => (
                          <li key={nome} className="flex items-center gap-2 text-xs text-slate-700">
                            <Bolinha n={grupo.length} sit={situacao(grupo[0], hoje)} />
                            <span className="truncate">{nome}</span>
                          </li>
                        ))}
                      </ul>
                      {feitosDia.length > 0 && (
                        <>
                          <p className="mt-2 mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Concluído</p>
                          <ul className="space-y-1.5">
                            {agruparLista(feitosDia, listaPorCliente, empresa).map(([nome, grupo]) => {
                              const atraso = grupo.filter((t) => situacao(t, hoje) === "okAtraso").length;
                              return (
                                <li key={nome} className="flex items-center gap-2 text-xs text-slate-500">
                                  {grupo.length - atraso > 0 && <Bolinha n={grupo.length - atraso} sit="ok" />}
                                  {atraso > 0 && <Bolinha n={atraso} sit="okAtraso" />}
                                  <span className="truncate">{nome}</span>
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      )}
                    </div>
                  );
                })}
              {doMes.length === 0 && <p className="px-4 py-10 text-center text-sm text-slate-500">Nenhuma obrigação neste mês.</p>}
            </div>
          </Cartao>
        </div>
      )}

      {diaSel && (
        <form action={concluirEmLote} id="dia" className="scroll-mt-6">
          <input type="hidden" name="volta" value={link({ mes, dia: diaSel })} />
          <Cartao
            titulo={`${modoMeta ? "Meta interna de" : "Vencimentos de"} ${formatarData(diaSel)}`}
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
                <Tabela cabecalho={["", "Cliente", "Competência", "Vencimento", "Responsável", "Situação", "Contato"]}>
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
                        <Celula className="tabular-nums">{formatarData(t.vencimento)}</Celula>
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
