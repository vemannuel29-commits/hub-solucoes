import { Menu } from "@/components/menu";
import { exigirCliente } from "@/lib/sessao";

export default async function LayoutPortal({ children }: { children: React.ReactNode }) {
  const { perfil } = await exigirCliente();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Menu perfil={perfil} itens={[{ href: "/portal", rotulo: "Minha empresa", icone: "empresa" }]} />
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</div>
      </main>
    </div>
  );
}
