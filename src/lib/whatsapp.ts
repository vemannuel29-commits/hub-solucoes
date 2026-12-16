// Link wa.me: abre a conversa no WhatsApp (Web ou app) com a mensagem já escrita.
// Não usa API paga; o colaborador envia pelo WhatsApp do escritório.
export function linkWhatsApp(telefone: string | null | undefined, texto: string) {
  let numero = (telefone ?? "").replace(/\D/g, "");
  if (numero.length === 10 || numero.length === 11) numero = `55${numero}`;
  if (numero.length < 12) return null;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
