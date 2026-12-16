import Link from "next/link";
import { AlarmClock, CalendarClock, MessagesSquare, UserCheck } from "lucide-react";
import { Cartao, Celula, Indicador, Tabela, Titulo } from "@/components/ui";
import { StatusTarefa } from "@/components/status-tarefa";
import { Rosca, type Fatia } from "@/components/rosca";
import { formatarData, hojeIso, somarDias } from "@/lib/formato";
import { exigirEquipe } from "@/lib/sessao";
import type { Perfil, Tarefa } from "@/lib/tipos";

function saudacao() {
  const hora = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Fortaleza" }).format(new Date()));
  return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Painel() {
  const { supabase, perfil } = await exigirEquipe();
  const hoje = hojeIso();
  const em7 = somarDias(hoje, 7);

  const mes = hoje.slice(0, 7);
  const fimMes = somarDias(`${mes}-01`, 40).slice(0, 7) + "-01";
  const [{ data: abertas }, { data: perfis }, { count: solicitacoes }, { data: doMes }] = await Promise.all([
    supabase
      .from("tarefas")
      .select("id, titulo, vencimento, status, responsavel_id")
      .in("status", ["pendente", "em_andamento"])
      .lte("vencimento", em7)
      .order("vencimento"),
    supabase.from("perfis").select("id, nome").neq("papel", "cliente"),
    supabase.from("solicitacoes").select("id", { count: "exact", head: true }).eq("status", "aberta"),
    supabase
      .from("tarefas")
      .select("status, vencimento, concluida_em, responsavel_id")
      .neq("status", "cancelada")
      .gte("vencimento", `${mes}-01`)
      .lt("vencimento", fimMes)
      .limit(5000),
  ]);

  // Pizza 1: situação das obrigações que vencem neste mês
  const dataLocal = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date(ts));
  const mesLista = (doMes ?? []) as { status: string; vencimento: string; concluida_em: string | null; responsavel_id: string | null }[];
  const placar = { noPrazo: 0, comAtraso: 0, atrasadas: 0, aVencer: 0 };
  for (const t of mesLista) {
    if (t.status === "concluida") {
      if (t.concluida_em && dataLocal(t.concluida_em) > t.vencimento) placar.comAtraso++;
      else placar.noPrazo++;
    } else if (t.vencimento < hoje) placar.atrasadas++;
    else placar.aVencer++;
  }
  const situacao: Fatia[] = [
    { rotulo: "Entregues no prazo", valor: placar.noPrazo, cor: "#10b981" },
    { rotulo: "Entregues com atraso", valor: placar.comAtraso, cor: "#fbbf24" },
    { rotulo: "Atrasadas", valor: placar.atrasadas, cor: "#ef4444" },
    { rotulo: "A vencer", valor: placar.aVencer, cor: "#cbd5e1" },
  ];
  const entregues = placar.noPrazo + placar.comAtraso;
  const pctMes = mesLista.length ? `${Math.round((entregues / mesLista.length) * 100)}%` : "-";

  // Pizza 2: obrigações em aberto do mês por colaborador
  const CORES = ["#1474bd", "#0d9488", "#8b5cf6", "#f97316", "#64748b", "#ec4899"];
  const porPessoa = new Map<string, number>();
  for (const t of mesLista) if (t.status !== "concluida") porPessoa.set(t.responsavel_id ?? "", (porPessoa.get(t.responsavel_id ?? "") ?? 0) + 1);

  const lista = (abertas ?? []) as Pick<Tarefa, "id" | "titulo" | "vencimento" | "status" | "responsavel_id">[];
  const nomes = new Map((perfis as Pick<Perfil, "id" | "nome">[] | null)?.map((p) => [p.id, p.nome]));
  const atrasadas = lista.filter((t) => t.vencimento < hoje);
  const vencendo = lista.filter((t) => t.vencimento >= hoje);
  const minhas = lista.filter((t) => t.responsavel_id === perfil.id);
  const abertasPessoa: Fatia[] = [...porPessoa.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, valor], i) => ({ rotulo: id ? nomes.get(id) ?? "Outro" : "Sem responsável", valor, cor: id ? CORES[i % CORES.length] : "#cbd5e1" }));
  const totalAbertas = abertasPessoa.reduce((s, f) => s + f.valor, 0);
  const nomeMes = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${mes}-15T12:00:00Z`));
  const dataHoje = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Fortaleza" }).format(new Date());

  return (
    <>
      <Titulo subtitulo={<span className="capitalize">{dataHoje}</span>}>
        {saudacao()}, {perfil.nome.split(" ")[0]}
      </Titulo>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/app/tarefas?situacao=atrasadas">
          <Indicador rotulo="Tarefas atrasadas" valor={atrasadas.length} icone={AlarmClock} tom="vermelho" detalhe="Vencimento já passou" />
        </Link>
        <Link href="/app/tarefas?situacao=semana">
          <Indicador rotulo="Vencem em 7 dias" valor={vencendo.length} icone={CalendarClock} tom="ambar" detalhe="Pendentes e em andamento" />
        </Link>
        <Link href={`/app/tarefas?responsavel=${perfil.id}`}>
          <Indicador rotulo="Minhas tarefas" valor={minhas.length} icone={UserCheck} detalhe="Atrasadas e próximos 7 dias" />
        </Link>
        <Link href="/app/solicitacoes">
          <Indicador rotulo="Atendimentos abertos" valor={solicitacoes ?? 0} icone={MessagesSquare} tom="verde" detalhe="Aguardando resposta" />
        </Link>
      </div>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Cartao titulo="Obrigações do mês" descricao={`Vencimentos de ${nomeMes}`} acao={<Link href="/app/calendario" className="text-sm font-medium text-marca-600 hover:text-marca-700">Calendário</Link>}>
          {mesLista.length ? (
            <Rosca fatias={situacao} tamanho={180} centro={pctMes} />
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">Nenhuma obrigação vence neste mês.</p>
          )}
          {mesLista.length > 0 && <p className="mt-3 text-xs text-slate-500">{entregues} de {mesLista.length} entregues ({pctMes} no centro)</p>}
        </Cartao>
        <Cartao titulo="Em aberto por colaborador" descricao={`Obrigações de ${nomeMes} ainda não entregues`} acao={perfil.papel === "socio" || perfil.papel === "gestor" ? <Link href="/app/desempenho" className="text-sm font-medium text-marca-600 hover:text-marca-700">Desempenho</Link> : undefined}>
          {totalAbertas ? (
            <Rosca fatias={abertasPessoa} tamanho={180} centro={String(totalAbertas)} />
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">Nada em aberto neste mês.</p>
          )}
        </Cartao>
      </div>
      <Cartao
        titulo="Agenda da semana"
        descricao="Tarefas atrasadas e com vencimento nos próximos 7 dias"
        acao={
          <Link href="/app/tarefas" className="text-sm font-medium text-marca-600 hover:text-marca-700">
            Ver todas
          </Link>
        }
        semEspaco
      >
        <Tabela cabecalho={["Tarefa", "Responsável", "Vencimento", "Situação"]} vazio={lista.length === 0}>
          {lista.map((t) => (
            <tr key={t.id}>
              <Celula className="font-medium text-slate-900">{t.titulo}</Celula>
              <Celula>{t.responsavel_id ? nomes.get(t.responsavel_id) ?? "-" : <span className="text-slate-400">Sem responsável</span>}</Celula>
              <Celula className="tabular-nums">{formatarData(t.vencimento)}</Celula>
              <Celula>
                <StatusTarefa tarefa={t} />
              </Celula>
            </tr>
          ))}
        </Tabela>
      </Cartao>
    </>
  );
}
