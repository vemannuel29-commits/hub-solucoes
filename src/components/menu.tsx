"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CalendarDays,
  ChartColumn,
  FileCheck2,
  KeyRound,
  Workflow,
  ClipboardList,
  FileText,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MessagesSquare,
  Users,
  type LucideIcon,
} from "lucide-react";
import { sair } from "@/app/login/actions";
import { NOME_PAPEL, type Perfil } from "@/lib/tipos";

const ICONES: Record<string, LucideIcon> = {
  painel: LayoutDashboard,
  calendario: CalendarDays,
  desempenho: ChartColumn,
  arquivos: FileCheck2,
  certificados: KeyRound,
  processos: Workflow,
  tarefas: ListChecks,
  clientes: Building2,
  solicitacoes: MessagesSquare,
  obrigacoes: ClipboardList,
  usuarios: Users,
  empresa: FileText,
};

export type ItemMenu = { href: string; rotulo: string; icone: keyof typeof ICONES; grupo?: string };

function iniciais(nome: string) {
  return nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function Menu({ perfil, itens }: { perfil: Perfil; itens: ItemMenu[] }) {
  const caminho = usePathname();
  const ativo = (href: string) => (href === "/app" || href === "/portal" ? caminho === href : caminho.startsWith(href));
  const grupos = [...new Set(itens.map((i) => i.grupo ?? ""))];

  return (
    <aside className="flex w-full shrink-0 flex-col bg-lateral text-slate-300 md:sticky md:top-0 md:h-screen md:w-64">
      <div className="flex items-center gap-3 border-b border-white/5 px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-branca.png" alt="Forte Contabilidade" className="h-11 w-auto" />
        <div className="leading-tight">
          <p className="text-[13px] font-semibold text-white">Hub de Soluções</p>
          <p className="text-[11px] text-marca-100/60">Forte Contabilidade</p>
        </div>
      </div>

      <nav className="flex flex-1 flex-row flex-wrap gap-1 overflow-y-auto px-3 pb-3 md:flex-col md:flex-nowrap">
        {grupos.map((g) => (
          <div key={g || "principal"} className="contents md:block md:pt-2">
            {g && <p className="hidden px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500 md:block">{g}</p>}
            {itens
              .filter((i) => (i.grupo ?? "") === g)
              .map((i) => {
                const Icone = ICONES[i.icone];
                const marcado = ativo(i.href);
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      marcado ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icone className={`h-[18px] w-[18px] ${marcado ? "text-marca-500" : "text-slate-500 group-hover:text-slate-300"}`} />
                    {i.rotulo}
                  </Link>
                );
              })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">
            {iniciais(perfil.nome)}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-white">{perfil.nome}</p>
            <p className="text-[11px] text-slate-400">{NOME_PAPEL[perfil.papel]}</p>
          </div>
          <form action={sair}>
            <button title="Sair" className="rounded-md p-2 text-slate-400 transition hover:bg-white/10 hover:text-white">
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
