import { NextResponse } from "next/server";
import { criarClienteSupabase } from "@/lib/supabase/server";

// Consulta pública do CNPJ (dados da Receita Federal). Feita pelo servidor porque
// a BrasilAPI não libera chamadas direto do navegador (CORS).
// Tenta a BrasilAPI e, se ela falhar, a CNPJ.ws pública.
export async function GET(_req: Request, { params }: { params: Promise<{ cnpj: string }> }) {
  const supabase = await criarClienteSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erro: "Faça login." }, { status: 401 });

  const cnpj = (await params).cnpj.replace(/\D/g, "");
  if (cnpj.length !== 14) return NextResponse.json({ erro: "Digite os 14 números do CNPJ." }, { status: 400 });

  try {
    const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (r.status === 404) return NextResponse.json({ erro: "CNPJ não encontrado na Receita Federal." }, { status: 404 });
    if (r.ok) {
      const d = await r.json();
      return NextResponse.json({
        fonte: "BrasilAPI",
        link: `https://brasilapi.com.br/api/cnpj/v1/${cnpj}`,
        razao_social: d.razao_social,
        nome_fantasia: d.nome_fantasia,
        municipio: d.municipio,
        uf: d.uf,
        email: d.email,
        telefone: d.ddd_telefone_1,
        situacao: d.descricao_situacao_cadastral,
        mei: !!d.opcao_pelo_mei,
        simples: !!d.opcao_pelo_simples,
      });
    }
  } catch {}

  try {
    const r = await fetch(`https://publica.cnpj.ws/cnpj/${cnpj}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (r.status === 404) return NextResponse.json({ erro: "CNPJ não encontrado na Receita Federal." }, { status: 404 });
    if (r.ok) {
      const d = await r.json();
      const e = d.estabelecimento ?? {};
      return NextResponse.json({
        fonte: "CNPJ.ws",
        link: `https://publica.cnpj.ws/cnpj/${cnpj}`,
        razao_social: d.razao_social,
        nome_fantasia: e.nome_fantasia,
        municipio: e.cidade?.nome,
        uf: e.estado?.sigla,
        email: e.email,
        telefone: e.ddd1 && e.telefone1 ? `${e.ddd1}${e.telefone1}` : null,
        situacao: e.situacao_cadastral,
        mei: d.simples?.mei === "Sim",
        simples: d.simples?.simples === "Sim",
      });
    }
  } catch {}

  return NextResponse.json({ erro: "A consulta não respondeu. Tente de novo em instantes." }, { status: 502 });
}
