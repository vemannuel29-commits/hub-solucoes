import "server-only";
import { createSign } from "node:crypto";

// Acesso de leitura ao Google Drive com uma conta de serviço (sem bibliotecas extras).
// A conta de serviço precisa ter acesso (Leitor) à pasta indicada em DRIVE_PASTA_RAIZ.
type Credencial = { client_email: string; private_key: string };

function credencial(): Credencial {
  const bruto = process.env.GOOGLE_SERVICE_ACCOUNT;
  if (!bruto) throw new Error("GOOGLE_SERVICE_ACCOUNT não configurada na Vercel.");
  const json = JSON.parse(bruto.trim().startsWith("{") ? bruto : Buffer.from(bruto, "base64").toString("utf8"));
  return { client_email: json.client_email, private_key: json.private_key };
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

async function token() {
  const { client_email, private_key } = credencial();
  const agora = Math.floor(Date.now() / 1000);
  const cabecalho = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const corpo = b64url(
    JSON.stringify({
      iss: client_email,
      scope: "https://www.googleapis.com/auth/drive.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: agora,
      exp: agora + 3600,
    }),
  );
  const assinatura = createSign("RSA-SHA256").update(`${cabecalho}.${corpo}`).sign(private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${cabecalho}.${corpo}.${assinatura}` }),
  });
  if (!r.ok) throw new Error(`Google recusou a conta de serviço (${r.status}).`);
  return ((await r.json()) as { access_token: string }).access_token;
}

export type ArquivoDrive = { id: string; name: string; mimeType: string; parents?: string[]; createdTime: string; webViewLink: string };

// Lista tudo que a conta de serviço enxerga e que casa com a consulta (todas as páginas)
export async function listarDrive(q: string) {
  const acesso = await token();
  const itens: ArquivoDrive[] = [];
  let pagina: string | undefined;
  do {
    const p = new URLSearchParams({
      q: `${q} and trashed = false`,
      fields: "nextPageToken, files(id, name, mimeType, parents, createdTime, webViewLink)",
      pageSize: "1000",
      corpora: "allDrives",
      includeItemsFromAllDrives: "true",
      supportsAllDrives: "true",
    });
    if (pagina) p.set("pageToken", pagina);
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?${p}`, { headers: { authorization: `Bearer ${acesso}` } });
    if (!r.ok) throw new Error(`Erro ao ler o Drive (${r.status}).`);
    const j = (await r.json()) as { files: ArquivoDrive[]; nextPageToken?: string };
    itens.push(...j.files);
    pagina = j.nextPageToken;
  } while (pagina);
  return itens;
}
