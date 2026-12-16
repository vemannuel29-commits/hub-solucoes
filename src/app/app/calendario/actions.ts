"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe } from "@/lib/sessao";

// Conclui de uma vez as tarefas marcadas no calendário
export async function concluirEmLote(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const ids = formData.getAll("ids").map(String).filter(Boolean);
  const volta = String(formData.get("volta") ?? "");
  const destino = volta.startsWith("/app/calendario") ? volta : "/app/calendario";
  if (ids.length === 0) redirect(destino);
  await supabase.from("tarefas").update({ status: "concluida" }).in("id", ids).in("status", ["pendente", "em_andamento"]);
  revalidatePath("/app", "layout");
  redirect(destino);
}
