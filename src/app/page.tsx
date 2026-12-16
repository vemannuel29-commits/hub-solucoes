import { redirect } from "next/navigation";
import { exigirLogin } from "@/lib/sessao";

export default async function Inicio() {
  const { perfil } = await exigirLogin();
  redirect(perfil.papel === "cliente" ? "/portal" : "/app");
}
