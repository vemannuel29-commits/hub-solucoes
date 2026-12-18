"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigirCliente, exigirLogin } from "@/lib/sessao";
import { CATEGORIAS_DOCUMENTO } from "@/lib/tipos";

const TAMANHO_MAXIMO = 10 * 1024 * 1024;

// Envia um arquivo para a pasta do cliente. Serve para equipe e para o portal.
export async function enviarDocumento(_estado: string | null, formData: FormData) {
  const { supabase, perfil } = await exigirLogin();
  const clienteId = String(formData.get("cliente_id") ?? "");
  const arquivo = formData.get("arquivo");
  if (!clienteId || !(arquivo instanceof File) || arquivo.size === 0) return "Escolha um arquivo.";
  if (arquivo.size > TAMANHO_MAXIMO) return "Arquivo maior que 10 MB.";

  const ehCliente = perfil.papel === "cliente";
  const categoria = ehCliente ? "enviado_pelo_cliente" : String(formData.get("categoria") ?? "outros");
  if (!CATEGORIAS_DOCUMENTO.some(([v]) => v === categoria)) return "Categoria inválida.";
  const competenciaMes = String(formData.get("competencia") ?? "");
  const competencia = /^\d{4}-\d{2}$/.test(competenciaMes) ? `${competenciaMes}-01` : null;
  const visivel = ehCliente ? true : formData.get("visivel_cliente") === "on";

  const nomeSeguro = arquivo.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").slice(-120);
  const caminho = `${clienteId}/${randomUUID()}-${nomeSeguro}`;

  const { error: erroUpload } = await supabase.storage
    .from("documentos")
    .upload(caminho, arquivo, { contentType: arquivo.type || "application/octet-stream" });
  if (erroUpload) return "Não foi possível enviar o arquivo.";

  const { error } = await supabase.from("documentos").insert({
    cliente_id: clienteId,
    nome: arquivo.name,
    caminho,
    categoria,
    competencia,
    visivel_cliente: visivel,
  });
  if (error) {
    await supabase.storage.from("documentos").remove([caminho]);
    return "Não foi possível registrar o documento.";
  }
  revalidatePath(ehCliente ? "/portal" : `/app/clientes/${clienteId}`);
  return "ok";
}

export async function alternarVisibilidade(formData: FormData) {
  const { supabase, perfil } = await exigirLogin();
  if (perfil.papel === "cliente") return;
  const id = String(formData.get("id") ?? "");
  const visivel = formData.get("visivel") === "true";
  const { data } = await supabase.from("documentos").update({ visivel_cliente: !visivel }).eq("id", id).select("cliente_id").single();
  if (data) revalidatePath(`/app/clientes/${data.cliente_id}`);
}

export async function excluirDocumento(formData: FormData) {
  const { supabase, perfil } = await exigirLogin();
  if (perfil.papel === "cliente") return;
  const id = String(formData.get("id") ?? "");
  const { data } = await supabase.from("documentos").delete().eq("id", id).select("cliente_id, caminho").single();
  if (data) {
    await supabase.storage.from("documentos").remove([data.caminho]);
    revalidatePath(`/app/clientes/${data.cliente_id}`);
  }
}

// Portal: o cliente anexa um ou mais arquivos. Ficam guardados no Hub e voltam os ids
// para o portal montar a mensagem do WhatsApp com os links.
export async function enviarArquivosPortal(formData: FormData): Promise<{ ids: string[]; erro?: string }> {
  const { supabase } = await exigirCliente();
  const clienteId = String(formData.get("cliente_id") ?? "");
  const arquivos = formData.getAll("arquivo").filter((a): a is File => a instanceof File && a.size > 0);
  if (!clienteId || arquivos.length === 0) return { ids: [], erro: "Escolha um arquivo." };
  if (arquivos.some((a) => a.size > TAMANHO_MAXIMO)) return { ids: [], erro: "Cada arquivo pode ter até 10 MB." };
  const ids: string[] = [];
  for (const arquivo of arquivos) {
    const nomeSeguro = arquivo.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_").slice(-120);
    const caminho = `${clienteId}/${randomUUID()}-${nomeSeguro}`;
    const { error: erroUpload } = await supabase.storage
      .from("documentos")
      .upload(caminho, arquivo, { contentType: arquivo.type || "application/octet-stream" });
    if (erroUpload) return { ids, erro: `Não foi possível enviar ${arquivo.name}.` };
    const { data, error } = await supabase
      .from("documentos")
      .insert({ cliente_id: clienteId, nome: arquivo.name, caminho, categoria: "enviado_pelo_cliente", visivel_cliente: true })
      .select("id")
      .single();
    if (error || !data) {
      await supabase.storage.from("documentos").remove([caminho]);
      return { ids, erro: `Não foi possível registrar ${arquivo.name}.` };
    }
    ids.push(data.id);
  }
  revalidatePath("/portal");
  return { ids };
}
