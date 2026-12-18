import { FolderSync } from "lucide-react";
import { alterarDia, alternarObrigacao, criarObrigacao, salvarPalavrasDrive, verificarDriveAgora } from "./actions";
import { Aviso, Botao, Campo, Cartao, Celula, Entrada, Etiqueta, Selecao, Tabela, Titulo } from "@/components/ui";
import { exigirGestor } from "@/lib/sessao";
import { DEPARTAMENTOS, NOME_DEPARTAMENTO, REGIMES, type Obrigacao } from "@/lib/tipos";

export default async function Obrigacoes({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const { erro, ok } = await searchParams;
  const { supabase } = await exigirGestor();
  const { data } = await supabase.from("obrigacoes").select("*").order("departamento").order("dia_vencimento");
  const obrigacoes = (data ?? []) as Obrigacao[];
  const { data: log } = await supabase
    .from("drive_arquivos")
    .select("arquivo_id, nome, caminho, resultado, processado_em")
    .order("processado_em", { ascending: false })
    .limit(15);
  const driveConfigurado = Boolean(process.env.GOOGLE_SERVICE_ACCOUNT && process.env.DRIVE_PASTA_RAIZ);

  return (
    <>
      <Titulo subtitulo="Modelos usados em “Gerar tarefas do mês”. Confira os prazos com a legislação vigente: vencimentos em fim de semana ou feriado não são ajustados.">
        Obrigações recorrentes
      </Titulo>
      {erro && <Aviso>{erro}</Aviso>}
      {ok && <Aviso tipo="ok">{ok}</Aviso>}
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Cartao semEspaco>
          <Tabela cabecalho={["Obrigação", "Departamento", "Regimes", "Vencimento", "Arquivo no Drive contém", "Situação"]} vazio={obrigacoes.length === 0}>
            {obrigacoes.map((o) => (
              <tr key={o.id}>
                <Celula>{o.nome}</Celula>
                <Celula>{NOME_DEPARTAMENTO[o.departamento]}</Celula>
                <Celula className="text-xs">{o.regimes.join(", ")}</Celula>
                <Celula>
                  <form action={alterarDia} className="flex items-center gap-1 whitespace-nowrap">
                    <input type="hidden" name="id" value={o.id} />
                    dia
                    <Entrada type="number" name="dia_vencimento" min={1} max={31} defaultValue={o.dia_vencimento} className="h-8 w-16" />
                    <span className="text-xs">· meta</span>
                    <Entrada type="number" name="meta_dias" min={0} max={31} defaultValue={o.meta_dias ?? 0} className="h-8 w-14" title="Meta interna: dias antes do vencimento" />
                    <span className="text-xs">dias antes</span>
                    <select name="ajuste_dia_util" defaultValue={o.ajuste_dia_util ?? "antecipa"} title="Se cair em dia não útil" className="h-8 rounded border border-slate-200 bg-white px-1 text-xs">
                      <option value="antecipa">Dia não útil: antecipa</option>
                      <option value="prorroga">Dia não útil: prorroga</option>
                      <option value="nenhum">Não ajustar</option>
                    </select>
                    <button className="text-xs font-medium text-marca-600 hover:underline">Salvar</button>
                  </form>
                  <p className="text-xs text-slate-500">
                    {o.mes_seguinte ? "do mês seguinte" : "do próprio mês"} · feriados nacionais, Carnaval, Sexta-feira Santa, Corpus Christi e Dia do Piauí já considerados
                  </p>
                </Celula>
                <Celula>
                  <form action={salvarPalavrasDrive} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={o.id} />
                    <Entrada name="palavras" defaultValue={o.palavras_drive.join(", ")} placeholder="ex.: DCTFWEB" className="h-8 w-36 text-xs" />
                    <button className="text-xs font-medium text-marca-600 hover:underline">Salvar</button>
                  </form>
                </Celula>
                <Celula>
                  <form action={alternarObrigacao}>
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="ativo" value={String(o.ativo)} />
                    <button>{o.ativo ? <Etiqueta cor="verde">Ativa</Etiqueta> : <Etiqueta>Inativa</Etiqueta>}</button>
                  </form>
                </Celula>
              </tr>
            ))}
          </Tabela>
        </Cartao>
        <div className="flex flex-col gap-6">
        <Cartao
          titulo="Baixa automática pelo Drive"
          descricao="Todo dia às 7h o Hub lê a pasta FISCAL e conclui as tarefas com arquivo correspondente"
        >
          {driveConfigurado ? (
            <form action={verificarDriveAgora}>
              <Botao type="submit" variante="secundario" className="w-full">
                <FolderSync className="h-4 w-4" /> Verificar Drive agora
              </Botao>
            </form>
          ) : (
            <p className="text-sm text-amber-700">Aguardando a conta de serviço do Google ser configurada.</p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            Regra: cliente pelo CNPJ no nome do arquivo ou pelo nome da pasta do cliente; competência pelo nome do arquivo ou pela
            pasta MM-AAAA; obrigação pelas palavras da coluna “Arquivo no Drive contém”.
          </p>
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
        <Cartao titulo="Nova obrigação">
          <form action={criarObrigacao} className="flex flex-col gap-3">
            <Campo rotulo="Nome">
              <Entrada name="nome" required />
            </Campo>
            <Campo rotulo="Departamento">
              <Selecao name="departamento" defaultValue="fiscal">
                {DEPARTAMENTOS.map((d) => (
                  <option key={d} value={d}>
                    {NOME_DEPARTAMENTO[d]}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <fieldset className="text-sm">
              <legend className="mb-1 font-medium text-slate-700">Regimes</legend>
              {REGIMES.map((r) => (
                <label key={r} className="mr-4 inline-flex items-center gap-1">
                  <input type="checkbox" name="regimes" value={r} /> {r}
                </label>
              ))}
            </fieldset>
            <Campo rotulo="Dia do vencimento">
              <Entrada type="number" name="dia_vencimento" min={1} max={31} required />
            </Campo>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="mes_seguinte" defaultChecked /> Vence no mês seguinte à competência
            </label>
            <div>
              <Botao type="submit">Adicionar</Botao>
            </div>
          </form>
        </Cartao>
        </div>
      </div>
    </>
  );
}
