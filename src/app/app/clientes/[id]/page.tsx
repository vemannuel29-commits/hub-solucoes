import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioCliente } from "../formulario";
import { EnvioDocumento } from "@/components/envio-documento";
import { ListaDocumentos } from "@/components/lista-documentos";
import { ListaSolicitacoes } from "@/components/lista-solicitacoes";
import { StatusTarefa } from "@/components/status-tarefa";
import { Cartao, Celula, Tabela, Titulo } from "@/components/ui";
import { formatarCnpj, formatarData } from "@/lib/formato";
import { exigirEquipe } from "@/lib/sessao";
import type { Cliente, Documento, Perfil, Solicitacao, Tarefa } from "@/lib/tipos";

export default async function DetalheCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await exigirEquipe();

  const [{ data: cliente }, { data: equipe }, { data: tarefas }, { data: documentos }, { data: solicitacoes }, { data: usuarios }] =
    await Promise.all([
      supabase.from("clientes").select("*").eq("id", id).maybeSingle<Cliente>(),
      supabase.from("perfis").select("id, nome").neq("papel", "cliente").eq("ativo", true).order("nome"),
      supabase.from("tarefas").select("*").eq("cliente_id", id).in("status", ["pendente", "em_andamento"]).order("vencimento").limit(50),
      supabase.from("documentos").select("*").eq("cliente_id", id).order("criado_em", { ascending: false }).limit(100),
      supabase.from("solicitacoes").select("*").eq("cliente_id", id).order("criado_em", { ascending: false }).limit(30),
      supabase.from("cliente_usuarios").select("perfis(nome, email)").eq("cliente_id", id),
    ]);
  if (!cliente) notFound();
  const acessos = ((usuarios ?? []) as unknown as { perfis: Pick<Perfil, "nome" | "email"> | null }[])
    .map((u) => u.perfis)
    .filter((p) => p !== null);

  return (
    <>
      <Titulo subtitulo={`${formatarCnpj(cliente.cnpj)} · ${cliente.regime}${cliente.municipio ? ` · ${cliente.municipio}/${cliente.uf}` : ""}`}>
        {cliente.nome_fantasia || cliente.razao_social}
      </Titulo>

      <div className="grid gap-6 xl:grid-cols-2">
        <Cartao titulo="Tarefas abertas" semEspaco>
          <Tabela cabecalho={["Tarefa", "Vencimento", "Situação"]} vazio={!tarefas?.length}>
            {((tarefas ?? []) as Tarefa[]).map((t) => (
              <tr key={t.id}>
                <Celula>{t.titulo}</Celula>
                <Celula>{formatarData(t.vencimento)}</Celula>
                <Celula>
                  <StatusTarefa tarefa={t} />
                </Celula>
              </tr>
            ))}
          </Tabela>
          <Link href={`/app/tarefas?cliente=${id}&situacao=todas`} className="m-4 inline-block text-sm font-medium text-marca-600 hover:text-marca-700">
            Ver todas as tarefas do cliente
          </Link>
        </Cartao>

        <Cartao titulo="Solicitações">
          <ListaSolicitacoes
            solicitacoes={(solicitacoes ?? []) as Solicitacao[]}
            equipe
            nomeCliente={() => cliente.nome_fantasia || cliente.razao_social}
            telefoneCliente={() => cliente.telefone}
          />
        </Cartao>

        <Cartao titulo="Documentos" descricao="Guias, certidões e arquivos do cliente" className="xl:col-span-2" semEspaco>
          <ListaDocumentos documentos={(documentos ?? []) as Documento[]} equipe />
          <div className="border-t border-slate-100 p-5">
            <EnvioDocumento clienteId={id} equipe />
          </div>
        </Cartao>

        <Cartao titulo="Dados do cliente" className="xl:col-span-2">
          <FormularioCliente cliente={cliente} equipe={(equipe ?? []) as Pick<Perfil, "id" | "nome">[]} />
        </Cartao>

        <Cartao titulo="Acessos ao portal">
          {acessos.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum usuário do cliente ainda. O gestor cria em Usuários.</p>
          ) : (
            <ul className="text-sm">
              {acessos.map((a) => (
                <li key={a.email}>
                  {a.nome} · <span className="text-slate-500">{a.email}</span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}
