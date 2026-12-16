import { responderSolicitacao, fecharSolicitacao } from "@/lib/acoes/solicitacoes";
import { BotaoWhatsApp } from "@/components/botao-whatsapp";
import { AreaTexto, Botao, Etiqueta } from "@/components/ui";
import { formatarData } from "@/lib/formato";
import { NOME_STATUS_SOLICITACAO, type Solicitacao } from "@/lib/tipos";

const COR = { aberta: "amarelo", respondida: "azul", fechada: "cinza" } as const;

export function ListaSolicitacoes({
  solicitacoes,
  equipe,
  nomeCliente,
  telefoneCliente,
}: {
  solicitacoes: Solicitacao[];
  equipe: boolean;
  nomeCliente?: (id: string) => string;
  telefoneCliente?: (id: string) => string | null;
}) {
  if (solicitacoes.length === 0) return <p className="text-sm text-slate-500">Nenhum atendimento.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {solicitacoes.map((s) => {
        const telefone = telefoneCliente?.(s.cliente_id) ?? null;
        const cliente = nomeCliente?.(s.cliente_id) ?? "";
        return (
          <li key={s.id} className="py-4">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <Etiqueta cor={COR[s.status]}>{NOME_STATUS_SOLICITACAO[s.status]}</Etiqueta>
              {s.origem === "whatsapp" && <Etiqueta cor="verde">WhatsApp</Etiqueta>}
              <span className="font-semibold text-slate-900">{s.assunto}</span>
              {nomeCliente && <span className="text-sm text-slate-500">· {cliente}</span>}
              <span className="text-xs text-slate-400">{formatarData(s.criado_em)}</span>
              {s.protocolo && (
                <span className="ml-auto rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  Protocolo {s.protocolo}
                </span>
              )}
            </div>
            <p className="whitespace-pre-line text-sm text-slate-700">{s.mensagem}</p>
            {s.resposta && (
              <div className="mt-3 rounded-lg border border-marca-100 bg-marca-50/60 p-3 text-sm">
                <p className="mb-1 text-xs font-semibold text-marca-700">Resposta do escritório · {formatarData(s.respondido_em)}</p>
                <p className="whitespace-pre-line text-slate-700">{s.resposta}</p>
              </div>
            )}
            {equipe && s.status === "fechada" && s.protocolo && (
              <div className="mt-3">
                <BotaoWhatsApp
                  telefone={telefone}
                  rotulo="Enviar protocolo ao cliente"
                  texto={`Olá, ${cliente}! Seu atendimento "${s.assunto}" foi encerrado.\nProtocolo nº ${s.protocolo}.\nForte Contabilidade`}
                />
              </div>
            )}
            {equipe && s.status !== "fechada" && (
              <div className="mt-3 flex flex-col gap-2">
                <form className="flex flex-col gap-2">
                  <input type="hidden" name="id" value={s.id} />
                  <AreaTexto name="resposta" rows={2} placeholder="Resposta ao cliente ou resumo do que foi resolvido" />
                  <div className="flex flex-wrap items-center gap-2">
                    {s.origem !== "whatsapp" && (
                      <Botao type="submit" formAction={responderSolicitacao} variante="secundario">
                        Responder no portal
                      </Botao>
                    )}
                    <Botao type="submit" formAction={fecharSolicitacao}>
                      Encerrar com protocolo
                    </Botao>
                    <BotaoWhatsApp telefone={telefone} rotulo="Abrir conversa" texto={`Olá, ${cliente}! Sobre "${s.assunto}": `} />
                  </div>
                </form>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
