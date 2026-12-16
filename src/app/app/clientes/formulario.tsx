"use client";

import { useActionState, useRef, useState, type KeyboardEvent } from "react";
import { Loader2, Search } from "lucide-react";
import { atualizarCliente, criarCliente } from "./actions";
import { AreaTexto, Aviso, Botao, Campo, Entrada, Selecao } from "@/components/ui";
import { formatarCnpj } from "@/lib/formato";
import { REGIMES, type Cliente, type Perfil } from "@/lib/tipos";

export function FormularioCliente({ cliente, equipe }: { cliente?: Cliente; equipe: Pick<Perfil, "id" | "nome">[] }) {
  const [resultado, acao, salvando] = useActionState(cliente ? atualizarCliente : criarCliente, null);
  const form = useRef<HTMLFormElement>(null);
  const [consulta, setConsulta] = useState<{ estado: "carregando" | "ok" | "erro"; texto: string; fonte?: string; link?: string } | null>(null);

  async function consultarCnpj() {
    const f = form.current;
    if (!f) return;
    const cnpj = (f.elements.namedItem("cnpj") as HTMLInputElement).value.replace(/\D/g, "");
    if (cnpj.length !== 14) {
      setConsulta({ estado: "erro", texto: "Digite os 14 números do CNPJ para consultar." });
      return;
    }
    setConsulta({ estado: "carregando", texto: "Consultando os dados públicos do CNPJ na Receita Federal..." });
    try {
      const r = await fetch(`/api/cnpj/${cnpj}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro ?? "Não foi possível consultar agora. Tente de novo.");
      const definir = (nome: string, valor: string | null | undefined, soSeVazio = false) => {
        const el = f.elements.namedItem(nome) as HTMLInputElement | HTMLSelectElement | null;
        if (!el || !valor) return;
        if (soSeVazio && el.value) return;
        el.value = valor;
      };
      (f.elements.namedItem("cnpj") as HTMLInputElement).value = formatarCnpj(cnpj);
      definir("razao_social", d.razao_social);
      definir("nome_fantasia", titulo(d.nome_fantasia));
      definir("municipio", titulo(d.municipio));
      definir("uf", d.uf);
      definir("email", d.email?.toLowerCase(), true);
      definir("telefone", d.telefone, true);
      const regime = d.mei ? "MEI" : d.simples ? "Simples Nacional" : null;
      definir("regime", regime);
      const avisos = [
        `Situação na Receita: ${d.situacao ?? "não informada"}`,
        regime ? `regime: ${regime}` : "não optante do Simples: confira o regime",
        "a inscrição estadual não vem nessa consulta",
      ];
      setConsulta({ estado: "ok", texto: avisos.join(" · "), fonte: d.fonte, link: d.link });
    } catch (e) {
      setConsulta({ estado: "erro", texto: e instanceof Error ? e.message : "Não foi possível consultar agora. Tente de novo." });
    }
  }

  function aoTeclar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      consultarCnpj();
    }
  }

  return (
    <form ref={form} action={acao} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
      {consulta && (
        <div
          className={`sm:col-span-2 lg:col-span-3 rounded-lg border px-4 py-3 text-sm ${
            consulta.estado === "erro"
              ? "border-red-200 bg-red-50 text-red-800"
              : consulta.estado === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-marca-100 bg-marca-50 text-marca-900"
          }`}
        >
          {consulta.estado === "ok" && <strong>Dados carregados da Receita Federal. </strong>}
          {consulta.texto}
          {consulta.estado === "ok" && (
            <span className="mt-1 block text-xs opacity-80">
              Fonte: dados públicos do CNPJ (Receita Federal) consultados pela{" "}
              <a
                href={consulta.link}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {consulta.fonte}
              </a>
              . Confira antes de salvar.
            </span>
          )}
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
        <div className="flex gap-2">
          <Entrada
            name="cnpj"
            defaultValue={cliente ? formatarCnpj(cliente.cnpj) : ""}
            required
            placeholder="00.000.000/0000-00"
            onKeyDown={aoTeclar}
            className="min-w-0 flex-1"
          />
          <Botao type="button" variante="secundario" onClick={consultarCnpj} disabled={consulta?.estado === "carregando"} title="Buscar dados na Receita Federal">
            {consulta?.estado === "carregando" ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            <span className="sr-only sm:not-sr-only">Consultar</span>
          </Botao>
        </div>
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
        <a href={cliente ? `/app/certificados?cliente=${cliente.id}` : "/app/certificados"} className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600 hover:border-marca-500">
          {cliente?.certificado_validade ? cliente.certificado_validade.split("-").reverse().join("/") : "Não cadastrado"}
          <span className="ml-auto text-xs font-medium text-marca-600">Gerenciar em Certificados</span>
        </a>
      </Campo>
      <div className="sm:col-span-2">
        <Campo rotulo="Observações">
          <AreaTexto name="observacoes" rows={2} defaultValue={cliente?.observacoes ?? ""} />
        </Campo>
      </div>
      {cliente && (
        <label className="flex items-start gap-2 text-sm sm:col-span-2 lg:col-span-3">
          <input type="checkbox" name="ativo" defaultChecked={cliente.ativo} className="mt-0.5" />
          <span>
            Cliente ativo
            <span className="block text-xs text-slate-500">
              Desmarque e salve para inativar: as obrigações em aberto saem do calendário e das tarefas, e o mês seguinte não gera novas. O histórico fica guardado.
            </span>
          </span>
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

function titulo(texto?: string | null) {
  if (!texto) return texto;
  const minusculas = new Set(["de", "da", "do", "das", "dos", "e"]);
  return texto
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && minusculas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}
