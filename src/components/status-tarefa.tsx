import { Etiqueta, type CorEtiqueta } from "@/components/ui";
import { hojeIso } from "@/lib/formato";
import { NOME_STATUS, type Tarefa } from "@/lib/tipos";

// Pendente ou em andamento com vencimento passado aparece como "Atrasada"
export function StatusTarefa({ tarefa }: { tarefa: Pick<Tarefa, "status" | "vencimento"> }) {
  const aberta = tarefa.status === "pendente" || tarefa.status === "em_andamento";
  if (aberta && tarefa.vencimento < hojeIso()) return <Etiqueta cor="vermelho">Atrasada</Etiqueta>;
  const cor: Record<Tarefa["status"], CorEtiqueta> = {
    pendente: "amarelo",
    em_andamento: "azul",
    concluida: "verde",
    cancelada: "cinza",
  };
  return <Etiqueta cor={cor[tarefa.status]}>{NOME_STATUS[tarefa.status]}</Etiqueta>;
}
