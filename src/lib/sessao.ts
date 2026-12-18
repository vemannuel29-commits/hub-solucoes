import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { criarClienteSupabase } from "@/lib/supabase/server";
import type { Perfil } from "@/lib/tipos";

// Usuário logado + perfil. Repetido na mesma requisição, consulta uma vez só.
export const obterSessao = cache(async () => {
  const supabase = await criarClienteSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single<Perfil>();
  if (!perfil || !perfil.ativo) return null;
  return { supabase, perfil };
});

export async function exigirLogin() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/login");
  return sessao;
}

export async function exigirEquipe() {
  const sessao = await exigirLogin();
  if (sessao.perfil.papel === "cliente") redirect("/portal");
  return sessao;
}

export async function exigirGestor() {
  const sessao = await exigirEquipe();
  if (!ehGestor(sessao.perfil)) redirect("/app");
  return sessao;
}

export async function exigirCliente() {
  const sessao = await exigirLogin();
  if (sessao.perfil.papel !== "cliente") redirect("/app");
  return sessao;
}

// Portal: o cliente vê as próprias empresas; a equipe pode abrir em modo de pré-visualização
export async function exigirPortal() {
  const sessao = await exigirLogin();
  return { ...sessao, previa: sessao.perfil.papel !== "cliente" };
}

export function ehGestor(perfil: Perfil) {
  return perfil.papel === "socio" || perfil.papel === "gestor";
}
