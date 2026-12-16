"use client";

import { useState } from "react";
import forge from "node-forge";
import { FileKey2, Loader2 } from "lucide-react";

// Lê o certificado NO NAVEGADOR (o arquivo e a senha não são enviados nem guardados)
// e preenche o formulário: cliente (pelo CNPJ), tipo, validade, titular e certificadora.

type Lido = { cnpj: string | null; cpf: string | null; titular: string; emissora: string; validade: string; a1: boolean };

function nomeCampo(attrs: forge.pki.CertificateField[], campo: string) {
  return String(attrs.find((a) => a.shortName === campo || a.name === campo)?.value ?? "");
}

function extrair(cert: forge.pki.Certificate, a1: boolean): Lido {
  const cn = nomeCampo(cert.subject.attributes, "CN");
  const [nome, doc] = cn.split(":");
  const digitos = (doc ?? "").replace(/\D/g, "");
  // ICP-Brasil: CNPJ também fica no SubjectAltName (OID 2.16.76.1.3.3)
  let cnpj = digitos.length === 14 ? digitos : null;
  if (!cnpj) {
    const der = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
    const oid = forge.asn1.oidToDer("2.16.76.1.3.3").getBytes();
    const i = der.indexOf(oid);
    if (i >= 0) cnpj = der.slice(i + oid.length, i + oid.length + 40).replace(/\D/g, "").slice(0, 14) || null;
  }
  return {
    cnpj,
    cpf: digitos.length === 11 ? digitos : null,
    titular: (nome ?? cn).trim(),
    emissora: nomeCampo(cert.issuer.attributes, "CN") || nomeCampo(cert.issuer.attributes, "O"),
    validade: cert.validity.notAfter.toISOString().slice(0, 10),
    a1,
  };
}

function lerArquivo(bytes: string, nome: string, senha: string): Lido {
  const ext = nome.toLowerCase().split(".").pop();
  if (ext === "pfx" || ext === "p12") {
    const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(bytes), senha);
    const bolsas = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];
    const certs = bolsas.map((b) => b.cert).filter((c): c is forge.pki.Certificate => !!c);
    // o certificado do titular é o que não é de AC (não emite outros)
    const titular =
      certs.find((c) => {
        const bc = c.getExtension("basicConstraints") as { cA?: boolean } | null;
        return !bc?.cA;
      }) ?? certs[0];
    if (!titular) throw new Error("Não achei o certificado dentro do arquivo.");
    return extrair(titular, true);
  }
  const cert = bytes.includes("-----BEGIN CERTIFICATE-----")
    ? forge.pki.certificateFromPem(bytes)
    : forge.pki.certificateFromAsn1(forge.asn1.fromDer(bytes));
  return extrair(cert, false);
}

export function LeitorCertificado({ formId, empresas }: { formId: string; empresas: { id: string; cnpj: string }[] }) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [senha, setSenha] = useState("");
  const [estado, setEstado] = useState<{ tipo: "ok" | "erro" | "lendo"; texto: string } | null>(null);
  const pfx = !!arquivo && /\.(pfx|p12)$/i.test(arquivo.name);

  async function ler() {
    if (!arquivo) return;
    setEstado({ tipo: "lendo", texto: "Lendo o certificado..." });
    try {
      const buf = new Uint8Array(await arquivo.arrayBuffer());
      let bytes = "";
      for (const b of buf) bytes += String.fromCharCode(b);
      const d = lerArquivo(bytes, arquivo.name, senha);
      setSenha("");
      const form = document.getElementById(formId) as HTMLFormElement | null;
      const definir = (nome: string, valor: string | null) => {
        const el = form?.elements.namedItem(nome) as HTMLInputElement | HTMLSelectElement | null;
        if (el && valor) el.value = valor;
      };
      const cliente = d.cnpj ? empresas.find((e) => e.cnpj === d.cnpj) : undefined;
      if (cliente) definir("cliente_id", cliente.id);
      definir("tipo", `${d.cnpj ? "e-CNPJ" : "e-CPF"} A1`);
      definir("validade", d.validade);
      definir("titular", d.titular);
      definir("emissora", d.emissora);
      const partes = [
        `Titular: ${d.titular}`,
        `validade ${d.validade.split("-").reverse().join("/")}`,
        d.cnpj ? (cliente ? "cliente encontrado pelo CNPJ" : "CNPJ não está cadastrado no Hub: escolha o cliente") : "e-CPF: escolha o cliente",
      ];
      if (!d.a1) partes.push("confira se é A1 ou A3");
      setEstado({ tipo: "ok", texto: partes.join(" · ") });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setEstado({
        tipo: "erro",
        texto: /mac|password|invalid/i.test(msg) ? "Senha do certificado incorreta." : "Não consegui ler esse arquivo. Use .pfx/.p12 (com a senha) ou .cer/.crt.",
      });
    }
  }

  return (
    <div className="mb-4 rounded-xl border border-dashed border-marca-500/50 bg-marca-50/50 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
        <FileKey2 className="h-4 w-4 text-marca-600" /> Preencher a partir do certificado
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Escolha o arquivo .pfx/.p12 (A1) ou .cer/.crt. A leitura acontece só neste computador: o arquivo e a senha não são enviados nem guardados no Hub.
      </p>
      <input
        type="file"
        accept=".pfx,.p12,.cer,.crt,.pem"
        onChange={(e) => {
          setArquivo(e.target.files?.[0] ?? null);
          setEstado(null);
        }}
        className="mt-3 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-marca-600 file:px-3 file:py-1.5 file:text-white"
      />
      {pfx && (
        <input
          type="password"
          autoComplete="off"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              ler();
            }
          }}
          placeholder="Senha do certificado (só para leitura)"
          className="mt-2 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
        />
      )}
      <button
        type="button"
        onClick={ler}
        disabled={!arquivo || estado?.tipo === "lendo"}
        className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-marca-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {estado?.tipo === "lendo" && <Loader2 className="h-4 w-4 animate-spin" />}
        Ler certificado
      </button>
      {estado && estado.tipo !== "lendo" && (
        <p className={`mt-2 text-xs ${estado.tipo === "ok" ? "text-emerald-700" : "text-red-600"}`}>{estado.texto}</p>
      )}
    </div>
  );
}
