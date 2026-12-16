import { ListaSolicitacoes } from "@/components/lista-solicitacoes";
import { Cartao, Titulo } from "@/components/ui";
import { exigirEquipe } from "@/lib/sessao";
import type { Cliente, Solicitacao } from "@/lib/tipos";

export default async function Solicitacoes({ searchParams }: { searchParams: Promise<{ todas?: string }> }) {
  const { todas } = await searchParams;
  const { supabase } = await exigirEquipe();
  let consulta = supabase.from("solicitacoes").select("*").order("criado_em", { ascending: false }).limit(200);
  if (!todas) consulta = consulta.neq("status", "fechada");
  const [{ data }, { data: clientes }] = await Promise.all([consulta, supabase.from("clientes").select("id, razao_social, nome_fantasia")]);
  const nomes = new Map(
    ((clientes ?? []) as Pick<Cliente, "id" | "razao_social" | "nome_fantasia">[]).map((c) => [c.id, c.nome_fantasia || c.razao_social]),
  );

  return (
    <>
      <Titulo
        acao={
          <a href={todas ? "/app/solicitacoes" : "/app/solicitacoes?todas=1"} className="text-sm font-medium text-marca-600 hover:text-marca-700">
            {todas ? "Ver só as abertas" : "Ver também as fechadas"}
          </a>
        }
        subtitulo="Pedidos enviados pelo portal do cliente"
      >
        Solicitações dos clientes
      </Titulo>
      <Cartao>
        <ListaSolicitacoes solicitacoes={(data ?? []) as Solicitacao[]} equipe nomeCliente={(id) => nomes.get(id) ?? "-"} />
      </Cartao>
    </>
  );
}
