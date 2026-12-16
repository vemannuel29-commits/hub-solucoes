"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe, exigirGestor } from "@/lib/sessao";
import { DEPARTAMENTOS, STATUS_TAREFA, type Departamento, type StatusTarefa } from "@/lib/tipos";

function texto(formData: FormData, campo: string) {
  const v = String(formData.get(campo) ?? "").trim();
  return v === "" ? null : v;
}

export async function criarTarefa(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const titulo = texto(formData, "titulo");
  const vencimento = texto(formData, "vencimento");
  const departamento = texto(formData, "departamento") as Departamento | null;
  if (!titulo || !vencimento || !departamento || !DEPARTAMENTOS.includes(departamento)) {
    redirect("/app/tarefas?erro=Preencha título, departamento e vencimento.");
  }
  const { error } = await supabase.from("tarefas").insert({
    titulo,
    vencimento,
    departamento,
    descricao: texto(formData, "descricao"),
    cliente_id: texto(formData, "cliente_id"),
    responsavel_id: texto(formData, "responsavel_id"),
  });
  if (error) redirect(`/app/tarefas?erro=${encodeURIComponent("Não foi possível criar a tarefa.")}`);
  revalidatePath("/app", "layout");
  redirect("/app/tarefas?ok=Tarefa criada.");
}

export async function alterarStatus(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = texto(formData, "id");
  const status = texto(formData, "status") as StatusTarefa | null;
  if (!id || !status || !STATUS_TAREFA.includes(status)) return;
  const { error } = await supabase.from("tarefas").update({ status }).eq("id", id);
  if (error?.code === "P0001") redirect(`/app/tarefas?erro=${encodeURIComponent(error.message)}`);
  revalidatePath("/app", "layout");
}

export async function alterarResponsavel(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = texto(formData, "id");
  if (!id) return;
  await supabase.from("tarefas").update({ responsavel_id: texto(formData, "responsavel_id") }).eq("id", id);
  revalidatePath("/app", "layout");
}

export async function gerarTarefasDoMes(formData: FormData) {
  const { supabase } = await exigirGestor();
  const mes = texto(formData, "competencia"); // AAAA-MM
  if (!mes || !/^\d{4}-\d{2}$/.test(mes)) redirect("/app/tarefas?erro=Informe a competência.");
  const { data, error } = await supabase.rpc("gerar_tarefas_competencia", { p_competencia: `${mes}-01` });
  if (error) redirect(`/app/tarefas?erro=${encodeURIComponent("Não foi possível gerar as tarefas.")}`);
  revalidatePath("/app", "layout");
  redirect(`/app/tarefas?ok=${encodeURIComponent(`${data ?? 0} tarefas geradas para ${mes.slice(5)}/${mes.slice(0, 4)}.`)}`);
}

export async function excluirTarefa(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = texto(formData, "id");
  if (!id) return;
  await supabase.from("tarefas").delete().eq("id", id);
  revalidatePath("/app", "layout");
}
