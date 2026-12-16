import Link from "next/link";
import { excluirModelo, salvarModelo } from "../actions";
import { AreaTexto, Aviso, Botao, Campo, Cartao, Entrada, Titulo } from "@/components/ui";
import { exigirGestor } from "@/lib/sessao";

type Modelo = { id: string; nome: string; descricao: string | null; processo_modelo_etapas: { ordem: number; titulo: string; prazo_dias: number }[] };

export default async function Modelos({ searchParams }: { searchParams: Promise<{ [k: string]: string | undefined }> }) {
  const f = await searchParams;
  const { supabase } = await exigirGestor();
  const { data } = await supabase.from("processo_modelos").select("id, nome, descricao, processo_modelo_etapas(ordem, titulo, prazo_dias)").order("nome");
  const modelos = ((data ?? []) as Modelo[]).map((m) => ({ ...m, etapas: [...m.processo_modelo_etapas].sort((a, b) => a.ordem - b.ordem) }));
  const editar = f.editar ? modelos.find((m) => m.id === f.editar) : undefined;
  const comoTexto = (m?: (typeof modelos)[number]) => (m ? m.etapas.map((e) => `${e.titulo} | ${e.prazo_dias}`).join("\n") : "");

  return (
    <>
      <Titulo
        subtitulo="Checklist padrão de cada tipo de processo. Alterar o modelo não muda processos já abertos."
        acao={
          <Link href="/app/processos" className="text-sm font-medium text-marca-600 hover:underline">
            Voltar para Processos
          </Link>
        }
      >
        Modelos de processo
      </Titulo>
      {f.erro && <Aviso>{f.erro}</Aviso>}
      {f.ok && <Aviso tipo="ok">{f.ok}</Aviso>}

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-4">
          {modelos.map((m) => (
            <Cartao
              key={m.id}
              titulo={m.nome}
              descricao={m.descricao ?? undefined}
              acao={
                <div className="flex items-center gap-3">
                  <Link href={`/app/processos/modelos?editar=${m.id}#form`} className="text-sm font-medium text-marca-600 hover:underline">
                    Editar
                  </Link>
                  <form action={excluirModelo}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className="text-sm text-red-600 hover:underline">Excluir</button>
                  </form>
                </div>
              }
            >
              <ol className="space-y-1.5 text-sm">
                {m.etapas.map((e) => (
                  <li key={e.ordem} className="flex gap-3">
                    <span className="w-6 shrink-0 text-right tabular-nums text-slate-400">{e.ordem}.</span>
                    <span className="flex-1 text-slate-700">{e.titulo}</span>
                    <span className="shrink-0 text-xs tabular-nums text-slate-500">dia {e.prazo_dias}</span>
                  </li>
                ))}
              </ol>
            </Cartao>
          ))}
        </div>

        <div id="form" className="scroll-mt-6">
          <Cartao titulo={editar ? `Editar: ${editar.nome}` : "Novo modelo"}>
            <form action={salvarModelo} className="flex flex-col gap-3" key={editar?.id ?? "novo"}>
              {editar && <input type="hidden" name="id" value={editar.id} />}
              <Campo rotulo="Nome">
                <Entrada name="nome" defaultValue={editar?.nome ?? ""} required placeholder="Ex.: Alteração contratual" />
              </Campo>
              <Campo rotulo="Descrição">
                <Entrada name="descricao" defaultValue={editar?.descricao ?? ""} />
              </Campo>
              <Campo rotulo="Etapas (uma por linha: título | dias a partir do início)">
                <AreaTexto name="etapas" rows={16} defaultValue={comoTexto(editar)} placeholder={"Reunião com o cliente | 0\nPreencher DBE | 3\nProtocolar na JUCEPI | 7"} className="font-mono text-xs" />
              </Campo>
              <div className="flex items-center gap-3">
                <Botao type="submit">Salvar modelo</Botao>
                {editar && (
                  <Link href="/app/processos/modelos" className="text-sm text-slate-500 hover:underline">
                    Cancelar
                  </Link>
                )}
              </div>
            </form>
          </Cartao>
        </div>
      </div>
    </>
  );
}
