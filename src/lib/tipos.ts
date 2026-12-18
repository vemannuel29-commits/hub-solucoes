export type Papel = "socio" | "gestor" | "colaborador" | "cliente";
export type Departamento = "fiscal" | "contabil" | "pessoal" | "societario" | "financeiro" | "geral";
export type StatusTarefa = "pendente" | "em_andamento" | "concluida" | "cancelada";
export type StatusSolicitacao = "aberta" | "respondida" | "fechada";
export type Regime = "MEI" | "Simples Nacional" | "Lucro Presumido" | "Lucro Real";

export const REGIMES: Regime[] = ["MEI", "Simples Nacional", "Lucro Presumido", "Lucro Real"];
export const DEPARTAMENTOS: Departamento[] = ["fiscal", "contabil", "pessoal", "societario", "financeiro", "geral"];
export const PAPEIS: Papel[] = ["socio", "gestor", "colaborador", "cliente"];
export const STATUS_TAREFA: StatusTarefa[] = ["pendente", "em_andamento", "concluida", "cancelada"];

export const NOME_PAPEL: Record<Papel, string> = {
  socio: "Sócio",
  gestor: "Gestor",
  colaborador: "Colaborador",
  cliente: "Cliente",
};

export const NOME_DEPARTAMENTO: Record<Departamento, string> = {
  fiscal: "Fiscal",
  contabil: "Contábil",
  pessoal: "Pessoal",
  societario: "Societário",
  financeiro: "Financeiro",
  geral: "Geral",
};

export const NOME_STATUS: Record<StatusTarefa, string> = {
  pendente: "Pendente",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

export const NOME_STATUS_SOLICITACAO: Record<StatusSolicitacao, string> = {
  aberta: "Aberta",
  respondida: "Respondida",
  fechada: "Fechada",
};

export const CATEGORIAS_DOCUMENTO = [
  ["guia", "Guia"],
  ["recibo", "Arquivo de obrigação"],
  ["certidao", "Certidão"],
  ["contrato", "Contrato"],
  ["folha", "Folha"],
  ["balancete", "Balancete"],
  ["enviado_pelo_cliente", "Enviado pelo cliente"],
  ["outros", "Outros"],
] as const;

export function nomeCategoria(valor: string) {
  return CATEGORIAS_DOCUMENTO.find(([v]) => v === valor)?.[1] ?? valor;
}

export type Perfil = { id: string; nome: string; email: string; papel: Papel; ativo: boolean };

export type Cliente = {
  id: string;
  razao_social: string;
  nome_fantasia: string | null;
  cnpj: string;
  regime: Regime;
  inscricao_estadual: string | null;
  municipio: string | null;
  uf: string;
  responsavel_id: string | null;
  email: string | null;
  telefone: string | null;
  certificado_validade: string | null;
  observacoes: string | null;
  ativo: boolean;
};

export type Obrigacao = {
  id: string;
  nome: string;
  departamento: Departamento;
  regimes: Regime[];
  dia_vencimento: number;
  meta_dias: number;
  meses_apos: number;
  dia_util: boolean;
  ajuste_dia_util: "antecipa" | "prorroga" | "nenhum";
  mes_seguinte: boolean;
  ativo: boolean;
  palavras_drive: string[];
};

export type Tarefa = {
  id: string;
  cliente_id: string | null;
  titulo: string;
  descricao: string | null;
  departamento: Departamento;
  responsavel_id: string | null;
  competencia: string | null;
  vencimento: string;
  status: StatusTarefa;
  concluida_em: string | null;
  arquivo_url?: string | null;
  arquivo_nome?: string | null;
};

export type Documento = {
  id: string;
  cliente_id: string;
  nome: string;
  caminho: string;
  categoria: string;
  competencia: string | null;
  visivel_cliente: boolean;
  criado_em: string;
  recebido_em?: string | null;
  recebido_por?: string | null;
  ultimo_acesso_em?: string | null;
  acessos_cliente?: number;
};

export type Solicitacao = {
  id: string;
  cliente_id: string;
  assunto: string;
  mensagem: string;
  status: StatusSolicitacao;
  resposta: string | null;
  origem: "portal" | "whatsapp" | "interno";
  protocolo: string | null;
  tarefa_id: string | null;
  criado_em: string;
  respondido_em: string | null;
  fechado_em: string | null;
};
export const TIPOS_CERTIFICADO = ["e-CNPJ A1", "e-CNPJ A3", "e-CPF A1", "e-CPF A3"] as const;

const MESES_APOS = ["do próprio mês", "do mês seguinte", "do 2º mês seguinte", "do 3º mês seguinte"];
// Texto do prazo, ex.: "Dia 20 do mês seguinte" ou "10º dia útil do 2º mês seguinte"
export function descreverPrazo(o: Pick<Obrigacao, "dia_vencimento" | "dia_util" | "meses_apos">) {
  const mes = MESES_APOS[o.meses_apos ?? 1] ?? "do mês seguinte";
  return o.dia_util ? `${o.dia_vencimento}º dia útil ${mes}` : `Dia ${o.dia_vencimento} ${mes}`;
}
export const NOME_AJUSTE = { antecipa: "Antecipa se não for dia útil", prorroga: "Prorroga se não for dia útil", nenhum: "Sem ajuste" } as const;
