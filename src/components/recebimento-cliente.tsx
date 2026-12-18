import { CheckCheck, Clock3, EyeOff } from "lucide-react";

function dataHora(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
}

// Comprovante de recebimento: quando o cliente abriu/baixou o arquivo pelo portal
export function RecebimentoCliente({
  visivel,
  recebidoEm,
  ultimoAcesso,
  acessos,
  quem,
}: {
  visivel: boolean;
  recebidoEm?: string | null;
  ultimoAcesso?: string | null;
  acessos?: number;
  quem?: string | null;
}) {
  if (!visivel)
    return (
      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
        <EyeOff className="h-3.5 w-3.5" /> Não publicado
      </span>
    );
  if (!recebidoEm)
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
        <Clock3 className="h-3.5 w-3.5" /> Não aberto
      </span>
    );
  const detalhe = `Primeiro acesso: ${dataHora(recebidoEm)}${quem ? ` por ${quem}` : ""}${ultimoAcesso ? `\nÚltimo acesso: ${dataHora(ultimoAcesso)}` : ""}${acessos ? `\nAcessos: ${acessos}` : ""}`;
  return (
    <span title={detalhe} className="inline-flex flex-col">
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-emerald-700">
        <CheckCheck className="h-4 w-4" /> Recebido {dataHora(recebidoEm)}
      </span>
      {quem && <span className="text-[11px] text-slate-500">por {quem}{acessos && acessos > 1 ? ` · ${acessos} acessos` : ""}</span>}
    </span>
  );
}
