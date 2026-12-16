import { Search } from "lucide-react";
import { ListaSolicitacoes } from "@/components/lista-solicitacoes";
import { AreaTexto, Aviso, Botao, Campo, Cartao, Entrada, Selecao, Titulo } from "@/components/ui";
import { registrarAtendimento } from "@/lib/acoes/solicitacoes";
import { exigirEquipe } from "@/lib/sessao";
import type { Cliente, Solicitacao } from "@/lib/tipos";

type Filtros = { [chave: string]: string | undefined };

export default async function Atendimentos({ searchParams }: { searchParams: Promise<Filtros> }) {
  const f = await searchParams;
  const { supabase } = await exigirEquipe();
  let consulta = supabase.from("solicitacoes").select("*").order("criado_em", { ascending: false }).limit(200);
  const protocolo = f.protocolo?.trim();
  if (protocolo) consulta = consulta.ilike("protocolo", `%${protocolo}%`);
  else if (!f.todas) consulta = consulta.neq("status", "fechada");
  const [{ data }, { data: clientes }] = await Promise.all([
    consulta,
    supabase.from("clientes").select("id, razao_social, nome_fantasia, telefone").order("razao_social"),
  ]);
  const empresas = (clientes ?? []) as Pick<Cliente, "id" | "razao_social" | "nome_fantasia" | "telefone">[];
  const porId = new Map(empresas.map((c) => [c.id, c]));

  return (
    <>
      <Titulo
        acao={
          <a href={f.todas ? "/app/solicitacoes" : "/app/solicitacoes?todas=1"} className="text-sm font-medium text-marca-600 hover:text-marca-700">
            {f.todas ? "Ver só os abertos" : "Ver também os encerrados"}
          </a>
        }
        subtitulo="Pedidos do portal e chamados do WhatsApp. Ao encerrar, o sistema gera o número de protocolo."
      >
        Atendimentos
      </Titulo>
      {f.erro && <Aviso>{f.erro}</Aviso>}
      {f.ok && <Aviso tipo="ok">{f.ok}</Aviso>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Cartao semEspaco>
            <form className="flex items-center gap-3 border-b border-slate-100 p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Entrada name="protocolo" defaultValue={protocolo ?? ""} placeholder="Buscar por protocolo" className="w-64 pl-9" />
              </div>
              <button className="text-sm font-medium text-marca-600 hover:text-marca-700">Buscar</button>
            </form>
            <div className="px-5">
              <ListaSolicitacoes
                solicitacoes={(data ?? []) as Solicitacao[]}
                equipe
                nomeCliente={(id) => {
                  const c = porId.get(id);
                  return c ? c.nome_fantasia || c.razao_social : "-";
                }}
                telefoneCliente={(id) => porId.get(id)?.telefone ?? null}
              />
            </div>
          </Cartao>
        </div>

        <div id="novo" className="scroll-mt-6">
          <Cartao titulo="Registrar atendimento do WhatsApp" descricao="Chamado que chegou pelo WhatsApp, telefone ou presencial">
            <form action={registrarAtendimento} className="flex flex-col gap-3">
              {f.tarefa && <input type="hidden" name="tarefa_id" value={f.tarefa} />}
              <Campo rotulo="Cliente">
                <Selecao name="cliente_id" defaultValue={f.cliente ?? ""} required>
                  <option value="">Selecione</option>
                  {empresas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_fantasia || c.razao_social}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Assunto">
                <Entrada name="assunto" defaultValue={f.assunto ?? ""} placeholder="Ex.: Envio da guia do DAS" required />
              </Campo>
              <Campo rotulo="O que foi tratado">
                <AreaTexto name="mensagem" rows={4} placeholder="Resumo do pedido e da solução" required />
              </Campo>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" name="encerrar" value="1" defaultChecked className="h-4 w-4 accent-marca-600" />
                Já resolvido: encerrar e gerar protocolo
              </label>
              <Botao type="submit">Registrar</Botao>
            </form>
          </Cartao>
        </div>
      </div>
    </>
  );
}
