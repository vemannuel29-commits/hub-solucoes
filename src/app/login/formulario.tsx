"use client";

import { useActionState } from "react";
import { entrar } from "./actions";
import { Aviso, Botao, Campo, Entrada } from "@/components/ui";

export function FormularioLogin() {
  const [erro, acao, enviando] = useActionState(entrar, null);
  return (
    <form action={acao} className="flex flex-col gap-4">
      {erro && <Aviso>{erro}</Aviso>}
      <Campo rotulo="E-mail">
        <Entrada name="email" type="email" required autoComplete="email" />
      </Campo>
      <Campo rotulo="Senha">
        <Entrada name="senha" type="password" required autoComplete="current-password" />
      </Campo>
      <Botao type="submit" disabled={enviando}>
        {enviando ? "Entrando..." : "Entrar"}
      </Botao>
    </form>
  );
}
