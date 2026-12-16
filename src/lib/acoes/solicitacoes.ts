"use server";

import { revalidatePath } from "next/cache";
import { exigirCliente, exigirEquipe } from "@/lib/sessao";

export async function abrirSolicitacao(_estado: string | null, formData: FormData) {
  const { supabase } = await exigirCliente();
  const clienteId = String(formData.get("cliente_id") ?? "");
  const assunto = String(formData.get("assunto") ?? "").trim();
  const mensagem = String(formData.get("mensagem") ?? "").trim();
  if (!clienteId || !assunto || !mensagem) return "Preencha assunto e mensagem.";
  const { error } = await supabase.from("solicitacoes").insert({ cliente_id: clienteId, assunto, mensagem });
  if (error) return "Não foi possível enviar a solicitação.";
  revalidatePath("/portal");
  return "ok";
}

export async function responderSolicitacao(formData: FormData) {
  const { supabase, perfil } = await exigirEquipe();
  const id = String(formData.get("id") ?? "");
  const resposta = String(formData.get("resposta") ?? "").trim();
  if (!id || !resposta) return;
  await supabase
    .from("solicitacoes")
    .update({ resposta, status: "respondida", respondido_por: perfil.id, respondido_em: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/app", "layout");
}

export async function fecharSolicitacao(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("solicitacoes").update({ status: "fechada" }).eq("id", id);
  revalidatePath("/app", "layout");
}
