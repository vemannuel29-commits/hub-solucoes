import Link from "next/link";
import { AlarmClock, CalendarClock, MessagesSquare, UserCheck } from "lucide-react";
import { Cartao, Celula, Indicador, Tabela, Titulo } from "@/components/ui";
import { StatusTarefa } from "@/components/status-tarefa";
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

  const [{ data: abertas }, { data: perfis }, { count: solicitacoes }] = await Promise.all([
    supabase
      .from("tarefas")
      .select("id, titulo, vencimento, status, responsavel_id")
      .in("status", ["pendente", "em_andamento"])
      .lte("vencimento", em7)
      .order("vencimento"),
    supabase.from("perfis").select("id, nome").neq("papel", "cliente"),
    supabase.from("solicitacoes").select("id", { count: "exact", head: true }).eq("status", "aberta"),
  ]);

  const lista = (abertas ?? []) as Pick<Tarefa, "id" | "titulo" | "vencimento" | "status" | "responsavel_id">[];
  const nomes = new Map((perfis as Pick<Perfil, "id" | "nome">[] | null)?.map((p) => [p.id, p.nome]));
  const atrasadas = lista.filter((t) => t.vencimento < hoje);
  const vencendo = lista.filter((t) => t.vencimento >= hoje);
  const minhas = lista.filter((t) => t.responsavel_id === perfil.id);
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
          <Indicador rotulo="Solicitações abertas" valor={solicitacoes ?? 0} icone={MessagesSquare} tom="verde" detalhe="Aguardando resposta" />
        </Link>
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
