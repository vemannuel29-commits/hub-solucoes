import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { adicionarEtapa, alterarStatusProcesso, excluirProcesso, marcarEtapa, salvarEtapa } from "../actions";
import { Botao, Cartao, Entrada, Etiqueta, Titulo } from "@/components/ui";
import { formatarData, hojeIso } from "@/lib/formato";
import { ehGestor, exigirEquipe } from "@/lib/sessao";
import type { Perfil } from "@/lib/tipos";

type Etapa = {
  id: string;
  ordem: number;
  titulo: string;
  prazo: string | null;
  responsavel_id: string | null;
  feita: boolean;
  feita_em: string | null;
  feita_por: string | null;
  observacao: string | null;
};

export default async function Processo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, perfil } = await exigirEquipe();
  const hoje = hojeIso();
  const [{ data: processo }, { data: etapas }, { data: equipe }] = await Promise.all([
    supabase.from("processos").select("*, clientes(razao_social)").eq("id", id).maybeSingle(),
    supabase.from("processo_etapas").select("*").eq("processo_id", id).order("ordem"),
    supabase.from("perfis").select("id, nome").neq("papel", "cliente").order("nome"),
  ]);
  if (!processo) notFound();
  const lista = (etapas ?? []) as Etapa[];
  const pessoas = (equipe ?? []) as Pick<Perfil, "id" | "nome">[];
  const nomePessoa = new Map(pessoas.map((p) => [p.id, p.nome]));
  const feitas = lista.filter((e) => e.feita).length;
  const pct = lista.length ? Math.round((feitas / lista.length) * 100) : 0;
  const cliente = processo.clientes as { razao_social: string } | null;

  return (
    <>
      <Titulo
        subtitulo={
          <>
            {cliente ? (
              <Link href={`/app/clientes/${processo.cliente_id}`} className="text-marca-600 hover:underline">
                {cliente.razao_social}
              </Link>
            ) : (
              processo.interessado
            )}
            {" · "}Início {formatarData(processo.inicio)}
            {processo.responsavel_id && ` · Responsável: ${nomePessoa.get(processo.responsavel_id) ?? "-"}`}
          </>
        }
        acao={
          <Link href="/app/processos" className="text-sm font-medium text-marca-600 hover:underline">
            Voltar para Processos
          </Link>
        }
      >
        {processo.titulo}
      </Titulo>

      <Cartao className="mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-60 flex-1">
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="font-medium text-slate-700">Andamento</span>
              <span className="tabular-nums text-slate-500">
                {feitas} de {lista.length} etapas · {pct}%
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-marca-600 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {processo.status === "concluido" ? (
            <Etiqueta cor="verde">Concluído</Etiqueta>
          ) : processo.status === "cancelado" ? (
            <Etiqueta>Cancelado</Etiqueta>
          ) : null}
          <div className="flex items-center gap-2">
            {processo.status === "andamento" ? (
              <>
                <form action={alterarStatusProcesso}>
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="status" value="concluido" />
                  <Botao type="submit">Concluir processo</Botao>
                </form>
                <form action={alterarStatusProcesso}>
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="status" value="cancelado" />
                  <Botao type="submit" variante="secundario">
                    Cancelar
                  </Botao>
                </form>
              </>
            ) : (
              <form action={alterarStatusProcesso}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="status" value="andamento" />
                <Botao type="submit" variante="secundario">
                  Reabrir
                </Botao>
              </form>
            )}
            {ehGestor(perfil) && (
              <form action={excluirProcesso}>
                <input type="hidden" name="id" value={id} />
                <Botao type="submit" variante="perigo">
                  Excluir
                </Botao>
              </form>
            )}
          </div>
        </div>
        {processo.observacoes && <p className="mt-4 text-sm text-slate-600">{processo.observacoes}</p>}
      </Cartao>

      <Cartao titulo="Checklist" descricao="Marque cada etapa ao concluir. Ajuste prazo, responsável e anotações quando precisar." semEspaco>
        <ul className="divide-y divide-slate-100">
          {lista.map((e) => {
            const atrasada = !e.feita && e.prazo && e.prazo < hoje;
            return (
              <li key={e.id} className="px-5 py-3">
                <div className="flex items-start gap-3">
                  <form action={marcarEtapa} className="pt-0.5">
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="processo_id" value={id} />
                    <input type="hidden" name="feita" value={e.feita ? "0" : "1"} />
                    <button type="submit" title={e.feita ? "Desmarcar" : "Marcar como feita"}>
                      {e.feita ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5 text-slate-300 hover:text-marca-600" />}
                    </button>
                  </form>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium ${e.feita ? "text-slate-400 line-through" : "text-slate-900"}`}>
                      {e.ordem}. {e.titulo}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {e.feita
                        ? `Feita em ${formatarData(e.feita_em!.slice(0, 10))}${e.feita_por ? ` por ${nomePessoa.get(e.feita_por) ?? ""}` : ""}`
                        : e.prazo
                          ? atrasada
                            ? <span className="font-medium text-red-600">Atrasada · prazo {formatarData(e.prazo)}</span>
                            : `Prazo ${formatarData(e.prazo)}`
                          : "Sem prazo"}
                      {e.responsavel_id && ` · ${nomePessoa.get(e.responsavel_id) ?? ""}`}
                    </p>
                    {e.observacao && <p className="mt-1 text-xs text-slate-600">{e.observacao}</p>}
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs font-medium text-marca-600">Editar</summary>
                      <form action={salvarEtapa} className="mt-2 grid gap-2 md:grid-cols-[10rem_minmax(0,12rem)_minmax(0,1fr)_auto]">
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="processo_id" value={id} />
                        <Entrada type="date" name="prazo" defaultValue={e.prazo ?? ""} />
                        <select name="responsavel_id" defaultValue={e.responsavel_id ?? ""} className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-sm">
                          <option value="">Sem responsável</option>
                          {pessoas.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome}
                            </option>
                          ))}
                        </select>
                        <Entrada name="observacao" defaultValue={e.observacao ?? ""} placeholder="Anotação (protocolo, pendência...)" />
                        <Botao type="submit" variante="secundario">
                          Salvar
                        </Botao>
                      </form>
                    </details>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <form action={adicionarEtapa} className="grid gap-2 border-t border-slate-100 p-5 md:grid-cols-[minmax(0,1fr)_10rem_auto]">
          <input type="hidden" name="processo_id" value={id} />
          <Entrada name="titulo" placeholder="Adicionar etapa só neste processo" required />
          <Entrada type="date" name="prazo" />
          <Botao type="submit" variante="secundario">
            Adicionar
          </Botao>
        </form>
      </Cartao>
    </>
  );
}
