"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { baixarPeloDrive } from "@/lib/drive/baixa";
import { exigirGestor } from "@/lib/sessao";
import { DEPARTAMENTOS, REGIMES, type Departamento, type Regime } from "@/lib/tipos";

export async function criarObrigacao(formData: FormData) {
  const { supabase } = await exigirGestor();
  const nome = String(formData.get("nome") ?? "").trim();
  const departamento = String(formData.get("departamento") ?? "") as Departamento;
  const regimes = formData.getAll("regimes").map(String).filter((r): r is Regime => REGIMES.includes(r as Regime));
  const dia = Number(formData.get("dia_vencimento"));
  if (!nome || !DEPARTAMENTOS.includes(departamento) || regimes.length === 0 || !(dia >= 1 && dia <= 31)) {
    redirect("/app/obrigacoes?erro=Preencha nome, departamento, ao menos um regime e o dia (1 a 31).");
  }
  await supabase.from("obrigacoes").insert({
    nome,
    departamento,
    regimes,
    dia_vencimento: dia,
    mes_seguinte: formData.get("mes_seguinte") === "on",
  });
  revalidatePath("/app/obrigacoes");
  redirect("/app/obrigacoes");
}

export async function alterarDia(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = String(formData.get("id") ?? "");
  const dia = Number(formData.get("dia_vencimento"));
  const meta = Number(formData.get("meta_dias") ?? 0);
  if (!id || !(dia >= 1 && dia <= 31) || !(meta >= 0 && meta <= 31)) return;
  const ajuste = String(formData.get("ajuste_dia_util") ?? "antecipa");
  const valido = ["antecipa", "prorroga", "nenhum"].includes(ajuste) ? ajuste : "antecipa";
  await supabase.from("obrigacoes").update({ dia_vencimento: dia, meta_dias: meta, ajuste_dia_util: valido }).eq("id", id);
  revalidatePath("/app/obrigacoes");
}

export async function alternarObrigacao(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = String(formData.get("id") ?? "");
  const ativo = formData.get("ativo") === "true";
  await supabase.from("obrigacoes").update({ ativo: !ativo }).eq("id", id);
  revalidatePath("/app/obrigacoes");
}

export async function salvarPalavrasDrive(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = String(formData.get("id") ?? "");
  const palavras = String(formData.get("palavras") ?? "")
    .split(/[,;]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!id) return;
  await supabase.from("obrigacoes").update({ palavras_drive: palavras }).eq("id", id);
  revalidatePath("/app/obrigacoes");
}

export async function verificarDriveAgora() {
  await exigirGestor();
  let msg: string;
  try {
    const r = await baixarPeloDrive();
    msg = `Drive verificado: ${r.novos} arquivo(s) novo(s), ${r.baixas} baixa(s) automática(s).`;
  } catch (e) {
    redirect(`/app/obrigacoes?erro=${encodeURIComponent((e as Error).message)}`);
  }
  revalidatePath("/app", "layout");
  redirect(`/app/obrigacoes?ok=${encodeURIComponent(msg)}`);
}
