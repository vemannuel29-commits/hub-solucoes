import Link from "next/link";
import { Cartao, Celula, Tabela, Titulo } from "@/components/ui";
import { StatusTarefa } from "@/components/status-tarefa";
import { formatarData, hojeIso, somarDias } from "@/lib/formato";
import { exigirEquipe } from "@/lib/sessao";
import type { Perfil, Tarefa } from "@/lib/tipos";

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

  const indicadores = [
    { rotulo: "Atrasadas", valor: atrasadas.length, href: "/app/tarefas?situacao=atrasadas", cor: "text-red-700" },
    { rotulo: "Vencem em 7 dias", valor: vencendo.length, href: "/app/tarefas?situacao=semana", cor: "text-amber-700" },
    { rotulo: "Minhas (até 7 dias)", valor: minhas.length, href: `/app/tarefas?responsavel=${perfil.id}`, cor: "text-blue-800" },
    { rotulo: "Solicitações abertas", valor: solicitacoes ?? 0, href: "/app/solicitacoes", cor: "text-slate-800" },
  ];

  return (
    <>
      <Titulo>Painel</Titulo>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {indicadores.map((i) => (
          <Link key={i.rotulo} href={i.href} className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-300">
            <p className="text-sm text-slate-500">{i.rotulo}</p>
            <p className={`text-3xl font-semibold ${i.cor}`}>{i.valor}</p>
          </Link>
        ))}
      </div>
      <Cartao titulo="Atrasadas e próximos 7 dias">
        <Tabela cabecalho={["Tarefa", "Responsável", "Vencimento", "Situação"]} vazio={lista.length === 0}>
          {lista.map((t) => (
            <tr key={t.id}>
              <Celula>{t.titulo}</Celula>
              <Celula>{t.responsavel_id ? nomes.get(t.responsavel_id) ?? "-" : "Sem responsável"}</Celula>
              <Celula>{formatarData(t.vencimento)}</Celula>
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
