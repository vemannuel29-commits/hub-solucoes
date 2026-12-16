import { alterarDia, alternarObrigacao, criarObrigacao } from "./actions";
import { Aviso, Botao, Campo, Cartao, Celula, Entrada, Etiqueta, Selecao, Tabela, Titulo } from "@/components/ui";
import { exigirGestor } from "@/lib/sessao";
import { DEPARTAMENTOS, NOME_DEPARTAMENTO, REGIMES, type Obrigacao } from "@/lib/tipos";

export default async function Obrigacoes({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { supabase } = await exigirGestor();
  const { data } = await supabase.from("obrigacoes").select("*").order("departamento").order("dia_vencimento");
  const obrigacoes = (data ?? []) as Obrigacao[];

  return (
    <>
      <Titulo subtitulo="Modelos usados em “Gerar tarefas do mês”. Confira os prazos com a legislação vigente: vencimentos em fim de semana ou feriado não são ajustados.">
        Obrigações recorrentes
      </Titulo>
      {erro && <Aviso>{erro}</Aviso>}
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Cartao semEspaco>
          <Tabela cabecalho={["Obrigação", "Departamento", "Regimes", "Vencimento", "Situação"]} vazio={obrigacoes.length === 0}>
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
                    <button className="text-xs font-medium text-marca-600 hover:underline">Salvar</button>
                  </form>
                  <p className="text-xs text-slate-500">{o.mes_seguinte ? "do mês seguinte" : "do próprio mês"}</p>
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
    </>
  );
}
