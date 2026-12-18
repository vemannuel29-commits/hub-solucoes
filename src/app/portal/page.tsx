import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck2, CheckCircle2, ChevronLeft, ChevronRight, Clock3, FileText, Receipt, Upload } from "lucide-react";
import { NovaSolicitacao } from "./nova-solicitacao";
import { EnvioDocumento } from "@/components/envio-documento";
import { ListaSolicitacoes } from "@/components/lista-solicitacoes";
import { Cartao, Etiqueta, Indicador, Selecao } from "@/components/ui";
import { formatarCnpj, formatarCompetencia, formatarData, hojeIso } from "@/lib/formato";
import { exigirPortal } from "@/lib/sessao";
import { nomeCategoria, type Cliente, type Documento, type Solicitacao } from "@/lib/tipos";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
type ObrigacaoPortal = { nome: string; competencia: string | null; vencimento: string; entregue: boolean; entregue_em: string | null; recibo_id: string | null };

function deslocarMes(mes: string, n: number) {
  const d = new Date(`${mes}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

function ListaArquivos({ docs, vazio }: { docs: Documento[]; vazio: string }) {
  if (docs.length === 0) return <p className="px-5 py-6 text-center text-sm text-slate-500">{vazio}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {docs.map((d) => (
        <li key={d.id} className="flex items-center gap-3 px-5 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-marca-50 text-marca-600">
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <a href={`/arquivo/${d.id}`} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-slate-900 hover:text-marca-600">
              {d.nome}
            </a>
            <p className="text-xs text-slate-500">
              {nomeCategoria(d.categoria)}
              {d.competencia ? ` · competência ${formatarCompetencia(d.competencia)}` : ""} · {formatarData(d.criado_em)}
            </p>
          </div>
          <a href={`/arquivo/${d.id}`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-marca-600 hover:underline">
            Abrir
          </a>
        </li>
      ))}
    </ul>
  );
}

export default async function Portal({ searchParams }: { searchParams: Promise<{ empresa?: string; ver?: string; mes?: string }> }) {
  const f = await searchParams;
  const { supabase, previa } = await exigirPortal();
  const hoje = hojeIso();
  const mes = f.mes && /^\d{4}-\d{2}$/.test(f.mes) ? f.mes : hoje.slice(0, 7);

  // Cliente: o RLS só devolve as empresas dele. Equipe (pré-visualização): a empresa escolhida em ?ver=
  let lista: Cliente[] = [];
  if (previa) {
    if (!f.ver) redirect("/app/clientes");
    const { data } = await supabase.from("clientes").select("*").eq("id", f.ver);
    lista = (data ?? []) as Cliente[];
  } else {
    const { data } = await supabase.from("clientes").select("*").eq("ativo", true).order("razao_social");
    lista = (data ?? []) as Cliente[];
  }
  if (lista.length === 0) {
    return <p className="text-slate-600">Seu acesso ainda não foi ligado a uma empresa. Fale com o escritório.</p>;
  }
  const cliente = lista.find((c) => c.id === f.empresa) ?? lista[0];
  const fimMes = new Date(`${deslocarMes(mes, 1)}-01T00:00:00Z`);
  fimMes.setUTCDate(0);

  const [{ data: documentos }, { data: solicitacoes }, { data: obrig }] = await Promise.all([
    supabase.from("documentos").select("*").eq("cliente_id", cliente.id).eq("visivel_cliente", true).order("criado_em", { ascending: false }).limit(150),
    supabase.from("solicitacoes").select("*").eq("cliente_id", cliente.id).order("criado_em", { ascending: false }).limit(30),
    supabase.rpc("portal_obrigacoes", { p_cliente: cliente.id, p_de: `${mes}-01`, p_ate: fimMes.toISOString().slice(0, 10) }),
  ]);
  const docs = (documentos ?? []) as Documento[];
  const obrigacoes = (obrig ?? []) as ObrigacaoPortal[];
  const entregues = obrigacoes.filter((o) => o.entregue).length;
  const guias = docs.filter((d) => d.categoria === "guia").slice(0, 12);
  const recibos = docs.filter((d) => d.categoria === "recibo").slice(0, 12);
  const enviados = docs.filter((d) => d.categoria === "enviado_pelo_cliente");
  const outros = docs.filter((d) => !["guia", "recibo", "enviado_pelo_cliente"].includes(d.categoria));
  const abertas = ((solicitacoes ?? []) as Solicitacao[]).filter((s) => s.status === "aberta").length;

  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (previa && f.ver) p.set("ver", f.ver);
    if (!previa && lista.length > 1) p.set("empresa", cliente.id);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `/portal?${p.toString()}`;
  };
  const [ano, m] = mes.split("-").map(Number);

  return (
    <>
      <section className="mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-marca-900 to-marca-600 px-6 py-6 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-white/70">Portal do cliente · Forte Contabilidade</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{cliente.razao_social}</h1>
            <p className="mt-1 text-sm text-white/80">
              CNPJ {formatarCnpj(cliente.cnpj)} · {cliente.regime}
              {cliente.municipio ? ` · ${cliente.municipio}/${cliente.uf}` : ""}
            </p>
          </div>
          {!previa && lista.length > 1 && (
            <form className="flex items-center gap-2">
              <Selecao name="empresa" defaultValue={cliente.id} className="h-9 border-white/20 bg-white/10 text-white">
                {lista.map((c) => (
                  <option key={c.id} value={c.id} className="text-slate-900">
                    {c.razao_social}
                  </option>
                ))}
              </Selecao>
              <button className="rounded-lg bg-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/25">Trocar</button>
            </form>
          )}
        </div>
      </section>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Indicador rotulo={`Obrigações de ${MESES[m - 1].toLowerCase()}`} valor={`${entregues}/${obrigacoes.length}`} icone={CalendarCheck2} tom="verde" detalhe="entregues pelo escritório" />
        <Indicador rotulo="Guias disponíveis" valor={guias.length} icone={Receipt} tom="ambar" detalhe="Para pagamento (veja abaixo)" />
        <Indicador rotulo="Solicitações em aberto" valor={abertas} icone={Clock3} detalhe="Aguardando resposta do escritório" />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Cartao
            titulo="Obrigações do mês"
            descricao="Declarações e guias que o escritório cuida para a sua empresa"
            acao={
              <div className="flex items-center gap-1 text-sm">
                <Link href={qs({ mes: deslocarMes(mes, -1) })} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label="Mês anterior">
                  <ChevronLeft className="h-4 w-4" />
                </Link>
                <span className="w-28 text-center font-medium text-slate-700">
                  {MESES[m - 1].slice(0, 3)}/{ano}
                </span>
                <Link href={qs({ mes: deslocarMes(mes, 1) })} className="rounded-md p-1 text-slate-500 hover:bg-slate-100" aria-label="Próximo mês">
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            }
            semEspaco
          >
            {obrigacoes.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">Nenhuma obrigação com vencimento neste mês.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {obrigacoes.map((o, i) => (
                  <li key={i} className="flex items-center gap-3 px-5 py-3">
                    {o.entregue ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : <Clock3 className="h-5 w-5 shrink-0 text-slate-400" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">{o.nome}</p>
                      <p className="text-xs text-slate-500">
                        {o.competencia ? `Competência ${formatarCompetencia(o.competencia)} · ` : ""}prazo {formatarData(o.vencimento)}
                      </p>
                    </div>
                    {o.entregue ? (
                      <div className="flex items-center gap-2">
                        <Etiqueta cor="verde">Entregue{o.entregue_em ? ` em ${formatarData(o.entregue_em.slice(0, 10))}` : ""}</Etiqueta>
                        {o.recibo_id && (
                          <a href={`/arquivo/${o.recibo_id}`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-marca-600 hover:underline">
                            Recibo
                          </a>
                        )}
                      </div>
                    ) : (
                      <Etiqueta>Em andamento</Etiqueta>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Cartao>

          <Cartao titulo="Guias para pagamento" descricao="DAS, DARF, FGTS e outras guias enviadas pelo escritório" semEspaco>
            <ListaArquivos docs={guias} vazio="Nenhuma guia disponível no momento." />
          </Cartao>

          <Cartao titulo="Recibos de entrega" descricao="Comprovantes das declarações transmitidas" semEspaco>
            <ListaArquivos docs={recibos} vazio="Os recibos aparecem aqui assim que o escritório entrega cada declaração." />
          </Cartao>

          {outros.length > 0 && (
            <Cartao titulo="Outros documentos" descricao="Certidões, contratos, folha, balancetes" semEspaco>
              <ListaArquivos docs={outros} vazio="" />
            </Cartao>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Cartao titulo="Enviar documento ao escritório" descricao="Notas, extratos, comprovantes e outros arquivos">
            <fieldset disabled={previa} className="disabled:opacity-60">
              <EnvioDocumento clienteId={cliente.id} equipe={false} />
            </fieldset>
            {enviados.length > 0 && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                <Upload className="h-3.5 w-3.5" /> Você já enviou {enviados.length} arquivo(s).
              </p>
            )}
          </Cartao>
          <Cartao titulo="Falar com o escritório" descricao="Sua mensagem vira um atendimento com número de protocolo">
            <fieldset disabled={previa} className="disabled:opacity-60">
              <NovaSolicitacao clienteId={cliente.id} />
            </fieldset>
          </Cartao>
          <Cartao titulo="Minhas solicitações">
            <ListaSolicitacoes solicitacoes={(solicitacoes ?? []) as Solicitacao[]} equipe={false} />
          </Cartao>
        </div>
      </div>
    </>
  );
}
