import { MessageCircle } from "lucide-react";
import { linkWhatsApp } from "@/lib/whatsapp";

export function BotaoWhatsApp({ telefone, texto, rotulo }: { telefone: string | null | undefined; texto: string; rotulo?: string }) {
  const href = linkWhatsApp(telefone, texto);
  const base = "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium";
  if (!href)
    return (
      <span title="Cadastre o WhatsApp do cliente (campo Telefone)" className={`${base} cursor-not-allowed bg-slate-100 text-slate-400`}>
        <MessageCircle className="h-4 w-4" />
        {rotulo}
      </span>
    );
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" title="Abrir conversa no WhatsApp" className={`${base} bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100`}>
      <MessageCircle className="h-4 w-4" />
      {rotulo}
    </a>
  );
}
