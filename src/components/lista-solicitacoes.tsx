import { responderSolicitacao, fecharSolicitacao } from "@/lib/acoes/solicitacoes";
import { AreaTexto, Botao, Etiqueta } from "@/components/ui";
import { formatarData } from "@/lib/formato";
import { NOME_STATUS_SOLICITACAO, type Solicitacao } from "@/lib/tipos";

const COR = { aberta: "amarelo", respondida: "azul", fechada: "cinza" } as const;

export function ListaSolicitacoes({
  solicitacoes,
  equipe,
  nomeCliente,
}: {
  solicitacoes: Solicitacao[];
  equipe: boolean;
  nomeCliente?: (id: string) => string;
}) {
  if (solicitacoes.length === 0) return <p className="text-sm text-slate-500">Nenhuma solicitação.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {solicitacoes.map((s) => (
        <li key={s.id} className="py-4">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <Etiqueta cor={COR[s.status]}>{NOME_STATUS_SOLICITACAO[s.status]}</Etiqueta>
            <span className="font-semibold text-slate-900">{s.assunto}</span>
            {nomeCliente && <span className="text-sm text-slate-500">· {nomeCliente(s.cliente_id)}</span>}
            <span className="text-xs text-slate-400">{formatarData(s.criado_em)}</span>
          </div>
          <p className="whitespace-pre-line text-sm text-slate-700">{s.mensagem}</p>
          {s.resposta && (
            <div className="mt-3 rounded-lg border border-marca-100 bg-marca-50/60 p-3 text-sm">
              <p className="mb-1 text-xs font-semibold text-marca-700">Resposta do escritório · {formatarData(s.respondido_em)}</p>
              <p className="whitespace-pre-line text-slate-700">{s.resposta}</p>
            </div>
          )}
          {equipe && s.status !== "fechada" && (
            <div className="mt-3 flex flex-col gap-2">
              <form action={responderSolicitacao} className="flex flex-col gap-2">
                <input type="hidden" name="id" value={s.id} />
                <AreaTexto name="resposta" rows={2} placeholder="Escreva a resposta ao cliente" required />
                <div>
                  <Botao type="submit">Responder</Botao>
                </div>
              </form>
              <form action={fecharSolicitacao}>
                <input type="hidden" name="id" value={s.id} />
                <button className="text-xs text-slate-500 hover:underline">Fechar solicitação</button>
              </form>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
