import Link from "next/link";
import { Cartao, Celula, Entrada, Etiqueta, Tabela, Titulo } from "@/components/ui";
import { formatarCnpj, formatarData, hojeIso, somarDias, soDigitos } from "@/lib/formato";
import { exigirEquipe } from "@/lib/sessao";
import type { Cliente, Perfil } from "@/lib/tipos";

export default async function Clientes({ searchParams }: { searchParams: Promise<{ busca?: string; inativos?: string }> }) {
  const { busca, inativos } = await searchParams;
  const { supabase } = await exigirEquipe();

  let consulta = supabase.from("clientes").select("*").order("razao_social");
  if (!inativos) consulta = consulta.eq("ativo", true);
  if (busca) {
    const termo = busca.replace(/[%,()]/g, " ").trim();
    const digitos = soDigitos(termo);
    consulta = digitos.length >= 4
      ? consulta.ilike("cnpj", `%${digitos}%`)
      : consulta.or(`razao_social.ilike.%${termo}%,nome_fantasia.ilike.%${termo}%`);
  }
  const [{ data }, { data: equipe }] = await Promise.all([consulta, supabase.from("perfis").select("id, nome")]);
  const clientes = (data ?? []) as Cliente[];
  const nomes = new Map((equipe as Pick<Perfil, "id" | "nome">[] | null)?.map((p) => [p.id, p.nome]));
  const hoje = hojeIso();
  const em30 = somarDias(hoje, 30);

  return (
    <>
      <Titulo
        acao={
          <Link href="/app/clientes/novo" className="rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">
            Novo cliente
          </Link>
        }
      >
        Clientes
      </Titulo>
      <Cartao>
        <form className="mb-4 flex flex-wrap items-center gap-3">
          <Entrada name="busca" defaultValue={busca ?? ""} placeholder="Buscar por nome ou CNPJ" className="w-72" />
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" name="inativos" defaultChecked={!!inativos} /> Mostrar inativos
          </label>
          <button className="text-sm text-blue-700 hover:underline">Buscar</button>
        </form>
        <Tabela cabecalho={["Cliente", "CNPJ", "Regime", "Responsável", "Certificado"]} vazio={clientes.length === 0}>
          {clientes.map((c) => (
            <tr key={c.id}>
              <Celula>
                <Link href={`/app/clientes/${c.id}`} className="font-medium text-blue-700 hover:underline">
                  {c.nome_fantasia || c.razao_social}
                </Link>
                {c.nome_fantasia && <p className="text-xs text-slate-500">{c.razao_social}</p>}
                {!c.ativo && <Etiqueta>Inativo</Etiqueta>}
              </Celula>
              <Celula className="whitespace-nowrap">{formatarCnpj(c.cnpj)}</Celula>
              <Celula>{c.regime}</Celula>
              <Celula>{c.responsavel_id ? nomes.get(c.responsavel_id) ?? "-" : "-"}</Celula>
              <Celula>
                {!c.certificado_validade ? (
                  <span className="text-slate-400">-</span>
                ) : c.certificado_validade < hoje ? (
                  <Etiqueta cor="vermelho">Vencido {formatarData(c.certificado_validade)}</Etiqueta>
                ) : c.certificado_validade <= em30 ? (
                  <Etiqueta cor="amarelo">Vence {formatarData(c.certificado_validade)}</Etiqueta>
                ) : (
                  formatarData(c.certificado_validade)
                )}
              </Celula>
            </tr>
          ))}
        </Tabela>
      </Cartao>
    </>
  );
}
