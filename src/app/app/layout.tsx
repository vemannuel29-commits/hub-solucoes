import { Menu } from "@/components/menu";
import { ehGestor, exigirEquipe } from "@/lib/sessao";

export default async function LayoutEquipe({ children }: { children: React.ReactNode }) {
  const { perfil } = await exigirEquipe();
  const itens = [
    { href: "/app", rotulo: "Painel" },
    { href: "/app/tarefas", rotulo: "Tarefas" },
    { href: "/app/clientes", rotulo: "Clientes" },
    { href: "/app/solicitacoes", rotulo: "Solicitações" },
  ];
  if (ehGestor(perfil)) {
    itens.push({ href: "/app/obrigacoes", rotulo: "Obrigações" }, { href: "/app/usuarios", rotulo: "Usuários" });
  }
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Menu perfil={perfil} itens={itens} />
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
