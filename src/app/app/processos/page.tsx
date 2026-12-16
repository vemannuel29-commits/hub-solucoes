import Link from "next/link";
import { AlarmClock, CheckCircle2, FolderKanban, Settings2 } from "lucide-react";
import { abrirProcesso } from "./actions";
import { AreaTexto, Aviso, Botao, Campo, Cartao, Celula, Entrada, Etiqueta, Indicador, Selecao, Tabela, Titulo, estiloBotaoLink } from "@/components/ui";
import { formatarData, hojeIso } from "@/lib/formato";
import { ehGestor, exigirEquipe } from "@/lib/sessao";
import type { Perfil } from "@/lib/tipos";

type Filtros = { [k: string]: string | undefined };
type Processo = {
  id: string;
  titulo: string;
  status: "andamento" | "concluido" | "cancelado";
  inicio: string;
  responsavel_id: string | null;
  cliente_id: string | null;
  processo_etapas: { feita: boolean; prazo: string | null }[];
};

export default async function Processos({ searchParams }: { searchParams: Promise<Filtros> }) {
  const f = await searchParams;
  const { supabase, perfil } = await exigirEquipe();
  const hoje = hojeIso();
  const situacao = f.situacao ?? "andamento";

  let consulta = supabase
    .from("processos")
    .select("id, titulo, status, inicio, responsavel_id, cliente_id, processo_etapas(feita, prazo)")
    .order("criado_em", { ascending: false })
    .limit(300);
  if (situacao !== "todos") consulta = consulta.eq("status", situacao);
  if (f.responsavel) consulta = consulta.eq("responsavel_id", f.responsavel);

  const [{ data }, { data: modelos }, { data: clientes }, { data: equipe }, { count: emAndamento }, { count: concluidos }] = await Promise.all([
    consulta,
    supabase.from("processo_modelos").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("clientes").select("id, razao_social").eq("ativo", true).order("razao_social"),
    supabase.from("perfis").select("id, nome").neq("papel", "cliente").eq("ativo", true).order("nome"),
    supabase.from("processos").select("id", { count: "exact", head: true }).eq("status", "andamento"),
    supabase.from("processos").select("id", { count: "exact", head: true }).eq("status", "concluido"),
  ]);
  const lista = (data ?? []) as Processo[];
  const pessoas = (equipe ?? []) as Pick<Perfil, "id" | "nome">[];
  const nomePessoa = new Map(pessoas.map((p) => [p.id, p.nome]));
  const atrasado = (p: Processo) => p.status === "andamento" && p.processo_etapas.some((e) => !e.feita && e.prazo && e.prazo < hoje);
  const atrasados = lista.filter(atrasado).length;

  return (
    <>
      <Titulo
        subtitulo="Abertura, alteração, baixa e outros processos do escritório, com checklist de etapas"
        acao={
          ehGestor(perfil) ? (
            <Link href="/app/processos/modelos" className={estiloBotaoLink}>
              <Settings2 className="h-4 w-4" /> Modelos
            </Link>
          ) : undefined
        }
      >
        Processos
      </Titulo>
      {f.erro && <Aviso>{f.erro}</Aviso>}
      {f.ok && <Aviso tipo="ok">{f.ok}</Aviso>}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link href="/app/processos?situacao=andamento">
          <Indicador rotulo="Em andamento" valor={emAndamento ?? 0} icone={FolderKanban} detalhe="Processos abertos" />
        </Link>
        <Indicador rotulo="Com etapa atrasada" valor={situacao === "andamento" ? atrasados : "-"} icone={AlarmClock} tom="vermelho" detalhe="Prazo de alguma etapa já passou" />
        <Link href="/app/processos?situacao=concluido">
          <Indicador rotulo="Concluídos" valor={concluidos ?? 0} icone={CheckCircle2} tom="verde" detalhe="Total no histórico" />
        </Link>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <Cartao semEspaco>
            <form className="grid grid-cols-1 items-end gap-3 border-b border-slate-100 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <Campo rotulo="Situação">
                <Selecao name="situacao" defaultValue={situacao} className="w-full">
                  <option value="andamento">Em andamento</option>
                  <option value="concluido">Concluídos</option>
                  <option value="cancelado">Cancelados</option>
                  <option value="todos">Todos</option>
                </Selecao>
              </Campo>
              <Campo rotulo="Responsável">
                <Selecao name="responsavel" defaultValue={f.responsavel ?? ""} className="w-full">
                  <option value="">Todos</option>
                  {pessoas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Botao type="submit" variante="secundario">
                Filtrar
              </Botao>
            </form>
            <Tabela cabecalho={["Processo", "Responsável", "Início", "Andamento", "Situação"]} vazio={lista.length === 0}>
              {lista.map((p) => {
                const total = p.processo_etapas.length;
                const feitas = p.processo_etapas.filter((e) => e.feita).length;
                const pct = total ? Math.round((feitas / total) * 100) : 0;
                return (
                  <tr key={p.id}>
                    <Celula>
                      <Link href={`/app/processos/${p.id}`} className="font-medium text-slate-900 hover:text-marca-600">
                        {p.titulo}
                      </Link>
                    </Celula>
                    <Celula>{p.responsavel_id ? nomePessoa.get(p.responsavel_id) ?? "-" : "-"}</Celula>
                    <Celula className="tabular-nums">{formatarData(p.inicio)}</Celula>
                    <Celula className="min-w-40">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-marca-600" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs tabular-nums text-slate-500">
                          {feitas}/{total}
                        </span>
                      </div>
                    </Celula>
                    <Celula>
                      {p.status === "concluido" ? (
                        <Etiqueta cor="verde">Concluído</Etiqueta>
                      ) : p.status === "cancelado" ? (
                        <Etiqueta>Cancelado</Etiqueta>
                      ) : atrasado(p) ? (
                        <Etiqueta cor="vermelho">Etapa atrasada</Etiqueta>
                      ) : (
                        <Etiqueta cor="azul">Em andamento</Etiqueta>
                      )}
                    </Celula>
                  </tr>
                );
              })}
            </Tabela>
          </Cartao>
        </div>

        <Cartao titulo="Abrir processo" descricao="O checklist e os prazos vêm do modelo escolhido.">
          {(modelos ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum modelo cadastrado. O gestor cadastra em Modelos.</p>
          ) : (
            <form action={abrirProcesso} className="flex flex-col gap-3">
              <Campo rotulo="Modelo">
                <Selecao name="modelo_id" required className="w-full">
                  {(modelos ?? []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Cliente">
                <Selecao name="cliente_id" defaultValue="" className="w-full">
                  <option value="">Ainda não é cliente</option>
                  {(clientes ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razao_social}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Interessado (se ainda não é cliente)">
                <Entrada name="interessado" placeholder="Ex.: João da Silva - nova empresa" />
              </Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo rotulo="Responsável">
                  <Selecao name="responsavel_id" defaultValue={perfil.id} className="w-full">
                    <option value="">Ninguém</option>
                    {pessoas.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </Selecao>
                </Campo>
                <Campo rotulo="Início">
                  <Entrada type="date" name="inicio" defaultValue={hoje} className="w-full" />
                </Campo>
              </div>
              <Campo rotulo="Observações">
                <AreaTexto name="observacoes" rows={2} />
              </Campo>
              <Botao type="submit">Abrir processo</Botao>
            </form>
          )}
        </Cartao>
      </div>
    </>
  );
}
