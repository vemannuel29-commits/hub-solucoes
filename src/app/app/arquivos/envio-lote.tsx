"use client";

import { useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Loader2, UploadCloud, X, XCircle } from "lucide-react";
import { analisarArquivo, enviarArquivo } from "./actions";
import { Botao, Campo, Entrada, Selecao } from "@/components/ui";

type Empresa = { id: string; nome: string; cnpj: string };
type Obrig = { id: string; nome: string; palavras: string[] };
type Linha = {
  chave: string;
  arquivo: File;
  cliente: string;
  obrigacao: string;
  mes: string;
  estado: "lendo" | "pronto" | "enviando" | "ok" | "erro";
  msg?: string;
  lido?: string; // o que foi reconhecido no conteúdo do PDF
};

const LIMITE = 10 * 1024 * 1024;

// Atalhos comuns nos nomes dos recibos -> trecho do nome da obrigação cadastrada
const APELIDOS: [RegExp, string][] = [
  [/sped fiscal|efd icms|efd ipi|sped icms/, "sped fiscal"],
  [/efd contrib|sped contrib|efd pis|pis cofins/, "efd contribu"],
  [/dctf ?web/, "dctfweb"],
  [/reinf/, "reinf"],
  [/pgmei|das mei/, "das-mei"],
  [/pgdasd|das simples/, "das - simples"],
  [/fgts/, "fgts"],
  [/esocial/, "esocial"],
  [/defis/, "defis"],
  [/dirf/, "dirf"],
];

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function adivinhar(nome: string, empresas: Empresa[], obrigs: Obrig[]) {
  const n = normal(nome).replace(/\.pdf$/, "");
  const texto = n.replace(/[^a-z0-9-]+/g, " ");
  const digitos = n.replace(/[^0-9]/g, " ");

  // Cliente: CNPJ completo no nome ou a raiz de 8 dígitos (padrão do PGDAS-D)
  let cliente = "";
  const blocos = digitos.split(" ").filter(Boolean);
  for (const b of blocos) {
    const e =
      empresas.find((x) => x.cnpj && b.includes(x.cnpj)) ??
      empresas.find((x) => x.cnpj && b.length >= 8 && b.startsWith(x.cnpj.slice(0, 8)) && x.cnpj.slice(8, 12) === "0001");
    if (e) {
      cliente = e.id;
      break;
    }
  }

  // Obrigação: palavras cadastradas, apelidos ou o próprio nome da obrigação
  let obrigacao = "";
  const achar = (trecho: string) => obrigs.find((o) => normal(o.nome).includes(trecho));
  for (const o of obrigs) if (o.palavras.some((p) => p && n.includes(normal(p)))) obrigacao ||= o.id;
  if (!obrigacao) for (const [re, trecho] of APELIDOS) if (re.test(texto)) obrigacao ||= achar(trecho)?.id ?? "";
  if (!obrigacao) obrigacao = obrigs.find((o) => texto.includes(normal(o.nome).replace(/[^a-z0-9-]+/g, " ").trim()))?.id ?? "";

  // Competência: MM-AAAA, MM_AAAA, AAAA-MM ou AAAAMM
  let mes = "";
  const m1 = n.match(/(?:^|[^0-9])(0[1-9]|1[0-2])[-_. ]?(20\d{2})(?![0-9])/);
  const m2 = n.match(/(20\d{2})[-_. ]?(0[1-9]|1[0-2])(?:[^0-9]|$|0)/);
  if (m1) mes = `${m1[2]}-${m1[1]}`;
  else if (m2) mes = `${m2[1]}-${m2[2]}`;
  return { cliente, obrigacao, mes };
}

