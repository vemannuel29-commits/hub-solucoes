"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cnpjValido, hojeIso, soDigitos } from "@/lib/formato";
import { exigirEquipe, exigirGestor } from "@/lib/sessao";
import { REGIMES, type Regime } from "@/lib/tipos";

function texto(formData: FormData, campo: string) {
  const v = String(formData.get(campo) ?? "").trim();
  return v === "" ? null : v;
}

function dadosCliente(formData: FormData) {
  return {
    razao_social: texto(formData, "razao_social"),
    nome_fantasia: texto(formData, "nome_fantasia"),
    cnpj: soDigitos(String(formData.get("cnpj") ?? "")),
    regime: texto(formData, "regime") as Regime | null,
    inscricao_estadual: texto(formData, "inscricao_estadual"),
    municipio: texto(formData, "municipio"),
    uf: (texto(formData, "uf") ?? "PI").toUpperCase().slice(0, 2),
    responsavel_id: texto(formData, "responsavel_id"),
    email: texto(formData, "email"),
    telefone: texto(formData, "telefone") ? soDigitos(String(formData.get("telefone"))) : null,
    observacoes: texto(formData, "observacoes"),
    ativo: formData.get("ativo") !== null ? formData.get("ativo") === "on" : true,
  };
}

function validar(dados: ReturnType<typeof dadosCliente>) {
  if (!dados.razao_social) return "Informe a razão social.";
  if (!cnpjValido(dados.cnpj)) return "CNPJ inválido.";
  if (!dados.regime || !REGIMES.includes(dados.regime)) return "Informe o regime tributário.";
  return null;
}

export async function criarCliente(_estado: string | null, formData: FormData) {
  const { supabase } = await exigirEquipe();
  const dados = dadosCliente(formData);
  const erro = validar(dados);
  if (erro) return erro;
  const { data, error } = await supabase.from("clientes").insert(dados).select("id").single();
  if (error) return error.code === "23505" ? "Já existe cliente com esse CNPJ." : "Não foi possível salvar o cliente.";
  revalidatePath("/app/clientes");
  // Próximo passo do cadastro: escolher as obrigações do cliente
  redirect(`/app/clientes/${data.id}?aba=obrigacoes&novo=1`);
}

export async function atualizarCliente(_estado: string | null, formData: FormData) {
  const { supabase } = await exigirEquipe();
  const id = texto(formData, "id");
  if (!id) return "Cliente não encontrado.";
  const dados = { ...dadosCliente(formData), ativo: formData.get("ativo") === "on" };
  const erro = validar(dados);
  if (erro) return erro;
  const { data: antes } = await supabase.from("clientes").select("ativo").eq("id", id).maybeSingle();
  const { error } = await supabase.from("clientes").update(dados).eq("id", id);
  if (error) return error.code === "23505" ? "Já existe cliente com esse CNPJ." : "Não foi possível salvar o cliente.";
  if (antes?.ativo && !dados.ativo) {
    // Inativou: as obrigações em aberto saem do calendário e das tarefas (histórico concluído fica)
    await supabase.from("tarefas").update({ status: "cancelada" }).eq("cliente_id", id).in("status", ["pendente", "em_andamento"]);
  } else if (antes && !antes.ativo && dados.ativo) {
    // Reativou: volta as obrigações canceladas que ainda não venceram
    await supabase.from("tarefas").update({ status: "pendente" }).eq("cliente_id", id).eq("status", "cancelada").gte("vencimento", hojeIso());
  }
  revalidatePath("/app", "layout");
  revalidatePath("/app/clientes");
  revalidatePath(`/app/clientes/${id}`);
  return "ok";
}

// Aba Obrigações do cliente: grava quais obrigações acessórias o cliente entrega e quem é o responsável
export async function salvarObrigacoesCliente(formData: FormData) {
  const { supabase } = await exigirEquipe();
  const clienteId = String(formData.get("cliente_id") ?? "");
  const ids = formData.getAll("obrigacao_ids").map(String).filter(Boolean);
  if (!clienteId || ids.length === 0) return;
  const marcadas = new Set(formData.getAll("usa").map(String));
  const linhas = ids.map((obrigacaoId) => ({
    cliente_id: clienteId,
    obrigacao_id: obrigacaoId,
    ativo: marcadas.has(obrigacaoId),
    responsavel_id: String(formData.get(`resp_${obrigacaoId}`) ?? "") || null,
  }));
  const { error } = await supabase.from("cliente_obrigacoes").upsert(linhas);
  revalidatePath(`/app/clientes/${clienteId}`);
  if (!error && formData.get("novo") === "1")
    redirect(`/app/clientes/${clienteId}?ok=${encodeURIComponent(`Cliente cadastrado com ${marcadas.size} obrigações. As tarefas serão geradas automaticamente a cada competência.`)}`);
  redirect(`/app/clientes/${clienteId}?aba=obrigacoes&${error ? "erro=Não foi possível salvar." : "ok=Obrigações do cliente salvas."}`);
}

// Exclui o cliente de vez (só sócio). O banco apaga em cascata tarefas,
// documentos, atendimentos e obrigações do cliente; aqui removemos também os PDFs do Storage.
export async function excluirCliente(formData: FormData) {
  const { supabase, perfil } = await exigirGestor();
  const id = String(formData.get("id") ?? "");
  if (perfil.papel !== "socio") redirect(`/app/clientes/${id}?aba=cadastro&erro=${encodeURIComponent("Só o sócio pode excluir clientes.")}`);
  if (formData.get("confirmo") !== "on") {
    redirect(`/app/clientes/${id}?aba=cadastro&erro=${encodeURIComponent("Marque a confirmação para excluir.")}`);
  }
  const { data: docs } = await supabase.from("documentos").select("caminho").eq("cliente_id", id);
  const { data: apagado, error } = await supabase.from("clientes").delete().eq("id", id).select("razao_social").maybeSingle();
  if (error || !apagado) {
    redirect(`/app/clientes/${id}?aba=cadastro&erro=${encodeURIComponent("Não foi possível excluir o cliente.")}`);
  }
  const caminhos = (docs ?? []).map((d) => d.caminho as string);
  for (let i = 0; i < caminhos.length; i += 100) await supabase.storage.from("documentos").remove(caminhos.slice(i, i + 100));
  revalidatePath("/app", "layout");
  redirect(`/app/clientes?ok=${encodeURIComponent(`Cliente ${apagado.razao_social} excluído.`)}`);
}
