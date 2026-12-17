import Link from "next/link";
import { transferirCarteira } from "./actions";
import { Aviso, Botao, Campo, Cartao, Selecao, Titulo } from "@/components/ui";
import { exigirGestor } from "@/lib/sessao";
import type { Perfil } from "@/lib/tipos";

type Cli = { id: string; razao_social: string; ativo: boolean };

export default async function Transferir({ searchParams }: { searchParams: Promise<{ [k: string]: string | undefined }> }) {
  const f = await searchParams;
  const { supabase } = await exigirGestor();
  const { data: equipe } = await supabase.from("perfis").select("id, nome, ativo, papel").neq("papel", "cliente").order("nome");
  const pessoas = (equipe ?? []) as Pick<Perfil, "id" | "nome" | "ativo" | "papel">[];
  const de = f.de && pessoas.some((p) => p.id === f.de) ? f.de : "";

  let clientes: Cli[] = [];
  let tarefas = 0;
  let processos = 0;
  if (de) {
    const [c, t, p] = await Promise.all([
      supabase.from("clientes").select("id, razao_social, ativo").eq("responsavel_id", de).order("razao_social"),
      supabase.from("tarefas").select("id", { count: "exact", head: true }).eq("responsavel_id", de).in("status", ["pendente", "em_andamento"]),
      supabase.from("processos").select("id", { count: "exact", head: true }).eq("responsavel_id", de).eq("status", "andamento"),
    ]);
    clientes = (c.data ?? []) as Cli[];
    tarefas = t.count ?? 0;
    processos = p.count ?? 0;
  }
  const nomeDe = pessoas.find((p) => p.id === de)?.nome;

  return (
    <>
      <Titulo
        subtitulo="Passe os clientes, as tarefas em aberto e os processos de um colaborador para outro (desligamento, férias, redistribuição)."
        acao={
          <Link href="/app/usuarios" className="text-sm font-medium text-marca-600 hover:underline">
            Voltar para Usuários
          </Link>
        }
      >
        Transferir carteira
      </Titulo>
      {f.erro && <Aviso>{f.erro}</Aviso>}
      {f.ok && <Aviso tipo="ok">{f.ok}</Aviso>}

      <Cartao titulo="1. Quem está saindo?" className="mb-6">
        <form className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <Campo rotulo="Colaborador de origem">
              <Selecao name="de" defaultValue={de}>
                <option value="" disabled>
                  Escolha
                </option>
                {pessoas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                    {p.ativo ? "" : " (bloqueado)"}
                  </option>
                ))}
              </Selecao>
            </Campo>
          </div>
          <Botao type="submit" variante="secundario">
            Ver carteira
          </Botao>
        </form>
      </Cartao>

      {de && (
        <form action={transferirCarteira}>
          <input type="hidden" name="de" value={de} />
          <Cartao
            titulo={`2. Carteira de ${nomeDe}`}
            descricao={`${clientes.length} clientes · ${tarefas} tarefas em aberto · ${processos} processos em andamento`}
            className="mb-6"
            semEspaco
          >
            {clientes.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500">Nenhum cliente sob responsabilidade dessa pessoa.</p>
            ) : (
              <div className="grid gap-x-6 gap-y-1 px-5 py-4 md:grid-cols-2">
                {clientes.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 py-1 text-sm text-slate-700">
                    <input type="checkbox" name="clientes" value={c.id} defaultChecked className="h-4 w-4 accent-marca-600" />
                    <span className="truncate">{c.razao_social}</span>
                    {!c.ativo && <span className="text-xs text-slate-400">(inativo)</span>}
                  </label>
                ))}
              </div>
            )}
            <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              Desmarque os clientes que devem ficar com outra pessoa. Você pode fazer várias transferências, uma para cada colaborador.
            </p>
          </Cartao>

          <Cartao titulo="3. Para quem vai?">
            <div className="grid gap-4 md:grid-cols-2">
              <Campo rotulo="Colaborador de destino">
                <Selecao name="para" required defaultValue="">
                  <option value="" disabled>
                    Escolha
                  </option>
                  {pessoas
                    .filter((p) => p.ativo && p.id !== de)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                </Selecao>
              </Campo>
              <div className="flex flex-col justify-end gap-2 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="processos" value="1" defaultChecked className="h-4 w-4 accent-marca-600" />
                  Transferir também processos em andamento, etapas pendentes e tarefas internas (sem cliente)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="bloquear" value="1" className="h-4 w-4 accent-marca-600" />
                  Bloquear o acesso de {nomeDe} ao Hub depois de transferir
                </label>
              </div>
            </div>
            <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-slate-500">
              <li>Muda o responsável dos clientes marcados e das obrigações específicas deles.</li>
              <li>Tarefas em aberto desses clientes passam para o novo responsável. Tarefas concluídas continuam no nome de quem fez (histórico e desempenho).</li>
              <li>As próximas competências já serão geradas para o novo responsável.</li>
            </ul>
            <div className="mt-4">
              <Botao type="submit">Transferir carteira</Botao>
            </div>
          </Cartao>
        </form>
      )}
    </>
  );
}
