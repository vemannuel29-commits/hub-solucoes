"use client";

import { useActionState } from "react";
import { entrar } from "./actions";
import { Aviso, Botao, Campo, Entrada } from "@/components/ui";

export function FormularioLogin() {
  const [erro, acao, enviando] = useActionState(entrar, null);
  return (
    <form action={acao} className="flex flex-col gap-5">
      {erro && <Aviso>{erro}</Aviso>}
      <Campo rotulo="E-mail">
        <Entrada name="email" type="email" required autoComplete="email" placeholder="voce@empresa.com.br" />
      </Campo>
      <Campo rotulo="Senha">
        <Entrada name="senha" type="password" required autoComplete="current-password" placeholder="••••••••" />
      </Campo>
      <Botao type="submit" disabled={enviando} className="mt-1 w-full">
        {enviando ? "Entrando..." : "Entrar"}
      </Botao>
    </form>
  );
}
