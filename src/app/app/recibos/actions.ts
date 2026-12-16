"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe } from "@/lib/sessao";

const TAMANHO_MAXIMO = 10 * 1024 * 1024;
const voltar = (tipo: "ok" | "erro", msg: string) => redirect(`/app/recibos?${tipo}=${encodeURIComponent(msg)}`);

// Anexa o recibo da obrigação acessória e, se pedido, conclui a tarefa do mês
export async function enviarRecibo(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const clienteId = String(formData.get("cliente_id") ?? "");
  const obrigacaoId = String(formData.get("obrigacao_id") ?? "");
  const mes = String(formData.get("competencia") ?? "");
  const arquivo = formData.get("arquivo");
  if (!clienteId || !obrigacaoId || !/^\d{4}-\d{2}$/.test(mes)) voltar("erro", "Preencha cliente, obrigação e competência.");
  if (!(arquivo instanceof File) || arquivo.size === 0) voltar("erro", "Escolha o PDF do recibo.");
  const pdf = arquivo as File;
  if (pdf.size > TAMANHO_MAXIMO) voltar("erro", "Arquivo maior que 10 MB.");
  if (pdf.type !== "application/pdf" && !pdf.name.toLowerCase().endsWith(".pdf")) voltar("erro", "Envie o recibo em PDF.");

  const competencia = `${mes}-01`;
  const nomeSeguro = pdf.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").slice(-120);
  const caminho = `${clienteId}/recibos/${randomUUID()}-${nomeSeguro}`;
  const { error: erroUpload } = await supabase.storage.from("documentos").upload(caminho, pdf, { contentType: "application/pdf" });
  if (erroUpload) voltar("erro", "Não foi possível enviar o arquivo.");

  const { data: tarefa } = await supabase
    .from("tarefas")
    .select("id, status")
    .eq("cliente_id", clienteId)
    .eq("obrigacao_id", obrigacaoId)
    .eq("competencia", competencia)
    .maybeSingle();

  const { data: doc, error } = await supabase
    .from("documentos")
    .insert({
      cliente_id: clienteId,
      nome: pdf.name,
      caminho,
      categoria: "recibo",
      competencia,
      obrigacao_id: obrigacaoId,
      tarefa_id: tarefa?.id ?? null,
      visivel_cliente: formData.get("visivel_cliente") === "on",
    })
    .select("id")
    .single();
  if (error || !doc) {
    await supabase.storage.from("documentos").remove([caminho]);
    voltar("erro", "Não foi possível registrar o recibo.");
  }

  let msg = "Recibo anexado.";
  if (tarefa && formData.get("concluir") === "on") {
    await supabase
      .from("tarefas")
      .update({
        arquivo_url: `/arquivo/${doc!.id}`,
        arquivo_nome: pdf.name,
        ...(tarefa.status === "concluida" ? {} : { status: "concluida" }),
      })
      .eq("id", tarefa.id);
    msg = tarefa.status === "concluida" ? "Recibo anexado à tarefa (já estava concluída)." : "Recibo anexado e tarefa concluída.";
  } else if (!tarefa) {
    msg = "Recibo anexado. Não havia tarefa dessa obrigação na competência para concluir.";
  }
  revalidatePath("/app", "layout");
  voltar("ok", msg);
}

export async function excluirRecibo(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = String(formData.get("id") ?? "");
  const { data } = await supabase.from("documentos").delete().eq("id", id).eq("categoria", "recibo").select("caminho, tarefa_id").single();
  if (data) {
    await supabase.storage.from("documentos").remove([data.caminho]);
    if (data.tarefa_id) await supabase.from("tarefas").update({ arquivo_url: null, arquivo_nome: null }).eq("id", data.tarefa_id).eq("arquivo_url", `/arquivo/${id}`);
  }
  revalidatePath("/app", "layout");
}
