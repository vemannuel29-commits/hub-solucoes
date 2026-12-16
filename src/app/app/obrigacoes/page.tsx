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
      <Titulo>Obrigações recorrentes</Titulo>
      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        Modelos usados em &quot;Gerar tarefas do mês&quot;. Confira os prazos com a legislação vigente: o sistema não ajusta
        vencimentos que caem em fim de semana ou feriado.
      </p>
      {erro && <Aviso>{erro}</Aviso>}
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Cartao>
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
                    <Entrada type="number" name="dia_vencimento" min={1} max={31} defaultValue={o.dia_vencimento} className="w-16 py-1" />
                    <button className="text-xs text-blue-700 hover:underline">Salvar</button>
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
