import { Menu } from "@/components/menu";
import { exigirCliente } from "@/lib/sessao";

export default async function LayoutPortal({ children }: { children: React.ReactNode }) {
  const { perfil } = await exigirCliente();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Menu perfil={perfil} itens={[{ href: "/portal", rotulo: "Minha empresa" }]} />
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
