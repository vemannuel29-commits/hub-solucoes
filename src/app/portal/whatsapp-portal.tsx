"use client";

import { useRef, useState } from "react";
import { CheckCircle2, MessageCircle, Paperclip, X } from "lucide-react";
import { enviarArquivosPortal } from "@/lib/acoes/documentos";
import { registrarMensagemPortal } from "@/lib/acoes/solicitacoes";
import { linkWhatsApp } from "@/lib/whatsapp";

type Props = { clienteId: string; empresa: string; cnpj: string; whatsapp: string | null; previa: boolean };

const botaoVerde =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50";

// Arquivo: fica guardado no Hub e segue para o WhatsApp do escritório.
// No celular abre o compartilhamento com o próprio arquivo; no computador, a conversa com o link.
export function EnviarArquivoWhatsApp({ clienteId, empresa, cnpj, whatsapp, previa }: Props) {
  const entrada = useRef<HTMLInputElement>(null);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [nota, setNota] = useState("");
  const [estado, setEstado] = useState<"livre" | "enviando" | "ok" | "erro">("livre");
  const [erro, setErro] = useState("");

  function escolher(lista: FileList | null) {
    setArquivos(lista ? Array.from(lista) : []);
    setEstado("livre");
  }

  async function enviar() {
    if (arquivos.length === 0 || previa) return;
    const cabecalho = `${empresa} (CNPJ ${cnpj})`;
    const texto = `Olá! Segue${arquivos.length > 1 ? "m" : ""} ${arquivos.length > 1 ? `${arquivos.length} arquivos` : "o arquivo"} de ${cabecalho}.${nota ? `\n${nota}` : ""}`;
    const dados = new FormData();
    dados.set("cliente_id", clienteId);
    arquivos.forEach((a) => dados.append("arquivo", a));

    // Celular: compartilha o arquivo de verdade (o cliente escolhe a conversa do escritório)
    const podeCompartilhar = typeof navigator !== "undefined" && !!navigator.canShare?.({ files: arquivos });
    if (podeCompartilhar) {
      try {
        await navigator.share({ files: arquivos, text: texto });
      } catch {
        return; // cancelou
      }
      setEstado("enviando");
      const r = await enviarArquivosPortal(dados);
      if (r.erro) {
        setErro(r.erro);
        setEstado("erro");
        return;
      }
      setEstado("ok");
      return;
    }

    // Computador: guarda no Hub e abre o WhatsApp do escritório com o link do arquivo
    const janela = whatsapp ? window.open("", "_blank") : null;
    setEstado("enviando");
    const r = await enviarArquivosPortal(dados);
    if (r.erro) {
      janela?.close();
      setErro(r.erro);
      setEstado("erro");
      return;
    }
    const links = r.ids.map((id, i) => `${arquivos[i]?.name ?? "arquivo"}: ${window.location.origin}/arquivo/${id}`).join("\n");
    const href = linkWhatsApp(whatsapp, `${texto}\n\n${links}`);
    if (janela && href) janela.location.href = href;
    setEstado("ok");
  }

  function limpar() {
    setArquivos([]);
    setNota("");
    setEstado("livre");
    if (entrada.current) entrada.current.value = "";
  }

  if (estado === "ok") {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <CheckCircle2 className="h-10 w-10 text-emerald-600" />
        <p className="text-sm font-medium text-slate-900">Arquivo enviado ao escritório.</p>
        <p className="text-xs text-slate-500">Uma cópia também fica guardada aqui no portal.</p>
        <button onClick={limpar} className="text-sm font-semibold text-marca-600 hover:underline">
          Enviar outro arquivo
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <label
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
          previa ? "cursor-not-allowed border-slate-200 opacity-60" : "border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/40"
        }`}
      >
        <Paperclip className="h-6 w-6 text-slate-400" />
        <span className="text-sm font-medium text-slate-700">{arquivos.length ? "Trocar arquivo" : "Toque para anexar o arquivo"}</span>
        <span className="text-xs text-slate-500">Notas, extratos, comprovantes, fotos (até 10 MB cada)</span>
        <input ref={entrada} type="file" multiple disabled={previa} className="sr-only" onChange={(e) => escolher(e.target.files)} />
      </label>
      {arquivos.length > 0 && (
        <ul className="flex flex-col gap-1">
          {arquivos.map((a) => (
            <li key={a.name + a.size} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
              <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate">{a.name}</span>
              <button onClick={limpar} aria-label="Remover" className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        disabled={previa}
        placeholder="Observação (opcional). Ex.: extrato de novembro"
        className="h-10 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-100 disabled:bg-slate-50"
      />
      {estado === "erro" && <p className="text-sm text-red-600">{erro}</p>}
      <button onClick={enviar} disabled={previa || arquivos.length === 0 || estado === "enviando"} className={botaoVerde}>
        <MessageCircle className="h-5 w-5" />
        {estado === "enviando" ? "Enviando..." : "Enviar pelo WhatsApp"}
      </button>
    </div>
  );
}

// Mensagem: abre a conversa com o escritório já escrita e registra o atendimento no Hub
export function MensagemWhatsApp({ clienteId, empresa, cnpj, whatsapp, previa }: Props) {
  const [texto, setTexto] = useState("");
  const [enviado, setEnviado] = useState(false);
  const href = linkWhatsApp(whatsapp, `Olá! Aqui é da ${empresa} (CNPJ ${cnpj}).\n${texto}`);

  function enviar() {
    if (!texto.trim() || previa || !href) return;
    window.open(href, "_blank", "noopener");
    void registrarMensagemPortal(clienteId, texto);
    setEnviado(true);
    setTexto("");
  }

  return (
    <div className="flex flex-col gap-3">
      <textarea
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setEnviado(false);
        }}
        disabled={previa}
        rows={3}
        placeholder="Escreva sua dúvida ou pedido. Ex.: preciso da 2ª via do DAS"
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-100 disabled:bg-slate-50"
      />
      {enviado && <p className="text-sm text-emerald-700">Conversa aberta no WhatsApp. É só tocar em enviar.</p>}
      {!whatsapp && <p className="text-xs text-amber-700">O WhatsApp do escritório ainda não foi cadastrado.</p>}
      <button onClick={enviar} disabled={previa || !texto.trim() || !href} className={botaoVerde}>
        <MessageCircle className="h-5 w-5" />
        Falar pelo WhatsApp
      </button>
    </div>
  );
}
