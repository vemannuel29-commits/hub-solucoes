"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEquipe } from "@/lib/sessao";
import { TIPOS_CERTIFICADO } from "@/lib/tipos";


const texto = (fd: FormData, c: string) => {
  const v = String(fd.get(c) ?? "").trim();
  return v === "" ? null : v;
};
const voltar = (tipo: "ok" | "erro", msg: string) => redirect(`/app/certificados?${tipo}=${encodeURIComponent(msg)}`);

export async function salvarCertificado(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = texto(formData, "id");
  const dados = {
    cliente_id: texto(formData, "cliente_id"),
    tipo: texto(formData, "tipo") ?? "e-CNPJ A1",
    titular: texto(formData, "titular"),
    emissora: texto(formData, "emissora"),
    validade: texto(formData, "validade"),
    local: texto(formData, "local"),
    observacoes: texto(formData, "observacoes"),
  };
  if (!dados.cliente_id || !dados.validade) voltar("erro", "Informe o cliente e a validade.");
  if (!(TIPOS_CERTIFICADO as readonly string[]).includes(dados.tipo)) voltar("erro", "Tipo inválido.");
  const { error } = id ? await supabase.from("certificados").update(dados).eq("id", id) : await supabase.from("certificados").insert(dados);
  if (error) voltar("erro", "Não foi possível salvar o certificado.");
  revalidatePath("/app", "layout");
  voltar("ok", id ? "Certificado atualizado." : "Certificado cadastrado.");
}

export async function excluirCertificado(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = texto(formData, "id");
  if (id) await supabase.from("certificados").delete().eq("id", id);
  revalidatePath("/app", "layout");
  voltar("ok", "Certificado excluído.");
}
