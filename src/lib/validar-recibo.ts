import "server-only";
import { createHash } from "node:crypto";
import { extractText, getDocumentProxy, getMeta } from "unpdf";

// Conferência do PDF de recibo antes da baixa da obrigação.
// Não é prova de autenticidade (isso só a consulta na fonte oficial dá), mas barra
// o arquivo errado, de outro cliente/competência, escaneado, repetido ou com sinais de edição.

export type Validacao = {
  resultado: "aprovado" | "suspeito" | "reprovado";
  tipo: string | null;
  motivos: string[]; // por que reprovou ou ficou suspeito
  conferido: string[]; // o que bateu
  produtor: string | null;
  hash: string;
};

type Perfil = {
  tipo: string;
  obrigacao: RegExp; // casa com o nome da obrigação cadastrada
  texto: RegExp[]; // pelo menos um precisa aparecer no PDF
  nao?: RegExp; // se aparecer, não é este documento
  produtor?: RegExp; // programa que gera o original
  aceitaRaiz?: boolean; // CNPJ da matriz vale para a filial (Simples)
};

const PERFIS: Perfil[] = [
  {
    tipo: "Recibo EFD Contribuições",
    obrigacao: /efd contribu|pis e cofins/,
    texto: [/efd.?contribui[cç][oõ]es|escritura[cç][aã]o fiscal digital.{0,40}contribui/i],
    produtor: /itext|jasper/i,
  },
  {
    tipo: "Recibo SPED Fiscal (EFD ICMS/IPI)",
    obrigacao: /sped fiscal|efd icms/,
    texto: [/recibo de entrega de escritura[cç][aã]o fiscal digital/i],
    nao: /contribui[cç][oõ]es|pis\/pasep/i,
    produtor: /itext|jasper/i,
  },
  {
    tipo: "Recibo PGDAS-D / DAS",
    obrigacao: /das - simples|simples nacional/,
    texto: [/recibo de entrega da apura[cç][aã]o no pgdas-d/i, /documento de arrecada[cç][aã]o\s+do simples nacional/i],
    produtor: /itext/i,
    aceitaRaiz: true,
  },
  {
    tipo: "DAS-MEI",
    obrigacao: /das-mei|mei/,
    texto: [/documento de arrecada[cç][aã]o\s+do simples nacional/i, /pgmei/i],
    aceitaRaiz: true,
  },
  {
    tipo: "Recibo DCTFWeb",
    obrigacao: /dctf/,
    texto: [/dctf\s?web/i],
    aceitaRaiz: true,
  },
  { tipo: "Recibo EFD-Reinf", obrigacao: /reinf/, texto: [/reinf/i], aceitaRaiz: true },
  { tipo: "FGTS Digital", obrigacao: /fgts/, texto: [/fgts/i], aceitaRaiz: true },
  { tipo: "eSocial", obrigacao: /esocial/, texto: [/esocial|e-social/i], aceitaRaiz: true },
];

// Programas de edição, conversão ou "imprimir como PDF": não geram o recibo original
const EDITORES =
  /ilovepdf|smallpdf|sejda|pdfescape|pdf-xchange|foxit|nitro|acrobat|pdfelement|wondershare|pdf24|pdfsam|microsoft|word|libreoffice|openoffice|canva|photoshop|illustrator|inkscape|skia|chrome|chromium|quartz|cairo|ghostscript|cups|pdfcreator|bullzip|cutepdf|primopdf|novapdf|doro|dopdf|camscanner|scanner|pdf-lib|pypdf|reportlab|tcpdf|fpdf|mpdf|dompdf|wkhtmltopdf|prince|pdfkit/i;

