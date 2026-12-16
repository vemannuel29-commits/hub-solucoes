import Link from "next/link";
import { sair } from "@/app/login/actions";
import { NOME_PAPEL, type Perfil } from "@/lib/tipos";

export function Menu({ perfil, itens }: { perfil: Perfil; itens: { href: string; rotulo: string }[] }) {
  return (
    <aside className="flex w-full flex-col border-b border-slate-200 bg-white md:min-h-screen md:w-60 md:border-b-0 md:border-r">
      <div className="px-5 py-4">
        <p className="text-lg font-semibold text-blue-800">Hub de Soluções</p>
        <p className="text-xs text-slate-500">
          {perfil.nome} · {NOME_PAPEL[perfil.papel]}
        </p>
      </div>
      <nav className="flex flex-row flex-wrap gap-1 px-3 pb-3 md:flex-col">
        {itens.map((i) => (
          <Link key={i.href} href={i.href} className="rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
            {i.rotulo}
          </Link>
        ))}
      </nav>
      <form action={sair} className="mt-auto px-3 pb-4">
        <button className="w-full rounded-md px-3 py-2 text-left text-sm text-slate-500 hover:bg-slate-100">Sair</button>
      </form>
    </aside>
  );
}
