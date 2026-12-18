import Link from "next/link";
import { notFound } from "next/navigation";
import { excluirCliente, salvarObrigacoesCliente } from "../actions";
import { FormularioCliente } from "../formulario";
import { EnvioDocumento } from "@/components/envio-documento";
import { ListaDocumentos } from "@/components/lista-documentos";
import { ListaSolicitacoes } from "@/components/lista-solicitacoes";
import { StatusTarefa } from "@/components/status-tarefa";
import { Aviso, Botao, Cartao, Celula, Etiqueta, Selecao, Tabela, Titulo } from "@/components/ui";
import { formatarCnpj, formatarData } from "@/lib/formato";
import { exigirEquipe } from "@/lib/sessao";
import { NOME_DEPARTAMENTO, descreverPrazo, type Cliente, type Documento, type Obrigacao, type Perfil, type Solicitacao, type Tarefa } from "@/lib/tipos";

const ABAS = [
  ["resumo", "Resumo"],
  ["obrigacoes", "Obrigações"],
  ["documentos", "Documentos"],
  ["cadastro", "Cadastro"],
] as const;

export default async function DetalheCliente({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string; ok?: string; erro?: string; novo?: string }>;
}) {
  const { id } = await params;
  const { aba: abaParam, ok, erro, novo } = await searchParams;
  const aba = ABAS.some(([v]) => v === abaParam) ? abaParam! : "resumo";
  const { supabase, perfil } = await exigirEquipe();
  const socio = perfil.papel === "socio";

  const [{ data: cliente }, { data: equipe }, { data: tarefas }, { data: documentos }, { data: solicitacoes }, { data: usuarios }] =
    await Promise.all([
      supabase.from("clientes").select("*").eq("id", id).maybeSingle<Cliente>(),
      supabase.from("perfis").select("id, nome").neq("papel", "cliente").eq("ativo", true).order("nome"),
      supabase.from("tarefas").select("*").eq("cliente_id", id).in("status", ["pendente", "em_andamento"]).order("vencimento").limit(50),
      supabase.from("documentos").select("*").eq("cliente_id", id).order("criado_em", { ascending: false }).limit(100),
      supabase.from("solicitacoes").select("*").eq("cliente_id", id).order("criado_em", { ascending: false }).limit(30),
      supabase.from("cliente_usuarios").select("usuario_id, perfis(nome, email)").eq("cliente_id", id),
    ]);
  const [{ data: obrigacoes }, { data: config }, { count: totTarefas }, { count: totDocs }, { count: totAtend }] = await Promise.all([
    supabase.from("obrigacoes").select("*").eq("ativo", true).order("departamento").order("nome"),
    supabase.from("cliente_obrigacoes").select("obrigacao_id, ativo, responsavel_id").eq("cliente_id", id),
    supabase.from("tarefas").select("id", { count: "exact", head: true }).eq("cliente_id", id),
    supabase.from("documentos").select("id", { count: "exact", head: true }).eq("cliente_id", id),
    supabase.from("solicitacoes").select("id", { count: "exact", head: true }).eq("cliente_id", id),
  ]);
  const configPor = new Map(
    ((config ?? []) as { obrigacao_id: string; ativo: boolean; responsavel_id: string | null }[]).map((c) => [c.obrigacao_id, c]),
  );
  const pessoas = (equipe ?? []) as Pick<Perfil, "id" | "nome">[];
  if (!cliente) notFound();
  const acessos = ((usuarios ?? []) as unknown as { perfis: Pick<Perfil, "nome" | "email"> | null }[])
    .map((u) => u.perfis)
    .filter((p) => p !== null);

  return (
    <>
      <Titulo
        subtitulo={`${formatarCnpj(cliente.cnpj)} · ${cliente.regime}${cliente.municipio ? ` · ${cliente.municipio}/${cliente.uf}` : ""}`}
        acao={
          <Link href={`/portal?ver=${id}`} target="_blank" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Ver portal do cliente
          </Link>
        }
      >
        {cliente.nome_fantasia || cliente.razao_social}
      </Titulo>
      {ok && <Aviso tipo="ok">{ok}</Aviso>}
      {erro && <Aviso>{erro}</Aviso>}

      <nav className="mb-6 flex gap-1 border-b border-slate-200">
        {ABAS.map(([v, rotulo]) => (
          <Link
            key={v}
            href={`/app/clientes/${id}${v === "resumo" ? "" : `?aba=${v}`}`}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${
              aba === v ? "border-marca-600 text-marca-700" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {rotulo}
          </Link>
        ))}
      </nav>

      {aba === "obrigacoes" && (
        <form action={salvarObrigacoesCliente}>
          <input type="hidden" name="cliente_id" value={id} />
          {novo === "1" && <input type="hidden" name="novo" value="1" />}
          {novo === "1" && (
            <div className="mb-5 rounded-xl border border-marca-100 bg-marca-50 px-5 py-4">
              <p className="text-sm font-semibold text-marca-900">Cliente salvo! Último passo: confirme as obrigações que ele entrega.</p>
              <p className="mt-1 text-sm text-marca-700">
                Já deixamos marcadas as obrigações padrão do regime <strong>{cliente.regime}</strong>. Desmarque o que não se aplica (ex.: folha, eSocial e FGTS para quem não tem
                empregado) e clique em <strong>Confirmar obrigações</strong>.
              </p>
            </div>
          )}
          <Cartao
            titulo={novo === "1" ? "Quais obrigações este cliente entrega?" : "Obrigações acessórias mensais"}
            descricao={`Marcadas geram tarefa todo mês. Sem ajuste, vale o padrão do regime (${cliente.regime}).`}
            acao={<Botao type="submit">{novo === "1" ? "Confirmar obrigações" : "Salvar"}</Botao>}
            semEspaco
          >
            {[...new Set(((obrigacoes ?? []) as Obrigacao[]).map((o) => o.departamento))].map((dep) => (
              <div key={dep} className="border-b border-slate-100 last:border-b-0">
                <p className="bg-slate-50 px-5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Departamento {NOME_DEPARTAMENTO[dep]}</p>
                {((obrigacoes ?? []) as Obrigacao[])
                  .filter((o) => o.departamento === dep)
                  .map((o) => {
                    const padrao = o.regimes.includes(cliente.regime);
                    const c = configPor.get(o.id);
                    const usa = c ? c.ativo : padrao;
                    return (
                      <div key={o.id} className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-3 border-t border-slate-100 px-5 py-3 first:border-t-0 md:grid-cols-[2rem_minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1.4fr)_9rem]">
                        <div>
                          <input type="hidden" name="obrigacao_ids" value={o.id} />
                          <input type="checkbox" name="usa" value={o.id} defaultChecked={usa} className="h-4 w-4 accent-marca-600" aria-label={`Usa ${o.nome}`} />
                        </div>
                        <p className="text-sm font-medium text-slate-900">{o.nome}</p>
                        <p className="hidden text-sm text-slate-600 md:block">{descreverPrazo(o)}</p>
                        <div className="hidden md:block">
                          <Selecao name={`resp_${o.id}`} defaultValue={c?.responsavel_id ?? ""} className="h-8 text-xs">
                            <option value="">Responsável do cliente</option>
                            {pessoas.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nome}
                              </option>
                            ))}
                          </Selecao>
                        </div>
                        <div className="hidden md:block">
                          {padrao ? <Etiqueta cor="azul">Padrão do regime</Etiqueta> : <span className="text-xs text-slate-400">Fora do padrão</span>}
                        </div>
                      </div>
                    );
                  })}
              </div>
            ))}
            <div className="flex justify-end border-t border-slate-100 px-5 py-4">
              <Botao type="submit">{novo === "1" ? "Confirmar obrigações" : "Salvar"}</Botao>
            </div>
          </Cartao>
        </form>
      )}

      {aba === "resumo" && (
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

        <Cartao titulo="Atendimentos">
          <ListaSolicitacoes
            solicitacoes={(solicitacoes ?? []) as Solicitacao[]}
            equipe
            nomeCliente={() => cliente.nome_fantasia || cliente.razao_social}
            telefoneCliente={() => cliente.telefone}
          />
        </Cartao>

      </div>
      )}

      {aba === "documentos" && (
        <Cartao titulo="Documentos" descricao="Guias, certidões e arquivos do cliente" semEspaco>
          <ListaDocumentos
            documentos={(documentos ?? []) as Documento[]}
            equipe
            nomes={Object.fromEntries(
              ((usuarios ?? []) as unknown as { usuario_id: string; perfis: { nome: string } | null }[]).map((u) => [u.usuario_id, u.perfis?.nome ?? ""]),
            )}
          />
          <div className="border-t border-slate-100 p-5">
            <EnvioDocumento clienteId={id} equipe />
          </div>
        </Cartao>
      )}

      {aba === "cadastro" && (
      <div className="grid gap-6 xl:grid-cols-3">
        <Cartao titulo="Dados do cliente" className="xl:col-span-2">
          <FormularioCliente cliente={cliente} equipe={pessoas} />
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

        {socio && (
          <Cartao titulo="Excluir cliente" className="border-red-200 xl:col-span-3">
            <form action={excluirCliente} className="flex flex-col gap-3 text-sm text-slate-600">
              <input type="hidden" name="id" value={cliente.id} />
              <p>
                A exclusão é <strong>definitiva</strong> e apaga junto: {totTarefas ?? 0} tarefa(s), {totDocs ?? 0} arquivo(s) e {totAtend ?? 0} atendimento(s) deste cliente.
              </p>
              <p>
                Se o cliente apenas saiu do escritório, prefira <strong>inativar</strong>: desmarque &quot;Cliente ativo&quot; acima e salve. Ele some das listas e do calendário, mas o histórico fica guardado.
              </p>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="confirmo" required className="h-4 w-4 accent-red-600" />
                Entendo que não dá para desfazer e quero excluir {cliente.nome_fantasia || cliente.razao_social}.
              </label>
              <div>
                <Botao type="submit" variante="perigo">
                  Excluir cliente
                </Botao>
              </div>
            </form>
          </Cartao>
        )}
      </div>
      )}
    </>
  );
}
