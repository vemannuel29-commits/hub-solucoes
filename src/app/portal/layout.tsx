import Link from "next/link";
import { Eye } from "lucide-react";
import { Menu } from "@/components/menu";
import { exigirPortal } from "@/lib/sessao";

export default async function LayoutPortal({ children }: { children: React.ReactNode }) {
  const { perfil, previa } = await exigirPortal();
  return (
    <div className="flex min-h-screen flex-col">
      {previa && (
        <div className="flex flex-wrap items-center justify-center gap-3 bg-amber-400 px-4 py-2 text-sm font-medium text-amber-950">
          <Eye className="h-4 w-4" /> Pré-visualização: você está vendo o portal como o cliente vê. Envios e mensagens ficam desativados.
          <Link href="/app/clientes" className="rounded-md bg-amber-950/10 px-2 py-0.5 font-semibold hover:bg-amber-950/20">
            Voltar ao Hub
          </Link>
        </div>
      )}
      <div className="flex flex-1 flex-col md:flex-row">
        <Menu perfil={perfil} itens={[{ href: "/portal", rotulo: "Minha empresa", icone: "empresa" }]} />
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
