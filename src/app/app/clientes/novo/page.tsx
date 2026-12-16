import { FormularioCliente } from "../formulario";
import { Cartao, Titulo } from "@/components/ui";
import { exigirEquipe } from "@/lib/sessao";
import type { Perfil } from "@/lib/tipos";

export default async function NovoCliente() {
  const { supabase } = await exigirEquipe();
  const { data } = await supabase.from("perfis").select("id, nome").neq("papel", "cliente").eq("ativo", true).order("nome");
  return (
    <>
      <Titulo subtitulo="Dados cadastrais e responsável no escritório">Novo cliente</Titulo>
      <Cartao>
        <FormularioCliente equipe={(data ?? []) as Pick<Perfil, "id" | "nome">[]} />
      </Cartao>
    </>
  );
}
