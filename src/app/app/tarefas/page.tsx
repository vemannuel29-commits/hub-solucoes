import Link from "next/link";
import { alterarResponsavel, alterarStatus, criarTarefa, excluirTarefa, gerarTarefasDoMes } from "./actions";
import { SelecaoAutomatica } from "./envio-automatico";
import { StatusTarefa } from "@/components/status-tarefa";
import { AreaTexto, Aviso, Botao, Campo, Cartao, Celula, Entrada, Selecao, Tabela, Titulo } from "@/components/ui";
import { formatarCompetencia, formatarData, hojeIso, somarDias } from "@/lib/formato";
import { ehGestor, exigirEquipe } from "@/lib/sessao";
import { DEPARTAMENTOS, NOME_DEPARTAMENTO, NOME_STATUS, STATUS_TAREFA, type Cliente, type Perfil, type Tarefa } from "@/lib/tipos";

type Filtros = { [chave: string]: string | undefined };

export default async function Tarefas({ searchParams }: { searchParams: Promise<Filtros> }) {
  const filtros = await searchParams;
  const { supabase, perfil } = await exigirEquipe();
  const hoje = hojeIso();
  const situacao = filtros.situacao ?? "abertas";

  let consulta = supabase.from("tarefas").select("*").order("vencimento").limit(500);
  if (situacao === "abertas") consulta = consulta.in("status", ["pendente", "em_andamento"]);
  if (situacao === "atrasadas") consulta = consulta.in("status", ["pendente", "em_andamento"]).lt("vencimento", hoje);
  if (situacao === "semana")
    consulta = consulta.in("status", ["pendente", "em_andamento"]).gte("vencimento", hoje).lte("vencimento", somarDias(hoje, 7));
  if (situacao === "concluidas") consulta = consulta.eq("status", "concluida");
  if (filtros.responsavel) consulta = consulta.eq("responsavel_id", filtros.responsavel);
  if (filtros.cliente) consulta = consulta.eq("cliente_id", filtros.cliente);
  if (filtros.departamento) consulta = consulta.eq("departamento", filtros.departamento);
  if (filtros.competencia) consulta = consulta.eq("competencia", `${filtros.competencia}-01`);

  const [{ data: tarefas }, { data: equipe }, { data: clientes }] = await Promise.all([
    consulta,
    supabase.from("perfis").select("id, nome").neq("papel", "cliente").eq("ativo", true).order("nome"),
    supabase.from("clientes").select("id, razao_social, nome_fantasia").eq("ativo", true).order("razao_social"),
  ]);
  const lista = (tarefas ?? []) as Tarefa[];
  const pessoas = (equipe ?? []) as Pick<Perfil, "id" | "nome">[];
  const empresas = (clientes ?? []) as Pick<Cliente, "id" | "razao_social" | "nome_fantasia">[];
  const nomeCliente = new Map(empresas.map((c) => [c.id, c.nome_fantasia || c.razao_social]));
  const mesAtual = hoje.slice(0, 7);

  return (
    <>
      <Titulo subtitulo="Obrigações e atividades da equipe, por cliente e responsável">Tarefas</Titulo>
      {filtros.erro && <Aviso>{filtros.erro}</Aviso>}
      {filtros.ok && <Aviso tipo="ok">{filtros.ok}</Aviso>}

      <Cartao className="mb-6">
        <form className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Campo rotulo="Situação">
            <Selecao name="situacao" defaultValue={situacao}>
              <option value="abertas">Abertas</option>
              <option value="atrasadas">Atrasadas</option>
              <option value="semana">Vencem em 7 dias</option>
              <option value="concluidas">Concluídas</option>
              <option value="todas">Todas</option>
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
          <Campo rotulo="Cliente">
            <Selecao name="cliente" defaultValue={filtros.cliente ?? ""}>
              <option value="">Todos</option>
              {empresas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome_fantasia || c.razao_social}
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
          <Campo rotulo="Competência">
            <Entrada type="month" name="competencia" defaultValue={filtros.competencia ?? ""} />
          </Campo>
          <div className="flex items-end gap-2">
            <Botao type="submit" variante="secundario">Filtrar</Botao>
            <Link href="/app/tarefas" className="px-2 py-2 text-sm text-slate-500 hover:underline">
              Limpar
            </Link>
          </div>
        </form>
      </Cartao>

      <Cartao titulo={`${lista.length} tarefa(s)`} descricao="Altere responsável e situação direto na lista" className="mb-6" semEspaco>
        <Tabela cabecalho={["Tarefa", "Cliente", "Depto.", "Compet.", "Vencimento", "Responsável", "Situação", ""]} vazio={lista.length === 0}>
          {lista.map((t) => (
            <tr key={t.id}>
              <Celula>
                <p className="font-medium text-slate-900">{t.titulo}</p>
                {t.descricao && <p className="text-xs text-slate-500">{t.descricao}</p>}
              </Celula>
              <Celula>
                {t.cliente_id ? (
                  <Link href={`/app/clientes/${t.cliente_id}`} className="text-marca-600 hover:underline">
                    {nomeCliente.get(t.cliente_id) ?? "-"}
                  </Link>
                ) : (
                  "Interna"
                )}
              </Celula>
              <Celula>{NOME_DEPARTAMENTO[t.departamento]}</Celula>
              <Celula>{formatarCompetencia(t.competencia)}</Celula>
              <Celula>{formatarData(t.vencimento)}</Celula>
              <Celula>
                <form action={alterarResponsavel}>
                  <input type="hidden" name="id" value={t.id} />
                  <SelecaoAutomatica name="responsavel_id" defaultValue={t.responsavel_id ?? ""} aria-label="Responsável">
                    <option value="">Sem responsável</option>
                    {pessoas.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </SelecaoAutomatica>
                </form>
              </Celula>
              <Celula>
                <div className="flex flex-col items-start gap-1">
                  <StatusTarefa tarefa={t} />
                  <form action={alterarStatus}>
                    <input type="hidden" name="id" value={t.id} />
                    <SelecaoAutomatica name="status" defaultValue={t.status} aria-label="Alterar situação">
                      {STATUS_TAREFA.map((s) => (
                        <option key={s} value={s}>
                          {NOME_STATUS[s]}
                        </option>
                      ))}
                    </SelecaoAutomatica>
                  </form>
                </div>
              </Celula>
              <Celula>
                {ehGestor(perfil) && (
                  <form action={excluirTarefa}>
                    <input type="hidden" name="id" value={t.id} />
                    <button className="text-xs text-red-600 hover:underline">Excluir</button>
                  </form>
                )}
              </Celula>
            </tr>
          ))}
        </Tabela>
      </Cartao>

      <div className="grid gap-6 lg:grid-cols-2">
        <Cartao titulo="Nova tarefa" descricao="Tarefa avulsa, de cliente ou interna">
          <form action={criarTarefa} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Campo rotulo="Título">
                <Entrada name="titulo" required />
              </Campo>
            </div>
            <Campo rotulo="Cliente">
              <Selecao name="cliente_id" defaultValue="">
                <option value="">Tarefa interna</option>
                {empresas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome_fantasia || c.razao_social}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="Departamento">
              <Selecao name="departamento" defaultValue="geral">
                {DEPARTAMENTOS.map((d) => (
                  <option key={d} value={d}>
                    {NOME_DEPARTAMENTO[d]}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="Responsável">
              <Selecao name="responsavel_id" defaultValue={perfil.id}>
                <option value="">Sem responsável</option>
                {pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="Vencimento">
              <Entrada type="date" name="vencimento" required />
            </Campo>
            <div className="sm:col-span-2">
              <Campo rotulo="Descrição">
                <AreaTexto name="descricao" rows={2} />
              </Campo>
            </div>
            <div>
              <Botao type="submit">Criar tarefa</Botao>
            </div>
          </form>
        </Cartao>

        {ehGestor(perfil) && (
          <Cartao titulo="Gerar tarefas do mês" descricao="A partir das obrigações recorrentes">
            <p className="mb-4 text-sm text-slate-600">
              Cria as tarefas de cada cliente ativo a partir das obrigações do seu regime. Pode rodar mais de uma vez: tarefas já
              criadas não se repetem. O responsável é o responsável do cliente.
            </p>
            <form action={gerarTarefasDoMes} className="flex items-end gap-3">
              <Campo rotulo="Competência">
                <Entrada type="month" name="competencia" defaultValue={mesAtual} required />
              </Campo>
              <Botao type="submit">Gerar</Botao>
            </form>
          </Cartao>
        )}
      </div>
    </>
  );
}
