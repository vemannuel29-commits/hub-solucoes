"use client";

import { useActionState, useEffect, useRef } from "react";
import { enviarDocumento } from "@/lib/acoes/documentos";
import { Aviso, Botao, Campo, Entrada, Selecao } from "@/components/ui";
import { CATEGORIAS_DOCUMENTO } from "@/lib/tipos";

export function EnvioDocumento({ clienteId, equipe }: { clienteId: string; equipe: boolean }) {
  const [resultado, acao, enviando] = useActionState(enviarDocumento, null);
  const formulario = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resultado === "ok") formulario.current?.reset();
  }, [resultado]);

  return (
    <form ref={formulario} action={acao} className="grid gap-3 sm:grid-cols-2">
      {resultado && (
        <div className="sm:col-span-2">
          <Aviso tipo={resultado === "ok" ? "ok" : "erro"}>{resultado === "ok" ? "Documento enviado." : resultado}</Aviso>
        </div>
      )}
      <input type="hidden" name="cliente_id" value={clienteId} />
      <div className="sm:col-span-2">
        <Campo rotulo="Arquivo (até 10 MB)">
          <Entrada type="file" name="arquivo" required />
        </Campo>
      </div>
      {equipe && (
        <Campo rotulo="Categoria">
          <Selecao name="categoria" defaultValue="guia">
            {CATEGORIAS_DOCUMENTO.filter(([v]) => v !== "enviado_pelo_cliente").map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </Selecao>
        </Campo>
      )}
      <Campo rotulo="Competência (opcional)">
        <Entrada type="month" name="competencia" />
      </Campo>
      {equipe && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="visivel_cliente" defaultChecked /> Cliente pode ver no portal
        </label>
      )}
      <div className="sm:col-span-2">
        <Botao type="submit" disabled={enviando}>
          {enviando ? "Enviando..." : "Enviar documento"}
        </Botao>
      </div>
    </form>
  );
}
