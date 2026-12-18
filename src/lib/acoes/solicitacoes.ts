"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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

// Portal: a mensagem segue pelo WhatsApp do escritório e fica registrada como atendimento
export async function registrarMensagemPortal(clienteId: string, mensagem: string) {
  const { supabase } = await exigirCliente();
  const texto = mensagem.trim();
  if (!clienteId || !texto) return;
  const assunto = texto.split("\n")[0].slice(0, 80);
  await supabase.from("solicitacoes").insert({ cliente_id: clienteId, assunto, mensagem: `${texto}\n\n(enviada pelo portal via WhatsApp)` });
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
  const resposta = String(formData.get("resposta") ?? "").trim();
  await supabase
    .from("solicitacoes")
    .update(resposta ? { status: "fechada", resposta, respondido_em: new Date().toISOString() } : { status: "fechada" })
    .eq("id", id);
  revalidatePath("/app", "layout");
}

// Atendimento que chegou pelo WhatsApp (ou telefone/presencial), registrado pelo colaborador
export async function registrarAtendimento(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const clienteId = String(formData.get("cliente_id") ?? "");
  const assunto = String(formData.get("assunto") ?? "").trim();
  const mensagem = String(formData.get("mensagem") ?? "").trim();
  const tarefaId = String(formData.get("tarefa_id") ?? "") || null;
  const encerrar = formData.get("encerrar") === "1";
  if (!clienteId || !assunto || !mensagem) redirect("/app/solicitacoes?erro=Preencha cliente, assunto e o que foi tratado.");
  const { data, error } = await supabase
    .from("solicitacoes")
    .insert({ cliente_id: clienteId, assunto, mensagem, origem: "whatsapp", tarefa_id: tarefaId, status: encerrar ? "fechada" : "aberta" })
    .select("protocolo")
    .single();
  if (error) redirect(`/app/solicitacoes?erro=${encodeURIComponent("Não foi possível registrar o atendimento.")}`);
  revalidatePath("/app", "layout");
  redirect(
    `/app/solicitacoes?ok=${encodeURIComponent(data?.protocolo ? `Atendimento encerrado. Protocolo ${data.protocolo}.` : "Atendimento registrado.")}`,
  );
}
