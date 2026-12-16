import { Menu, type ItemMenu } from "@/components/menu";
import { ehGestor, exigirEquipe } from "@/lib/sessao";

export default async function LayoutEquipe({ children }: { children: React.ReactNode }) {
  const { perfil } = await exigirEquipe();
  const itens: ItemMenu[] = [
    { href: "/app", rotulo: "Painel", icone: "painel", grupo: "Operação" },
    { href: "/app/calendario", rotulo: "Calendário", icone: "calendario", grupo: "Operação" },
    { href: "/app/arquivos", rotulo: "Arquivos", icone: "arquivos", grupo: "Operação" },
    { href: "/app/tarefas", rotulo: "Tarefas", icone: "tarefas", grupo: "Operação" },
    { href: "/app/processos", rotulo: "Processos", icone: "processos", grupo: "Operação" },
    { href: "/app/clientes", rotulo: "Clientes", icone: "clientes", grupo: "Operação" },
    { href: "/app/certificados", rotulo: "Certificados", icone: "certificados", grupo: "Operação" },
    { href: "/app/solicitacoes", rotulo: "Atendimentos", icone: "solicitacoes", grupo: "Operação" },
  ];
  if (ehGestor(perfil)) {
    itens.push(
      { href: "/app/desempenho", rotulo: "Desempenho", icone: "desempenho", grupo: "Gestão" },
      { href: "/app/obrigacoes", rotulo: "Obrigações", icone: "obrigacoes", grupo: "Gestão" },
      { href: "/app/usuarios", rotulo: "Usuários", icone: "usuarios", grupo: "Gestão" },
    );
  }
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Menu perfil={perfil} itens={itens} />
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">{children}</div>
      </main>
    </div>
  );
}