const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function competencias(texto: string) {
  const t = normal(texto);
  const achadas = new Set<string>();
  // "01/11/2026 a 30/11/2026" (SPED)
  for (const m of t.matchAll(/(\d{2})\/(\d{2})\/(20\d{2})\s*a\s*\d{2}\/\d{2}\/20\d{2}/g)) achadas.add(`${m[3]}-${m[2]}`);
  // "11/2026" solto (não faz parte de uma data dd/mm/aaaa)
  for (const m of t.matchAll(/(?<![\d/])(0[1-9]|1[0-2])\/(20\d{2})(?!\d)/g)) achadas.add(`${m[2]}-${m[1]}`);
  // "outubro/2026"
  for (const m of t.matchAll(new RegExp(`(${MESES.join("|")})\\s*(?:/|de)\\s*(20\\d{2})`, "g")))
    achadas.add(`${m[2]}-${String(MESES.indexOf(m[1]) + 1).padStart(2, "0")}`);
  return new Set([...achadas].filter((c) => +c.slice(0, 4) >= 2015));
}

function data(pdfData?: string) {
  const m = pdfData?.match(/D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
}

export async function validarRecibo(
  bytes: Uint8Array,
  esperado: { obrigacao: string; cnpj: string; competencia: string /* AAAA-MM */ },
): Promise<Validacao> {
  const hash = createHash("sha256").update(bytes).digest("hex");
  const motivos: string[] = [];
  const suspeitas: string[] = [];
  const conferido: string[] = [];
  const base = { hash, produtor: null as string | null };

  const bruto = Buffer.from(bytes).toString("latin1");
  if (!bruto.startsWith("%PDF")) return { ...base, resultado: "reprovado", tipo: null, motivos: ["O arquivo não é um PDF de verdade."], conferido };

  let texto = "";
  let info: Record<string, unknown> = {};
  try {
    const pdf = await getDocumentProxy(bytes.slice());
    info = ((await getMeta(pdf)).info ?? {}) as unknown as Record<string, unknown>;
    texto = (await extractText(pdf, { mergePages: true })).text;
  } catch {
    return { ...base, resultado: "reprovado", tipo: null, motivos: ["Não foi possível ler o PDF (arquivo corrompido ou protegido)."], conferido };
  }
  const produtor = [info.Producer, info.Creator].filter((x) => typeof x === "string" && x).join(" / ") || null;
  base.produtor = produtor;

  if (texto.replace(/\s/g, "").length < 40) {
    return { ...base, resultado: "reprovado", tipo: null, motivos: ["PDF sem texto (escaneado, foto ou imagem). Envie o recibo original gerado pelo sistema."], conferido };
  }

  // Tipo do documento conforme a obrigação
  const perfil = PERFIS.find((p) => p.obrigacao.test(normal(esperado.obrigacao)));
  if (perfil) {
    if (perfil.texto.some((re) => re.test(texto)) && !perfil.nao?.test(texto)) conferido.push(`Documento reconhecido: ${perfil.tipo}`);
    else motivos.push(`O PDF não parece ser ${perfil.tipo}.`);
  }

  // CNPJ do cliente
  const digitos = texto.replace(/[.\-/\s]/g, "");
  if (digitos.includes(esperado.cnpj)) conferido.push("CNPJ do cliente confere");
  else if (perfil?.aceitaRaiz && digitos.includes(esperado.cnpj.slice(0, 8) + "0001")) conferido.push("CNPJ da matriz confere");
  else motivos.push("O CNPJ do cliente não aparece no PDF.");

  // Competência
  const achadas = competencias(texto);
  if (achadas.has(esperado.competencia)) conferido.push(`Competência ${esperado.competencia.split("-").reverse().join("/")} confere`);
  else if (achadas.size > 0)
    motivos.push(
      `A competência do PDF (${[...achadas]
        .slice(0, 3)
        .map((c) => c.split("-").reverse().join("/"))
        .join(", ")}) não é a escolhida.`,
    );
  else suspeitas.push("Não encontrei a competência no texto do PDF.");

  // Sinais de edição
  const fins = (bruto.match(/%%EOF/g) ?? []).length;
  if (fins > 1) suspeitas.push("O PDF foi salvo de novo depois de gerado (edição incremental).");
  if (produtor && EDITORES.test(produtor)) suspeitas.push(`Gerado por programa de edição/impressão (${produtor}), não pelo sistema oficial.`);
  else if (perfil?.produtor && produtor && !perfil.produtor.test(produtor)) suspeitas.push(`Programa gerador diferente do recibo original (${produtor}).`);
  const criado = data(info.CreationDate as string | undefined);
  const alterado = data(info.ModDate as string | undefined);
  if (criado && alterado && alterado - criado > 5 * 60 * 1000) suspeitas.push("A data de modificação do PDF é posterior à de criação.");

  if (!perfil) suspeitas.push("Obrigação sem modelo de recibo cadastrado: conferência só de CNPJ e competência.");

  const resultado = motivos.length ? "reprovado" : suspeitas.length ? "suspeito" : "aprovado";
  return { ...base, resultado, tipo: perfil?.tipo ?? null, motivos: [...motivos, ...suspeitas], conferido };
}

// ---------------------------------------------------------------------------
// Reconhecimento automático: lê o PDF e sugere cliente, obrigação e competência
// ---------------------------------------------------------------------------
export type Identificacao = {
  clienteId: string | null;
  obrigacaoId: string | null;
  competencia: string | null; // AAAA-MM
  tipo: string | null;
  cnpjConfere: boolean;
  semTexto: boolean;
};

function competenciaPrincipal(texto: string) {
  const t = normal(texto);
  const ok = (a: string) => +a.slice(0, 4) >= 2015;
  const faixa = t.match(/(\d{2})\/(\d{2})\/(20\d{2})\s*a\s*\d{2}\/\d{2}\/20\d{2}/);
  if (faixa && ok(`${faixa[3]}`)) return `${faixa[3]}-${faixa[2]}`;
  const apuracao = t.match(/per[ií]odo de\s*apura[cç][aã]o[\s\S]{0,200}?(?<![\d/])(0[1-9]|1[0-2])\/(20\d{2})(?!\d)/);
  if (apuracao) return `${apuracao[2]}-${apuracao[1]}`;
  const nome = t.match(new RegExp(`(${MESES.join("|")})\\s*(?:/|de)\\s*(20\\d{2})`));
  if (nome && ok(nome[2])) return `${nome[2]}-${String(MESES.indexOf(nome[1]) + 1).padStart(2, "0")}`;
  const solto = t.match(/(?<![\d/])(0[1-9]|1[0-2])\/(20\d{2})(?!\d)/);
  if (solto && ok(solto[2])) return `${solto[2]}-${solto[1]}`;
  return null;
}

export async function identificarRecibo(
  bytes: Uint8Array,
  empresas: { id: string; cnpj: string }[],
  obrigacoes: { id: string; nome: string }[],
): Promise<Identificacao> {
  const vazio: Identificacao = { clienteId: null, obrigacaoId: null, competencia: null, tipo: null, cnpjConfere: false, semTexto: false };
  let texto = "";
  try {
    const pdf = await getDocumentProxy(bytes.slice());
    texto = (await extractText(pdf, { mergePages: true })).text;
  } catch {
    return vazio;
  }
  if (texto.replace(/\s/g, "").length < 40) return { ...vazio, semTexto: true };

  // Tipo de documento -> obrigação cadastrada
  const perfil = PERFIS.find((p) => p.texto.some((re) => re.test(texto)) && !p.nao?.test(texto));
  const obrigacao = perfil ? obrigacoes.find((o) => perfil.obrigacao.test(normal(o.nome))) : undefined;

  // CNPJs no texto: primeiro o completo, depois a matriz pela raiz
  const cnpjs = [...texto.matchAll(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/g)].map((m) => m[0].replace(/\D/g, ""));
  // na ordem em que aparecem no PDF (o primeiro é o do contribuinte/matriz)
  let cliente: { id: string; cnpj: string } | undefined;
  for (const c of cnpjs) if (!cliente) cliente = empresas.find((e) => e.cnpj === c);
  if (!cliente && perfil?.aceitaRaiz) cliente = empresas.find((e) => cnpjs.some((c) => c.slice(0, 8) === e.cnpj.slice(0, 8) && c.slice(8, 12) === "0001"));

  return {
    clienteId: cliente?.id ?? null,
    obrigacaoId: obrigacao?.id ?? null,
    competencia: competenciaPrincipal(texto),
    tipo: perfil?.tipo ?? null,
    cnpjConfere: !!cliente,
    semTexto: false,
  };
}
