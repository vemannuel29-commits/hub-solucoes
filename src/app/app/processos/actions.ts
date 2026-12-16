"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { somarDias } from "@/lib/formato";
import { exigirEquipe, exigirGestor } from "@/lib/sessao";

const texto = (fd: FormData, c: string) => {
  const v = String(fd.get(c) ?? "").trim();
  return v === "" ? null : v;
};

// Abre um processo a partir de um modelo e cria o checklist com os prazos
export async function abrirProcesso(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const modeloId = texto(formData, "modelo_id");
  const clienteId = texto(formData, "cliente_id");
  const interessado = texto(formData, "interessado");
  const inicio = texto(formData, "inicio") ?? new Date().toISOString().slice(0, 10);
  const responsavel = texto(formData, "responsavel_id");
  if (!modeloId) redirect("/app/processos?erro=Escolha o modelo do processo.");
  if (!clienteId && !interessado) redirect("/app/processos?erro=Escolha o cliente ou informe o nome do interessado.");

  const [{ data: modelo }, { data: etapas }, { data: cliente }] = await Promise.all([
    supabase.from("processo_modelos").select("nome").eq("id", modeloId).single(),
    supabase.from("processo_modelo_etapas").select("ordem, titulo, prazo_dias").eq("modelo_id", modeloId).order("ordem"),
    clienteId ? supabase.from("clientes").select("razao_social").eq("id", clienteId).single() : Promise.resolve({ data: null }),
  ]);
  if (!modelo) redirect("/app/processos?erro=Modelo não encontrado.");
  const quem = cliente?.razao_social ?? interessado;
  const { data: processo, error } = await supabase
    .from("processos")
    .insert({
      modelo_id: modeloId,
      titulo: `${modelo!.nome} - ${quem}`,
      cliente_id: clienteId,
      interessado: clienteId ? null : interessado,
      responsavel_id: responsavel,
      inicio,
      observacoes: texto(formData, "observacoes"),
    })
    .select("id")
    .single();
  if (error || !processo) redirect("/app/processos?erro=Não foi possível abrir o processo.");
  if (etapas?.length) {
    await supabase.from("processo_etapas").insert(
      etapas.map((e) => ({
        processo_id: processo!.id,
        ordem: e.ordem,
        titulo: e.titulo,
        prazo: somarDias(inicio, e.prazo_dias),
        responsavel_id: responsavel,
      })),
    );
  }
  revalidatePath("/app", "layout");
  redirect(`/app/processos/${processo!.id}`);
}

export async function marcarEtapa(formData: FormData) {
  const { supabase, perfil } = await exigirEquipe();
  const id = texto(formData, "id");
  const processoId = texto(formData, "processo_id");
  const feita = formData.get("feita") === "1";
  if (!id || !processoId) return;
  await supabase
    .from("processo_etapas")
    .update({ feita, feita_em: feita ? new Date().toISOString() : null, feita_por: feita ? perfil.id : null })
    .eq("id", id);
  revalidatePath(`/app/processos/${processoId}`);
  revalidatePath("/app/processos");
}

export async function salvarEtapa(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = texto(formData, "id");
  const processoId = texto(formData, "processo_id");
  if (!id || !processoId) return;
  await supabase
    .from("processo_etapas")
    .update({ prazo: texto(formData, "prazo"), responsavel_id: texto(formData, "responsavel_id"), observacao: texto(formData, "observacao") })
    .eq("id", id);
  revalidatePath(`/app/processos/${processoId}`);
}

export async function adicionarEtapa(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const processoId = texto(formData, "processo_id");
  const titulo = texto(formData, "titulo");
  if (!processoId || !titulo) return;
  const { data: ultima } = await supabase.from("processo_etapas").select("ordem").eq("processo_id", processoId).order("ordem", { ascending: false }).limit(1).maybeSingle();
  await supabase.from("processo_etapas").insert({ processo_id: processoId, ordem: (ultima?.ordem ?? 0) + 1, titulo, prazo: texto(formData, "prazo") });
  revalidatePath(`/app/processos/${processoId}`);
}

export async function alterarStatusProcesso(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = texto(formData, "id");
  const status = texto(formData, "status");
  if (!id || !status || !["andamento", "concluido", "cancelado"].includes(status)) return;
  await supabase
    .from("processos")
    .update({ status, concluido_em: status === "concluido" ? new Date().toISOString() : null })
    .eq("id", id);
  revalidatePath("/app", "layout");
}

export async function excluirProcesso(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = texto(formData, "id");
  if (id) await supabase.from("processos").delete().eq("id", id);
  revalidatePath("/app", "layout");
  redirect("/app/processos?ok=Processo excluído.");
}

// Modelos: cada linha do texto vira uma etapa. Formato: "Título | dias"
export async function salvarModelo(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = texto(formData, "id");
  const nome = texto(formData, "nome");
  const linhas = String(formData.get("etapas") ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!nome || linhas.length === 0) redirect("/app/processos/modelos?erro=Informe o nome e pelo menos uma etapa.");
  const dados = { nome, descricao: texto(formData, "descricao") };
  const { data: modelo, error } = id
    ? await supabase.from("processo_modelos").update(dados).eq("id", id).select("id").single()
    : await supabase.from("processo_modelos").insert(dados).select("id").single();
  if (error || !modelo) redirect(`/app/processos/modelos?erro=${encodeURIComponent(error?.code === "23505" ? "Já existe um modelo com esse nome." : "Não foi possível salvar o modelo.")}`);
  await supabase.from("processo_modelo_etapas").delete().eq("modelo_id", modelo!.id);
  await supabase.from("processo_modelo_etapas").insert(
    linhas.map((l, i) => {
      const [titulo, dias] = l.split("|").map((x) => x.trim());
      return { modelo_id: modelo!.id, ordem: i + 1, titulo, prazo_dias: Math.max(0, parseInt(dias ?? "0", 10) || 0) };
    }),
  );
  revalidatePath("/app/processos", "layout");
  redirect("/app/processos/modelos?ok=Modelo salvo. Processos já abertos não mudam.");
}

export async function excluirModelo(formData: FormData) {
  const { supabase } = await exigirGestor();
  const id = texto(formData, "id");
  if (id) await supabase.from("processo_modelos").delete().eq("id", id);
  revalidatePath("/app/processos", "layout");
  redirect("/app/processos/modelos?ok=Modelo excluído.");
}
