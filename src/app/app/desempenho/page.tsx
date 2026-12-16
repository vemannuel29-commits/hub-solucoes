import Link from "next/link";
import { AlarmClock, CheckCircle2, Clock3, Hourglass } from "lucide-react";
import { Rosca, type Fatia } from "@/components/rosca";
import { Cartao, Celula, Indicador, Tabela, Titulo } from "@/components/ui";
import { hojeIso } from "@/lib/formato";
import { exigirGestor } from "@/lib/sessao";
import type { Perfil, Tarefa } from "@/lib/tipos";

type Linha = Pick<Tarefa, "id" | "vencimento" | "status" | "responsavel_id" | "concluida_em">;
type Placar = { total: number; noPrazo: number; comAtraso: number; atrasadas: number; aVencer: number };

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const dataLocal = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date(ts));
const vazio = (): Placar => ({ total: 0, noPrazo: 0, comAtraso: 0, atrasadas: 0, aVencer: 0 });

function deslocarMes(mes: string, n: number) {
  const d = new Date(`${mes}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

function contar(p: Placar, t: Linha, hoje: string) {
  p.total++;
  if (t.status === "concluida") {
    if (t.concluida_em && dataLocal(t.concluida_em) > t.vencimento) p.comAtraso++;
    else p.noPrazo++;
  } else if (t.vencimento < hoje) p.atrasadas++;
  else p.aVencer++;
}

// Cores de situação (iguais às barras): verde, âmbar, vermelho e cinza
const COR = { noPrazo: "#10b981", comAtraso: "#fbbf24", atrasadas: "#ef4444", aVencer: "#cbd5e1" };
const fatias = (p: Placar): Fatia[] => [
  { rotulo: "No prazo", valor: p.noPrazo, cor: COR.noPrazo },
  { rotulo: "Com atraso", valor: p.comAtraso, cor: COR.comAtraso },
  { rotulo: "Atrasadas", valor: p.atrasadas, cor: COR.atrasadas },
  { rotulo: "A vencer", valor: p.aVencer, cor: COR.aVencer },
];
const pctNoPrazo = (p: Placar) => {
  const feitas = p.noPrazo + p.comAtraso;
  return feitas ? `${Math.round((p.noPrazo / feitas) * 100)}%` : "-";
};

function Barra({ p }: { p: Placar }) {
  if (p.total === 0) return <div className="h-2 rounded-full bg-slate-100" />;
  const pct = (n: number) => `${(n / p.total) * 100}%`;
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
      <div className="bg-emerald-500" style={{ width: pct(p.noPrazo) }} />
      <div className="bg-amber-400" style={{ width: pct(p.comAtraso) }} />
      <div className="bg-red-500" style={{ width: pct(p.atrasadas) }} />
      <div className="bg-slate-300" style={{ width: pct(p.aVencer) }} />
    </div>
  );
}

export default async function Desempenho({ searchParams }: { searchParams: Promise<{ mes?: string; visao?: string }> }) {
  const { mes: mesParam, visao } = await searchParams;
  const pizza = visao === "pizza";
  const { supabase } = await exigirGestor();
  const hoje = hojeIso();
  const mes = mesParam && /^\d{4}-\d{2}$/.test(mesParam) ? mesParam : hoje.slice(0, 7);
  const fim = `${deslocarMes(mes, 1)}-01`;

  const [{ data: tarefas }, { data: equipe }] = await Promise.all([
    supabase
      .from("tarefas")
      .select("id, vencimento, status, responsavel_id, concluida_em")
      .gte("vencimento", `${mes}-01`)
      .lt("vencimento", fim)
      .neq("status", "cancelada")
      .limit(5000),
    supabase.from("perfis").select("id, nome, ativo").neq("papel", "cliente").order("nome"),
  ]);
  const lista = (tarefas ?? []) as Linha[];
  const pessoas = (equipe ?? []) as Pick<Perfil, "id" | "nome" | "ativo">[];

  const geral = vazio();
  const porPessoa = new Map<string, Placar>();
  for (const t of lista) {
    contar(geral, t, hoje);
    const chave = t.responsavel_id ?? "sem";
    if (!porPessoa.has(chave)) porPessoa.set(chave, vazio());
    contar(porPessoa.get(chave)!, t, hoje);
  }
  const linhas = [
    ...pessoas.filter((p) => p.ativo || porPessoa.has(p.id)).map((p) => ({ id: p.id, nome: p.nome, placar: porPessoa.get(p.id) ?? vazio() })),
    ...(porPessoa.has("sem") ? [{ id: "", nome: "Sem responsável", placar: porPessoa.get("sem")! }] : []),
  ].sort((a, b) => b.placar.atrasadas - a.placar.atrasadas || b.placar.total - a.placar.total);

  const entregues = geral.noPrazo + geral.comAtraso;
  const [ano, m] = mes.split("-").map(Number);
  const nav = "rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50";

  return (
    <>
      <Titulo
        subtitulo="Entregas de cada colaborador pelas tarefas com vencimento no mês"
        acao={
          <div className="flex items-center gap-2">
            <div className="mr-3 flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
              <Link href={`/app/desempenho?mes=${mes}`} className={`rounded-md px-3 py-1 ${!pizza ? "bg-marca-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                Tabela
              </Link>
              <Link href={`/app/desempenho?mes=${mes}&visao=pizza`} className={`rounded-md px-3 py-1 ${pizza ? "bg-marca-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                Pizza
              </Link>
            </div>
            <Link href={`/app/desempenho?mes=${deslocarMes(mes, -1)}${pizza ? "&visao=pizza" : ""}`} className={nav}>
              ‹
            </Link>
            <span className="w-36 text-center text-sm font-semibold text-slate-900">
              {MESES[m - 1]} {ano}
            </span>
            <Link href={`/app/desempenho?mes=${deslocarMes(mes, 1)}${pizza ? "&visao=pizza" : ""}`} className={nav}>
              ›
            </Link>
          </div>
        }
      >
        Desempenho da equipe
      </Titulo>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador
          rotulo="Entregues no prazo"
          valor={geral.noPrazo}
          icone={CheckCircle2}
          tom="verde"
          detalhe={entregues ? `${Math.round((geral.noPrazo / entregues) * 100)}% das entregas` : "Nenhuma entrega ainda"}
        />
        <Indicador rotulo="Entregues com atraso" valor={geral.comAtraso} icone={Clock3} tom="ambar" detalhe="Concluídas depois do vencimento" />
        <Indicador rotulo="Atrasadas em aberto" valor={geral.atrasadas} icone={AlarmClock} tom="vermelho" detalhe="Vencidas e não concluídas" />
        <Indicador rotulo="A vencer" valor={geral.aVencer} icone={Hourglass} detalhe={`De ${geral.total} tarefas no mês`} />
      </div>

      {pizza ? (
        <>
          <Cartao titulo="Equipe toda" descricao="Situação das tarefas com vencimento no mês" className="mb-6">
            <Rosca fatias={fatias(geral)} tamanho={200} centro={pctNoPrazo(geral)} />
          </Cartao>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {linhas.map(({ id, nome, placar: p }) => (
              <Cartao
                key={id || "sem"}
                titulo={nome}
                descricao={`${p.total} tarefa(s) no mês`}
                acao={
                  id ? (
                    <Link href={`/app/tarefas?responsavel=${id}&situacao=todas`} className="text-xs font-medium text-marca-600 hover:underline">
                      Ver tarefas
                    </Link>
                  ) : undefined
                }
              >
                <Rosca fatias={fatias(p)} tamanho={140} centro={pctNoPrazo(p)} />
              </Cartao>
            ))}
          </div>
        </>
      ) : (
      <Cartao titulo="Por colaborador" descricao="Clique no nome para ver as tarefas da pessoa" semEspaco>
        <Tabela
          cabecalho={["Colaborador", "Tarefas", "No prazo", "Com atraso", "Atrasadas", "A vencer", "% no prazo", "Andamento"]}
          vazio={linhas.length === 0}
        >
          {linhas.map(({ id, nome, placar: p }) => {
            const feitas = p.noPrazo + p.comAtraso;
            const pct = feitas ? Math.round((p.noPrazo / feitas) * 100) : null;
            return (
              <tr key={id || "sem"}>
                <Celula>
                  {id ? (
                    <Link href={`/app/tarefas?responsavel=${id}&situacao=todas`} className="font-medium text-slate-900 hover:text-marca-600">
                      {nome}
                    </Link>
                  ) : (
                    <span className="text-slate-500">{nome}</span>
                  )}
                </Celula>
                <Celula className="tabular-nums">{p.total}</Celula>
                <Celula className="tabular-nums text-emerald-700">{p.noPrazo}</Celula>
                <Celula className="tabular-nums text-amber-700">{p.comAtraso}</Celula>
                <Celula className={`tabular-nums ${p.atrasadas ? "font-semibold text-red-600" : ""}`}>{p.atrasadas}</Celula>
                <Celula className="tabular-nums">{p.aVencer}</Celula>
                <Celula className="tabular-nums">{pct === null ? "-" : `${pct}%`}</Celula>
                <Celula className="w-48">
                  <Barra p={p} />
                </Celula>
              </tr>
            );
          })}
        </Tabela>
        <div className="flex flex-wrap gap-4 px-5 py-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> No prazo</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Com atraso</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Atrasadas</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> A vencer</span>
        </div>
      </Cartao>
      )}
    </>
  );
}
