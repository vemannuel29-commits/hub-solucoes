"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigirEquipe } from "@/lib/sessao";
import { identificarRecibo, validarRecibo, type Identificacao } from "@/lib/validar-recibo";

const TAMANHO_MAXIMO = 10 * 1024 * 1024;

// Anexa um arquivo de obrigação acessória e, se pedido, conclui a tarefa do mês.
// Chamado uma vez por arquivo pelo envio em lote da tela (cada chamada fica abaixo do limite de 10 MB).
export async function enviarArquivo(formData: FormData): Promise<{ ok: boolean; msg: string }> {
  const { supabase } = await exigirEquipe();
  const clienteId = String(formData.get("cliente_id") ?? "");
  const obrigacaoId = String(formData.get("obrigacao_id") ?? "");
  const mes = String(formData.get("competencia") ?? "");
  const arquivo = formData.get("arquivo");
  if (!clienteId || !obrigacaoId || !/^\d{4}-\d{2}$/.test(mes)) return { ok: false, msg: "Preencha cliente, obrigação e competência." };
  if (!(arquivo instanceof File) || arquivo.size === 0) return { ok: false, msg: "Arquivo vazio." };
  if (arquivo.size > TAMANHO_MAXIMO) return { ok: false, msg: "Arquivo maior que 10 MB." };
  if (arquivo.type !== "application/pdf" && !arquivo.name.toLowerCase().endsWith(".pdf")) return { ok: false, msg: "Envie em PDF." };

  const competencia = `${mes}-01`;
  const [{ data: cliente }, { data: obrigacao }] = await Promise.all([
    supabase.from("clientes").select("cnpj").eq("id", clienteId).maybeSingle(),
    supabase.from("obrigacoes").select("nome").eq("id", obrigacaoId).maybeSingle(),
  ]);
  if (!cliente || !obrigacao) return { ok: false, msg: "Cliente ou obrigação não encontrados." };

  // Conferência do recibo: tipo do documento, CNPJ, competência e sinais de edição
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const validacao = await validarRecibo(bytes, { obrigacao: obrigacao.nome, cnpj: cliente.cnpj, competencia: mes });
  if (validacao.resultado === "reprovado") return { ok: false, msg: `Recusado: ${validacao.motivos.join(" ")}` };
  const { data: repetido } = await supabase
    .from("documentos")
    .select("nome, clientes(razao_social)")
    .eq("hash_sha256", validacao.hash)
    .limit(1)
    .maybeSingle();
  if (repetido) {
    const dono = (repetido.clientes as unknown as { razao_social: string } | null)?.razao_social ?? "outro cliente";
    return { ok: false, msg: `Recusado: este mesmo arquivo já foi anexado antes (${dono}).` };
  }

  const nomeSeguro = arquivo.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_").slice(-120);
  const caminho = `${clienteId}/recibos/${randomUUID()}-${nomeSeguro}`;
  const { error: erroUpload } = await supabase.storage.from("documentos").upload(caminho, bytes, { contentType: "application/pdf" });
  if (erroUpload) return { ok: false, msg: "Não foi possível enviar o arquivo." };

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
      nome: arquivo.name,
      caminho,
      categoria: "recibo",
      competencia,
      obrigacao_id: obrigacaoId,
      tarefa_id: tarefa?.id ?? null,
      visivel_cliente: formData.get("visivel_cliente") === "on",
      hash_sha256: validacao.hash,
      validacao,
    })
    .select("id")
    .single();
  if (error || !doc) {
    await supabase.storage.from("documentos").remove([caminho]);
    return { ok: false, msg: "Não foi possível registrar o arquivo." };
  }

  let msg = "Anexado.";
  if (validacao.resultado === "suspeito") {
    msg = `Anexado, mas SEM baixa (PDF suspeito): ${validacao.motivos.join(" ")} O gestor pode conferir e concluir.`;
  } else if (tarefa && formData.get("concluir") === "on") {
    await supabase
      .from("tarefas")
      .update({
        arquivo_url: `/arquivo/${doc.id}`,
        arquivo_nome: arquivo.name,
        ...(tarefa.status === "concluida" ? {} : { status: "concluida" }),
      })
      .eq("id", tarefa.id);
    msg = tarefa.status === "concluida" ? "Anexado (tarefa já estava concluída)." : "Anexado e tarefa concluída.";
  } else if (!tarefa) {
    msg = "Anexado. Não havia tarefa dessa obrigação na competência.";
  }
  revalidatePath("/app", "layout");
  return { ok: true, msg };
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

// Lê o PDF assim que ele é colocado na tela e sugere cliente, obrigação e competência
export async function analisarArquivo(formData: FormData): Promise<Identificacao | null> {
  const { supabase } = await exigirEquipe();
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0 || arquivo.size > TAMANHO_MAXIMO) return null;
  const [{ data: clientes }, { data: obrigacoes }] = await Promise.all([
    supabase.from("clientes").select("id, cnpj").eq("ativo", true),
    supabase.from("obrigacoes").select("id, nome").eq("ativo", true),
  ]);
  return identificarRecibo(new Uint8Array(await arquivo.arrayBuffer()), clientes ?? [], obrigacoes ?? []);
}
