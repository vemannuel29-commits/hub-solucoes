"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { baixarPeloDrive } from "@/lib/drive/baixa";
import { exigirGestor } from "@/lib/sessao";
import { DEPARTAMENTOS, REGIMES, type Departamento, type Regime } from "@/lib/tipos";

// Lê e valida os campos do formulário (novo ou edição)
function lerCampos(formData: FormData) {
  const nome = String(formData.get("nome") ?? "").trim();
  const departamento = String(formData.get("departamento") ?? "") as Departamento;
  const regimes = formData.getAll("regimes").map(String).filter((r): r is Regime => REGIMES.includes(r as Regime));
  const dia = Number(formData.get("dia_vencimento"));
  const diaUtil = formData.get("tipo_prazo") === "util";
  const mesesApos = Number(formData.get("meses_apos") ?? 1);
  const meta = Number(formData.get("meta_dias") ?? 0);
  const ajusteBruto = String(formData.get("ajuste_dia_util") ?? "antecipa");
  const ajuste = ["antecipa", "prorroga", "nenhum"].includes(ajusteBruto) ? ajusteBruto : "antecipa";
  const palavras = String(formData.get("palavras") ?? "")
    .split(/[,;]/)
    .map((p) => p.trim())
    .filter(Boolean);
  const valido =
    nome && DEPARTAMENTOS.includes(departamento) && regimes.length > 0 && dia >= 1 && dia <= (diaUtil ? 23 : 31) && mesesApos >= 0 && mesesApos <= 3 && meta >= 0 && meta <= 31;
  return {
    valido,
    dados: {
      nome,
      departamento,
      regimes,
      dia_vencimento: dia,
      dia_util: diaUtil,
      meses_apos: mesesApos,
      mes_seguinte: mesesApos >= 1,
      meta_dias: meta,
      ajuste_dia_util: ajuste,
      palavras_drive: palavras,
    },
  };
}

export async function criarObrigacao(formData: FormData) {
  const { supabase } = await exigirGestor();
  const { valido, dados } = lerCampos(formData);
  if (!valido) redirect("/app/obrigacoes?erro=Preencha nome, departamento, ao menos um regime e um prazo válido.#nova");
  const { error } = await supabase.from("obrigacoes").insert(dados);
  revalidatePath("/app/obrigacoes");
  redirect(`/app/obrigacoes?${error ? "erro=Não foi possível criar (nome repetido?)." : `ok=${encodeURIComponent(`Obrigação ${dados.nome} criada.`)}`}`);
}

export async function salvarObrigacao(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = String(formData.get("id") ?? "");
  const { valido, dados } = lerCampos(formData);
  if (!id || !valido) redirect("/app/obrigacoes?erro=Confira os campos: nome, ao menos um regime e prazo válido.");
  const { error } = await supabase.from("obrigacoes").update(dados).eq("id", id);
  revalidatePath("/app/obrigacoes");
  redirect(`/app/obrigacoes?${error ? "erro=Não foi possível salvar." : `ok=${encodeURIComponent(`${dados.nome} salva. Vale para as próximas competências geradas.`)}`}`);
}

export async function alternarObrigacao(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = String(formData.get("id") ?? "");
  const ativo = formData.get("ativo") === "true";
  await supabase.from("obrigacoes").update({ ativo: !ativo }).eq("id", id);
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
