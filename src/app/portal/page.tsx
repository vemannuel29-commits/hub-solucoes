import { NovaSolicitacao } from "./nova-solicitacao";
import { EnvioDocumento } from "@/components/envio-documento";
import { ListaDocumentos } from "@/components/lista-documentos";
import { ListaSolicitacoes } from "@/components/lista-solicitacoes";
import { Cartao, Selecao, Titulo } from "@/components/ui";
import { formatarCnpj } from "@/lib/formato";
import { exigirCliente } from "@/lib/sessao";
import type { Cliente, Documento, Solicitacao } from "@/lib/tipos";

export default async function Portal({ searchParams }: { searchParams: Promise<{ empresa?: string }> }) {
  const { empresa } = await searchParams;
  const { supabase } = await exigirCliente();
  // O RLS só devolve as empresas ligadas a este usuário
  const { data: empresas } = await supabase.from("clientes").select("*").order("razao_social");
  const lista = (empresas ?? []) as Cliente[];
  if (lista.length === 0) {
    return <p className="text-slate-600">Seu acesso ainda não foi ligado a uma empresa. Fale com o escritório.</p>;
  }
  const cliente = lista.find((c) => c.id === empresa) ?? lista[0];

  const [{ data: documentos }, { data: solicitacoes }] = await Promise.all([
    supabase.from("documentos").select("*").eq("cliente_id", cliente.id).order("criado_em", { ascending: false }).limit(100),
    supabase.from("solicitacoes").select("*").eq("cliente_id", cliente.id).order("criado_em", { ascending: false }).limit(30),
  ]);

  return (
    <>
      <Titulo
        subtitulo={`${formatarCnpj(cliente.cnpj)} · ${cliente.regime}`}
        acao={
          lista.length > 1 && (
            <form className="flex items-center gap-2">
              <Selecao name="empresa" defaultValue={cliente.id}>
                {lista.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome_fantasia || c.razao_social}
                  </option>
                ))}
              </Selecao>
              <button className="text-sm font-medium text-marca-600 hover:text-marca-700">Trocar</button>
            </form>
          )
        }
      >
        {cliente.nome_fantasia || cliente.razao_social}
      </Titulo>

      <div className="grid gap-6 xl:grid-cols-2">
        <Cartao titulo="Documentos do escritório" descricao="Guias, certidões e relatórios disponíveis para você" className="xl:col-span-2" semEspaco>
          <ListaDocumentos documentos={(documentos ?? []) as Documento[]} equipe={false} />
        </Cartao>
        <Cartao titulo="Enviar documento ao escritório">
          <EnvioDocumento clienteId={cliente.id} equipe={false} />
        </Cartao>
        <Cartao titulo="Falar com o escritório">
          <NovaSolicitacao clienteId={cliente.id} />
        </Cartao>
        <Cartao titulo="Minhas solicitações" className="xl:col-span-2">
          <ListaSolicitacoes solicitacoes={(solicitacoes ?? []) as Solicitacao[]} equipe={false} />
        </Cartao>
      </div>
    </>
  );
}
