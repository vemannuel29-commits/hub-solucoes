"use client";

import { useActionState, useEffect, useRef } from "react";
import { abrirSolicitacao } from "@/lib/acoes/solicitacoes";
import { AreaTexto, Aviso, Botao, Campo, Entrada } from "@/components/ui";

export function NovaSolicitacao({ clienteId }: { clienteId: string }) {
  const [resultado, acao, enviando] = useActionState(abrirSolicitacao, null);
  const formulario = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resultado === "ok") formulario.current?.reset();
  }, [resultado]);
  return (
    <form ref={formulario} action={acao} className="flex flex-col gap-3">
      {resultado && <Aviso tipo={resultado === "ok" ? "ok" : "erro"}>{resultado === "ok" ? "Solicitação enviada ao escritório." : resultado}</Aviso>}
      <input type="hidden" name="cliente_id" value={clienteId} />
      <Campo rotulo="Assunto">
        <Entrada name="assunto" required placeholder="Ex.: segunda via da guia do DAS" />
      </Campo>
      <Campo rotulo="Mensagem">
        <AreaTexto name="mensagem" rows={3} required />
      </Campo>
      <div>
        <Botao type="submit" disabled={enviando}>
          {enviando ? "Enviando..." : "Enviar"}
        </Botao>
      </div>
    </form>
  );
}
