"use server";

import { revalidatePath } from "next/cache";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { exigirGestor } from "@/lib/sessao";
import { PAPEIS, type Papel } from "@/lib/tipos";

export async function criarUsuario(_estado: string | null, formData: FormData) {
  const { supabase, perfil } = await exigirGestor();
  const nome = String(formData.get("nome") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  const papel = String(formData.get("papel") ?? "") as Papel;
  const clienteId = String(formData.get("cliente_id") ?? "");

  if (!nome || !email) return "Informe nome e e-mail.";
  // Senha em branco: cria o cadastro sem acesso; a senha é definida depois em "Definir senha"
  if (senha && senha.length < 8) return "A senha provisória precisa ter pelo menos 8 caracteres.";
  if (!PAPEIS.includes(papel)) return "Perfil inválido.";
  if ((papel === "socio" || papel === "gestor") && perfil.papel !== "socio") return "Só o sócio cria sócios e gestores.";
  if (papel === "cliente" && !clienteId) return "Escolha a empresa do usuário cliente.";

  const admin = criarClienteAdmin();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    ...(senha ? { password: senha } : {}),
    email_confirm: true,
    user_metadata: { nome },
    app_metadata: { papel },
  });
  if (error || !data.user) {
    return error?.message.includes("already") ? "Já existe usuário com esse e-mail." : "Não foi possível criar o usuário.";
  }

  // Garante o perfil certo (o gatilho do banco pode criar como "cliente" antes de receber o papel)
  await admin.from("perfis").update({ papel, nome }).eq("id", data.user.id);

  if (papel === "cliente") {
    const { error: erroVinculo } = await supabase.from("cliente_usuarios").insert({ cliente_id: clienteId, usuario_id: data.user.id });
    if (erroVinculo) return "Usuário criado, mas não foi possível ligar à empresa. Tente vincular de novo.";
  }
  revalidatePath("/app/usuarios");
  return "ok";
}

export async function vincularEmpresa(formData: FormData) {
  const { supabase } = await exigirGestor();
  const usuarioId = String(formData.get("usuario_id") ?? "");
  const clienteId = String(formData.get("cliente_id") ?? "");
  if (!usuarioId || !clienteId) return;
  await supabase.from("cliente_usuarios").upsert({ cliente_id: clienteId, usuario_id: usuarioId });
  revalidatePath("/app/usuarios");
}

export async function alternarAtivo(formData: FormData) {
  const { supabase, perfil } = await exigirGestor();
  const id = String(formData.get("id") ?? "");
  if (!id || id === perfil.id) return;
  const ativo = formData.get("ativo") === "true";
  await supabase.from("perfis").update({ ativo: !ativo }).eq("id", id);
  // Bloqueia também o login
  await criarClienteAdmin().auth.admin.updateUserById(id, { ban_duration: ativo ? "876000h" : "none" });
  revalidatePath("/app/usuarios");
}

export async function definirSenha(formData: FormData) {
  await exigirGestor();
  const id = String(formData.get("id") ?? "");
  const senha = String(formData.get("senha") ?? "");
  if (!id || senha.length < 8) return;
  await criarClienteAdmin().auth.admin.updateUserById(id, { password: senha });
  revalidatePath("/app/usuarios");
}

export async function alterarEmail(formData: FormData) {
  const { perfil } = await exigirGestor();
  const id = String(formData.get("id") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!id || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  const admin = criarClienteAdmin();
  const { data: alvo } = await admin.from("perfis").select("papel").eq("id", id).single();
  // E-mail de sócio/gestor só o sócio altera
  if (!alvo || ((alvo.papel === "socio" || alvo.papel === "gestor") && perfil.papel !== "socio")) return;
  const { error } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
  if (error) return;
  await admin.from("perfis").update({ email }).eq("id", id);
  revalidatePath("/app/usuarios");
}

// WhatsApp do escritório: usado pelo portal do cliente para enviar arquivos e mensagens
export async function salvarWhatsappEscritorio(formData: FormData) {
  const { supabase } = await exigirGestor();
  const numero = String(formData.get("whatsapp") ?? "").replace(/\D/g, "");
  await supabase.from("escritorio").update({ whatsapp: numero || null }).eq("id", true);
  revalidatePath("/app/usuarios");
  revalidatePath("/portal");
}
