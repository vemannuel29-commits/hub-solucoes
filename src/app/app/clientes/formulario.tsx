"use client";

import { useActionState } from "react";
import { atualizarCliente, criarCliente } from "./actions";
import { AreaTexto, Aviso, Botao, Campo, Entrada, Selecao } from "@/components/ui";
import { formatarCnpj } from "@/lib/formato";
import { REGIMES, type Cliente, type Perfil } from "@/lib/tipos";

export function FormularioCliente({ cliente, equipe }: { cliente?: Cliente; equipe: Pick<Perfil, "id" | "nome">[] }) {
  const [resultado, acao, salvando] = useActionState(cliente ? atualizarCliente : criarCliente, null);
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {resultado && resultado !== "ok" && (
        <div className="sm:col-span-2 lg:col-span-3">
          <Aviso>{resultado}</Aviso>
        </div>
      )}
      {resultado === "ok" && (
        <div className="sm:col-span-2 lg:col-span-3">
          <Aviso tipo="ok">Dados salvos.</Aviso>
        </div>
      )}
      {cliente && <input type="hidden" name="id" value={cliente.id} />}
      <Campo rotulo="Razão social">
        <Entrada name="razao_social" defaultValue={cliente?.razao_social} required />
      </Campo>
      <Campo rotulo="Nome fantasia">
        <Entrada name="nome_fantasia" defaultValue={cliente?.nome_fantasia ?? ""} />
      </Campo>
      <Campo rotulo="CNPJ">
        <Entrada name="cnpj" defaultValue={cliente ? formatarCnpj(cliente.cnpj) : ""} required placeholder="00.000.000/0000-00" />
      </Campo>
      <Campo rotulo="Regime tributário">
        <Selecao name="regime" defaultValue={cliente?.regime ?? "Simples Nacional"}>
          {REGIMES.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </Selecao>
      </Campo>
      <Campo rotulo="Inscrição estadual">
        <Entrada name="inscricao_estadual" defaultValue={cliente?.inscricao_estadual ?? ""} />
      </Campo>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <Campo rotulo="Município">
          <Entrada name="municipio" defaultValue={cliente?.municipio ?? ""} />
        </Campo>
        <Campo rotulo="UF">
          <Entrada name="uf" defaultValue={cliente?.uf ?? "PI"} maxLength={2} />
        </Campo>
      </div>
      <Campo rotulo="Responsável no escritório">
        <Selecao name="responsavel_id" defaultValue={cliente?.responsavel_id ?? ""}>
          <option value="">Sem responsável</option>
          {equipe.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </Selecao>
      </Campo>
      <Campo rotulo="E-mail">
        <Entrada type="email" name="email" defaultValue={cliente?.email ?? ""} />
      </Campo>
      <Campo rotulo="Telefone / WhatsApp">
        <Entrada name="telefone" defaultValue={cliente?.telefone ?? ""} placeholder="86 99999-9999" />
      </Campo>
      <Campo rotulo="Validade do certificado digital">
        <Entrada type="date" name="certificado_validade" defaultValue={cliente?.certificado_validade ?? ""} />
      </Campo>
      <div className="sm:col-span-2">
        <Campo rotulo="Observações">
          <AreaTexto name="observacoes" rows={2} defaultValue={cliente?.observacoes ?? ""} />
        </Campo>
      </div>
      {cliente && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="ativo" defaultChecked={cliente.ativo} /> Cliente ativo
        </label>
      )}
      <div className="sm:col-span-2 lg:col-span-3">
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : cliente ? "Salvar alterações" : "Cadastrar cliente"}
        </Botao>
      </div>
    </form>
  );
}
