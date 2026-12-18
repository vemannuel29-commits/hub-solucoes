import Link from "next/link";
import { CalendarClock, ChevronDown, FolderSync, ListChecks, Plus, Users } from "lucide-react";
import { alternarObrigacao, criarObrigacao, salvarObrigacao, verificarDriveAgora } from "./actions";
import { Aviso, Botao, Campo, Cartao, Entrada, Etiqueta, Indicador, Selecao, Titulo, estiloBotaoLink } from "@/components/ui";
import { exigirGestor } from "@/lib/sessao";
import { DEPARTAMENTOS, NOME_AJUSTE, NOME_DEPARTAMENTO, REGIMES, descreverPrazo, type Obrigacao } from "@/lib/tipos";

const SIGLA: Record<string, string> = { MEI: "MEI", "Simples Nacional": "SN", "Lucro Presumido": "LP", "Lucro Real": "LR" };

// Campos do formulário (nova obrigação ou edição)
function Campos({ o }: { o?: Obrigacao }) {
  return (
    <div className="grid gap-4 md:grid-cols-6">
      <div className="md:col-span-3">
        <Campo rotulo="Nome">
          <Entrada name="nome" required defaultValue={o?.nome ?? ""} placeholder="Ex.: DCTFWeb" />
        </Campo>
      </div>
      <div className="md:col-span-3">
        <Campo rotulo="Departamento">
          <Selecao name="departamento" defaultValue={o?.departamento ?? "fiscal"}>
            {DEPARTAMENTOS.map((d) => (
              <option key={d} value={d}>
                {NOME_DEPARTAMENTO[d]}
              </option>
            ))}
          </Selecao>
        </Campo>
      </div>
      <fieldset className="md:col-span-6">
        <legend className="mb-1.5 text-sm font-medium text-slate-700">Regimes que entregam (padrão para novos clientes)</legend>
        <div className="flex flex-wrap gap-2">
          {REGIMES.map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 has-[:checked]:border-marca-500 has-[:checked]:bg-marca-50">
              <input type="checkbox" name="regimes" value={r} defaultChecked={o?.regimes.includes(r)} className="h-4 w-4 accent-marca-600" /> {r}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="md:col-span-2">
        <Campo rotulo="Prazo">
          <Selecao name="tipo_prazo" defaultValue={o?.dia_util ? "util" : "fixo"}>
            <option value="fixo">Dia fixo do mês</option>
            <option value="util">N-ésimo dia útil</option>
          </Selecao>
        </Campo>
      </div>
      <div className="md:col-span-1">
        <Campo rotulo="Dia">
          <Entrada type="number" name="dia_vencimento" min={1} max={31} required defaultValue={o?.dia_vencimento ?? 20} />
        </Campo>
      </div>
      <div className="md:col-span-3">
        <Campo rotulo="Mês do vencimento">
          <Selecao name="meses_apos" defaultValue={String(o?.meses_apos ?? 1)}>
            <option value="0">Próprio mês da competência</option>
            <option value="1">Mês seguinte</option>
            <option value="2">2º mês seguinte</option>
            <option value="3">3º mês seguinte</option>
          </Selecao>
        </Campo>
      </div>
      <div className="md:col-span-3">
        <Campo rotulo="Se cair em dia não útil (só para dia fixo)">
          <Selecao name="ajuste_dia_util" defaultValue={o?.ajuste_dia_util ?? "antecipa"}>
            <option value="antecipa">Antecipa para o dia útil anterior</option>
            <option value="prorroga">Prorroga para o próximo dia útil</option>
            <option value="nenhum">Não ajustar</option>
          </Selecao>
        </Campo>
      </div>
      <div className="md:col-span-3">
        <Campo rotulo="Meta interna (dias antes do vencimento)">
          <Entrada type="number" name="meta_dias" min={0} max={31} defaultValue={o?.meta_dias ?? 0} />
        </Campo>
      </div>
      <div className="md:col-span-6">
        <Campo rotulo="Palavras no nome do arquivo do Drive (baixa automática)">
          <Entrada name="palavras" defaultValue={o?.palavras_drive.join(", ") ?? ""} placeholder="Ex.: DCTFWEB, DCTF WEB" />
        </Campo>
      </div>
    </div>
  );
}

export default async function Obrigacoes({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const { erro, ok } = await searchParams;
  const { supabase } = await exigirGestor();
  const [{ data }, { data: log }, { count: clientes }] = await Promise.all([
    supabase.from("obrigacoes").select("*").order("nome"),
    supabase.from("drive_arquivos").select("arquivo_id, nome, caminho, resultado, processado_em").order("processado_em", { ascending: false }).limit(10),
    supabase.from("clientes").select("id", { count: "exact", head: true }).eq("ativo", true),
  ]);
  const obrigacoes = (data ?? []) as Obrigacao[];
  const ativas = obrigacoes.filter((o) => o.ativo);
  const driveConfigurado = Boolean(process.env.GOOGLE_SERVICE_ACCOUNT && process.env.DRIVE_PASTA_RAIZ);
  const departamentos = DEPARTAMENTOS.filter((d) => obrigacoes.some((o) => o.departamento === d));

  return (
    <>
      <Titulo
        subtitulo="Modelo das obrigações mensais. O Hub gera as tarefas de cada cliente todo mês a partir daqui (desde 01/2027)."
        acao={
          <Link href="#nova" className={estiloBotaoLink}>
            <Plus className="h-4 w-4" /> Nova obrigação
          </Link>
        }
      >
        Obrigações recorrentes
      </Titulo>
      {erro && <Aviso>{erro}</Aviso>}
      {ok && <Aviso tipo="ok">{ok}</Aviso>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Indicador rotulo="Obrigações ativas" valor={ativas.length} icone={ListChecks} detalhe={`${obrigacoes.length - ativas.length} inativas`} />
        <Indicador rotulo="Clientes ativos" valor={clientes ?? 0} icone={Users} tom="verde" detalhe="Ajuste por cliente na aba Obrigações do cadastro" />
        <Indicador rotulo="Ajuste de dias não úteis" valor="Ativo" icone={CalendarClock} tom="ambar" detalhe="Feriados nacionais, Carnaval, Sexta Santa, Corpus Christi e 19/10" />
      </div>

      <div className="flex flex-col gap-6">
        {departamentos.map((d) => {
          const lista = obrigacoes.filter((o) => o.departamento === d);
          return (
            <Cartao key={d} titulo={`Departamento ${NOME_DEPARTAMENTO[d]}`} descricao={`${lista.filter((o) => o.ativo).length} ativas · clique na linha para editar`} semEspaco>
              <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,2fr)_minmax(0,1fr)_7rem_1.5rem] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 md:grid">
                <span>Obrigação</span>
                <span>Prazo legal</span>
                <span>Meta interna</span>
                <span>Situação</span>
                <span />
              </div>
              {lista.map((o) => (
                <details key={o.id} className="group border-b border-slate-100 last:border-b-0">
                  <summary className="grid cursor-pointer list-none grid-cols-1 items-center gap-2 px-5 py-3.5 transition hover:bg-slate-50 md:grid-cols-[minmax(0,2.2fr)_minmax(0,2fr)_minmax(0,1fr)_7rem_1.5rem] md:gap-4 [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0">
                      <p className={`truncate text-sm font-semibold ${o.ativo ? "text-slate-900" : "text-slate-400"}`}>{o.nome}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {REGIMES.map((r) => (
                          <span
                            key={r}
                            title={r}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${o.regimes.includes(r) ? "bg-marca-50 text-marca-700" : "bg-slate-50 text-slate-300 line-through"}`}
                          >
                            {SIGLA[r]}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-sm text-slate-700">
                      {descreverPrazo(o)}
                      {!o.dia_util && <p className="text-xs text-slate-400">{NOME_AJUSTE[o.ajuste_dia_util ?? "antecipa"]}</p>}
                    </div>
                    <div className="text-sm text-slate-600">{o.meta_dias ? `${o.meta_dias} dias antes` : <span className="text-slate-300">—</span>}</div>
                    <div>{o.ativo ? <Etiqueta cor="verde">Ativa</Etiqueta> : <Etiqueta>Inativa</Etiqueta>}</div>
                    <ChevronDown className="hidden h-4 w-4 text-slate-400 transition group-open:rotate-180 md:block" />
                  </summary>
                  <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-5">
                    <form action={salvarObrigacao}>
                      <input type="hidden" name="id" value={o.id} />
                      <Campos o={o} />
                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <Botao type="submit">Salvar alterações</Botao>
                        <p className="text-xs text-slate-500">Vale para as próximas competências. Tarefas já geradas não mudam.</p>
                      </div>
                    </form>
                    <form action={alternarObrigacao} className="mt-3">
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="ativo" value={String(o.ativo)} />
                      <button className={`text-xs font-medium hover:underline ${o.ativo ? "text-red-600" : "text-emerald-700"}`}>
                        {o.ativo ? "Desativar esta obrigação para todos os clientes" : "Reativar esta obrigação"}
                      </button>
                    </form>
                  </div>
                </details>
              ))}
            </Cartao>
          );
        })}

        <div id="nova" className="scroll-mt-6">
          <Cartao titulo="Nova obrigação" descricao="Ela passa a valer para os clientes dos regimes marcados (dá para ajustar cliente a cliente)">
            <form action={criarObrigacao}>
              <Campos />
              <div className="mt-5">
                <Botao type="submit">
                  <Plus className="h-4 w-4" /> Adicionar obrigação
                </Botao>
              </div>
            </form>
          </Cartao>
        </div>

        <Cartao titulo="Baixa automática pelo Drive" descricao="Lê a pasta FISCAL todo dia e conclui as tarefas com arquivo correspondente">
          <div className="flex flex-wrap items-center gap-4">
            {driveConfigurado ? (
              <form action={verificarDriveAgora}>
                <Botao type="submit" variante="secundario">
                  <FolderSync className="h-4 w-4" /> Verificar Drive agora
                </Botao>
              </form>
            ) : (
              <Etiqueta cor="amarelo">Aguardando configuração da conta de serviço do Google</Etiqueta>
            )}
            <p className="text-xs text-slate-500">Cliente pelo CNPJ ou pela pasta; competência pelo nome ou pela pasta MM-AAAA; obrigação pelas palavras configuradas acima.</p>
          </div>
          {(log ?? []).length > 0 && (
            <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-xs">
              {(log as { arquivo_id: string; nome: string; caminho: string | null; resultado: string }[]).map((l) => (
                <li key={l.arquivo_id} className="py-2">
                  <p className="truncate font-medium text-slate-700">{l.nome}</p>
                  <p className="truncate text-slate-400">
                    {l.resultado} · {l.caminho}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}
