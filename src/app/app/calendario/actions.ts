"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ehGestor, exigirEquipe } from "@/lib/sessao";

// Conclui de uma vez as tarefas marcadas no calendário
export async function concluirEmLote(formData: FormData) {
  const { supabase, perfil } = await exigirEquipe();
  const ids = formData.getAll("ids").map(String).filter(Boolean);
  const volta = String(formData.get("volta") ?? "");
  const destino = volta.startsWith("/app/calendario") ? volta : "/app/calendario";
  if (ids.length === 0) redirect(destino);
  let consulta = supabase.from("tarefas").update({ status: "concluida" }).in("id", ids).in("status", ["pendente", "em_andamento"]);
  // Colaborador: obrigação só tem baixa pelo PDF do recibo (aba Arquivos)
  if (!ehGestor(perfil)) consulta = consulta.is("obrigacao_id", null);
  const { data } = await consulta.select("id");
  revalidatePath("/app", "layout");
  const puladas = ids.length - (data?.length ?? 0);
  const sep = destino.includes("?") ? "&" : "?";
  redirect(
    puladas > 0
      ? `${destino}${sep}aviso=${encodeURIComponent(`${puladas} obrigação(ões) não foram concluídas: a baixa é feita anexando o PDF do recibo em Arquivos.`)}`
      : destino,
  );
}
