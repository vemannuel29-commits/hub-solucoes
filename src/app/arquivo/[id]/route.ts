import { NextResponse } from "next/server";
import { criarClienteSupabase } from "@/lib/supabase/server";

// Baixa um documento. O RLS do banco e do storage decide se o usuário pode ver.
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const supabase = await criarClienteSupabase();
  const { data: doc } = await supabase.from("documentos").select("caminho, nome").eq("id", id).single();
  if (!doc) return new NextResponse("Documento não encontrado.", { status: 404 });
  // Comprovante de recebimento: só conta quando quem abre é o cliente (a função ignora a equipe)
  await supabase.rpc("registrar_acesso_documento", { p_doc: id });
  const { data } = await supabase.storage.from("documentos").createSignedUrl(doc.caminho, 60, { download: doc.nome });
  if (!data) return new NextResponse("Documento não encontrado.", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