export function EnvioEmLote({
  empresas,
  obrigs,
  padrao,
}: {
  empresas: Empresa[];
  obrigs: Obrig[];
  padrao: { cliente: string; obrigacao: string; mes: string };
}) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const contador = useRef(0);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [concluir, setConcluir] = useState(true);
  const [visivel, setVisivel] = useState(true);
  const [geral, setGeral] = useState(padrao);

  function adicionar(lista: FileList | File[]) {
    const novos: Linha[] = [];
    for (const arquivo of Array.from(lista)) {
      const pdf = arquivo.type === "application/pdf" || arquivo.name.toLowerCase().endsWith(".pdf");
      const palpite = adivinhar(arquivo.name, empresas, obrigs);
      novos.push({
        chave: `${arquivo.name}-${arquivo.size}-${++contador.current}`,
        arquivo,
        cliente: palpite.cliente || geral.cliente,
        obrigacao: palpite.obrigacao || geral.obrigacao,
        mes: palpite.mes || geral.mes,
        estado: !pdf || arquivo.size > LIMITE ? "erro" : "lendo",
        msg: !pdf ? "Não é PDF." : arquivo.size > LIMITE ? "Maior que 10 MB." : undefined,
      });
    }
    setLinhas((l) => [...l.filter((x) => x.estado !== "ok"), ...novos]);
    for (const n of novos) if (n.estado === "lendo") lerConteudo(n);
  }

  // Lê o conteúdo do PDF no servidor: CNPJ, tipo de obrigação e competência
  async function lerConteudo(linha: Linha) {
    const fd = new FormData();
    fd.set("arquivo", linha.arquivo);
    let r: Awaited<ReturnType<typeof analisarArquivo>> = null;
    try {
      r = await analisarArquivo(fd);
    } catch {}
    const partes: string[] = [];
    if (r?.semTexto) partes.push("PDF sem texto (escaneado?)");
    if (r?.cnpjConfere) partes.push("CNPJ ✓");
    else if (r && !r.semTexto) partes.push("CNPJ não reconhecido");
    if (r?.tipo) partes.push(r.tipo);
    if (r?.competencia) partes.push(`competência ${r.competencia.split("-").reverse().join("/")}`);
    setLinhas((l) =>
      l.map((x) =>
        x.chave === linha.chave
          ? {
              ...x,
              estado: "pronto",
              cliente: r?.clienteId ?? x.cliente,
              obrigacao: r?.obrigacaoId ?? x.obrigacao,
              mes: r?.competencia ?? x.mes,
              lido: partes.length ? `Lido no PDF: ${partes.join(" · ")}` : "Não consegui ler o PDF; confira os campos.",
            }
          : x,
      ),
    );
  }

  function alterar(chave: string, campo: "cliente" | "obrigacao" | "mes", valor: string) {
    setLinhas((l) => l.map((x) => (x.chave === chave ? { ...x, [campo]: valor } : x)));
  }

  // Aplica os valores gerais às linhas que ainda estão sem aquele campo
  function aplicarGeral(campo: "cliente" | "obrigacao" | "mes", valor: string) {
    setGeral((g) => ({ ...g, [campo]: valor }));
    setLinhas((l) => l.map((x) => (x.estado === "pronto" && !x[campo] ? { ...x, [campo]: valor } : x)));
  }

  async function enviarTudo() {
    setEnviando(true);
    for (const linha of linhas) {
      if (linha.estado !== "pronto") continue;
      if (!linha.cliente || !linha.obrigacao || !linha.mes) {
        setLinhas((l) => l.map((x) => (x.chave === linha.chave ? { ...x, msg: "Falta cliente, obrigação ou competência." } : x)));
        continue;
      }
      setLinhas((l) => l.map((x) => (x.chave === linha.chave ? { ...x, estado: "enviando", msg: undefined } : x)));
      const fd = new FormData();
      fd.set("cliente_id", linha.cliente);
      fd.set("obrigacao_id", linha.obrigacao);
      fd.set("competencia", linha.mes);
      fd.set("arquivo", linha.arquivo);
      if (concluir) fd.set("concluir", "on");
      if (visivel) fd.set("visivel_cliente", "on");
      let r: { ok: boolean; msg: string };
      try {
        r = await enviarArquivo(fd);
      } catch {
        r = { ok: false, msg: "Falha no envio. Tente de novo." };
      }
      setLinhas((l) => l.map((x) => (x.chave === linha.chave ? { ...x, estado: r.ok ? "ok" : "pronto", msg: r.msg } : x)));
    }
    setEnviando(false);
    router.refresh();
  }

  function soltar(e: DragEvent) {
    e.preventDefault();
    setArrastando(false);
    if (e.dataTransfer.files.length) adicionar(e.dataTransfer.files);
  }

  const prontos = linhas.filter((l) => l.estado === "pronto").length;
  const lendo = linhas.some((l) => l.estado === "lendo");
  const enviados = linhas.filter((l) => l.estado === "ok").length;

  const sel = "h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-marca-500 focus:outline-none focus:ring-4 focus:ring-marca-100";

  return (
    <div className="flex flex-col gap-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={soltar}
        onClick={() => entrada.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition ${
          arrastando ? "border-marca-500 bg-marca-50" : "border-slate-300 bg-slate-50/70 hover:border-marca-500 hover:bg-marca-50/40"
        }`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-marca-100 text-marca-600">
          <UploadCloud className="h-7 w-7" />
        </span>
        <div>
          <p className="text-base font-semibold text-slate-800">Arraste e solte os recibos em PDF aqui</p>
          <p className="mt-1 text-sm text-slate-500">ou</p>
        </div>
        <span className="inline-flex h-10 items-center rounded-lg bg-marca-600 px-5 text-sm font-semibold text-white shadow-sm">Selecionar arquivos</span>
        <p className="max-w-xl text-xs text-slate-500">
          Vários de uma vez, até 10 MB cada. O Hub lê cada PDF e reconhece o cliente pelo CNPJ, a obrigação (SPED Fiscal, EFD Contribuições, DCTFWeb, PGDAS-D...) e a competência.
        </p>
        <input
          ref={entrada}
          type="file"
          multiple
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) adicionar(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Valores padrão (usados quando o PDF não informar)</p>
        <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
          <Campo rotulo="Cliente">
            <Selecao value={geral.cliente} onChange={(e) => aplicarGeral("cliente", e.target.value)} className="w-full">
              <option value="">Selecione</option>
              {empresas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Selecao>
          </Campo>
          <Campo rotulo="Obrigação">
            <Selecao value={geral.obrigacao} onChange={(e) => aplicarGeral("obrigacao", e.target.value)} className="w-full">
              <option value="">Selecione</option>
              {obrigs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                </option>
              ))}
            </Selecao>
          </Campo>
          <Campo rotulo="Competência">
            <Entrada type="month" value={geral.mes} onChange={(e) => aplicarGeral("mes", e.target.value)} className="w-full" />
          </Campo>
        </div>
      </div>

      {linhas.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,2fr)_minmax(0,1.5fr)_9rem_2rem] gap-3 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 md:grid">
            <span>Arquivo</span>
            <span>Cliente</span>
            <span>Obrigação</span>
            <span>Competência</span>
            <span />
          </div>
          <ul className="divide-y divide-slate-100">
            {linhas.map((l) => (
              <li key={l.chave} className="px-4 py-3 text-sm">
                <div className="grid items-center gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,2fr)_minmax(0,1.5fr)_9rem_2rem]">
                  <div className="flex min-w-0 items-center gap-2">
                    {l.estado === "ok" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : l.estado === "enviando" || l.estado === "lendo" ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-marca-600" />
                    ) : l.estado === "erro" ? (
                      <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span className="truncate font-medium text-slate-800" title={l.arquivo.name}>
                      {l.arquivo.name}
                    </span>
                  </div>
                  {l.estado === "pronto" ? (
                    <>
                      <select value={l.cliente} onChange={(e) => alterar(l.chave, "cliente", e.target.value)} className={sel}>
                        <option value="">Selecione o cliente</option>
                        {empresas.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome}
                          </option>
                        ))}
                      </select>
                      <select value={l.obrigacao} onChange={(e) => alterar(l.chave, "obrigacao", e.target.value)} className={sel}>
                        <option value="">Selecione a obrigação</option>
                        {obrigs.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.nome}
                          </option>
                        ))}
                      </select>
                      <input type="month" value={l.mes} onChange={(e) => alterar(l.chave, "mes", e.target.value)} className={sel} />
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 md:col-span-3">
                      {l.estado === "lendo" ? "Lendo o PDF..." : l.estado === "enviando" ? "Enviando..." : ""}
                    </p>
                  )}
                  <div className="flex justify-end">
                    {l.estado !== "enviando" && l.estado !== "ok" && (
                      <button type="button" onClick={() => setLinhas((x) => x.filter((y) => y.chave !== l.chave))} title="Remover da lista" className="rounded-md p-1 hover:bg-slate-100">
                        <X className="h-4 w-4 text-slate-400 hover:text-red-600" />
                      </button>
                    )}
                  </div>
                </div>
                {l.lido && l.estado === "pronto" && <p className="mt-1.5 pl-6 text-xs text-slate-500">{l.lido}</p>}
                {l.msg && <p className={`mt-1.5 pl-6 text-xs ${l.estado === "ok" ? "text-emerald-700" : "text-red-600"}`}>{l.msg}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={concluir} onChange={(e) => setConcluir(e.target.checked)} className="h-4 w-4 accent-marca-600" />
            Dar baixa na obrigação
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={visivel} onChange={(e) => setVisivel(e.target.checked)} className="h-4 w-4 accent-marca-600" />
            Cliente pode ver no portal
          </label>
        </div>
        <div className="flex items-center gap-3">
          {!enviando && enviados > 0 && prontos === 0 && <span className="text-sm text-emerald-700">{enviados} arquivo(s) anexado(s).</span>}
          <Botao type="button" onClick={enviarTudo} disabled={enviando || lendo || prontos === 0} className="md:min-w-44">
            {enviando ? "Enviando..." : lendo ? "Lendo os PDFs..." : prontos > 1 ? `Anexar ${prontos} arquivos` : "Anexar arquivo"}
          </Botao>
        </div>
      </div>
    </div>
  );
}
