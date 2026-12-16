import { NextResponse } from "next/server";
import { baixarPeloDrive } from "@/lib/drive/baixa";

// Chamado 1x por dia pelo agendador da Vercel (vercel.json). A Vercel envia CRON_SECRET no cabeçalho.
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  try {
    const r = await baixarPeloDrive();
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ erro: (e as Error).message }, { status: 500 });
  }
}
