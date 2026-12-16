"use client";

import { useActionState, useState } from "react";
import { criarUsuario } from "./actions";
import { Aviso, Botao, Campo, Entrada, Selecao } from "@/components/ui";
import { NOME_PAPEL, PAPEIS, type Cliente, type Papel } from "@/lib/tipos";

export function FormularioUsuario({ clientes, podeCriarGestor }: { clientes: Pick<Cliente, "id" | "razao_social" | "nome_fantasia">[]; podeCriarGestor: boolean }) {
  const [resultado, acao, salvando] = useActionState(criarUsuario, null);
  const [papel, setPapel] = useState<Papel>("colaborador");
  const papeis = PAPEIS.filter((p) => podeCriarGestor || (p !== "socio" && p !== "gestor"));
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2">
      {resultado && (
        <div className="sm:col-span-2">
          <Aviso tipo={resultado === "ok" ? "ok" : "erro"}>
            {resultado === "ok" ? "Usuário criado. Passe o e-mail e a senha provisória para a pessoa." : resultado}
          </Aviso>
        </div>
      )}
      <Campo rotulo="Nome">
        <Entrada name="nome" required />
      </Campo>
      <Campo rotulo="E-mail">
        <Entrada type="email" name="email" required />
      </Campo>
      <Campo rotulo="Perfil">
        <Selecao name="papel" value={papel} onChange={(e) => setPapel(e.target.value as Papel)}>
          {papeis.map((p) => (
            <option key={p} value={p}>
              {NOME_PAPEL[p]}
            </option>
          ))}
        </Selecao>
      </Campo>
      <Campo rotulo="Senha provisória (mín. 8)">
        <Entrada type="text" name="senha" minLength={8} autoComplete="off" placeholder="Em branco = definir depois" />
      </Campo>
      {papel === "cliente" && (
        <div className="sm:col-span-2">
          <Campo rotulo="Empresa">
            <Selecao name="cliente_id" required defaultValue="">
              <option value="" disabled>
                Escolha a empresa
              </option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome_fantasia || c.razao_social}
                </option>
              ))}
            </Selecao>
          </Campo>
        </div>
      )}
      <div className="sm:col-span-2">
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Criando..." : "Criar usuário"}
        </Botao>
      </div>
    </form>
  );
}
