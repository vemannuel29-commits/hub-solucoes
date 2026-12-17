"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { exigirGestor } from "@/lib/sessao";

export async function transferirCarteira(formData: FormData) {
  const { supabase, perfil } = await exigirGestor();
  const de = String(formData.get("de") ?? "");
  const para = String(formData.get("para") ?? "");
  const clientes = formData.getAll("clientes").map(String).filter(Boolean);
  const processos = formData.get("processos") === "1";
  const bloquear = formData.get("bloquear") === "1";
  const voltar = `/app/usuarios/transferir?de=${de}`;
  if (!de || !para || de === para) redirect(`${voltar}&erro=Escolha quem sai e quem recebe (pessoas diferentes).`);
  if (clientes.length === 0 && !processos) redirect(`${voltar}&erro=Marque ao menos um cliente ou os processos.`);

  const { data, error } = await supabase.rpc("transferir_carteira", { p_de: de, p_para: para, p_clientes: clientes, p_processos: processos });
  if (error) redirect(`${voltar}&erro=${encodeURIComponent(error.message)}`);
  const r = data as { clientes: number; obrigacoes: number; tarefas: number; processos: number; etapas: number };

  let extra = "";
  if (bloquear && de !== perfil.id) {
    await supabase.from("perfis").update({ ativo: false }).eq("id", de);
    await criarClienteAdmin().auth.admin.updateUserById(de, { ban_duration: "876000h" });
    extra = " Acesso de quem saiu foi bloqueado.";
  }
  revalidatePath("/app", "layout");
  const msg = `Transferido: ${r.clientes} clientes, ${r.obrigacoes} obrigações específicas, ${r.tarefas} tarefas em aberto, ${r.processos} processos e ${r.etapas} etapas.${extra}`;
  redirect(`/app/usuarios/transferir?de=${de}&ok=${encodeURIComponent(msg)}`);
}
