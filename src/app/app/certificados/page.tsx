import Link from "next/link";
import { CalendarClock, KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import { excluirCertificado, salvarCertificado } from "./actions";
import { LeitorCertificado } from "./leitor";
import { BotaoWhatsApp } from "@/components/botao-whatsapp";
import { AreaTexto, Aviso, Botao, Campo, Cartao, Celula, Entrada, Etiqueta, Indicador, Selecao, Tabela, Titulo } from "@/components/ui";
import { formatarCnpj, formatarData, hojeIso, somarDias } from "@/lib/formato";
import { exigirEquipe } from "@/lib/sessao";
import { TIPOS_CERTIFICADO, type Cliente, type Perfil } from "@/lib/tipos";

type Filtros = { [k: string]: string | undefined };
type Certificado = {
  id: string;
  cliente_id: string;
  tipo: string;
  titular: string | null;
  emissora: string | null;
  validade: string;
  local: string | null;
  observacoes: string | null;
};
type Empresa = Pick<Cliente, "id" | "razao_social" | "cnpj" | "telefone" | "responsavel_id">;

const LOCAIS = ["Token / cartão (A3)", "Instalado no computador do escritório", "Arquivo .pfx no servidor/Drive", "Com o cliente"];

function dias(de: string, ate: string) {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86400000);
}

export default async function Certificados({ searchParams }: { searchParams: Promise<Filtros> }) {
  const f = await searchParams;
  const { supabase } = await exigirEquipe();
  const hoje = hojeIso();
  const em30 = somarDias(hoje, 30);

  const [{ data: certs }, { data: clientes }, { data: equipe }] = await Promise.all([
    supabase.from("certificados").select("*").eq("ativo", true).order("validade"),
    supabase.from("clientes").select("id, razao_social, cnpj, telefone, responsavel_id").eq("ativo", true).order("razao_social"),
    supabase.from("perfis").select("id, nome").neq("papel", "cliente").order("nome"),
  ]);
  const todos = (certs ?? []) as Certificado[];
  const empresas = (clientes ?? []) as Empresa[];
  const empresa = new Map(empresas.map((c) => [c.id, c]));
  const nomePessoa = new Map(((equipe ?? []) as Pick<Perfil, "id" | "nome">[]).map((p) => [p.id, p.nome]));
  const situacao = (c: Certificado) => (c.validade < hoje ? "vencido" : c.validade <= em30 ? "vencendo" : "valido");

  const comCert = new Set(todos.map((c) => c.cliente_id));
  const semCert = empresas.filter((c) => !comCert.has(c.id));
  const qtd = { vencido: 0, vencendo: 0, valido: 0 };
  for (const c of todos) if (empresa.has(c.cliente_id)) qtd[situacao(c)]++;

  let lista = todos.filter((c) => empresa.has(c.cliente_id));
  if (f.situacao && f.situacao !== "sem") lista = lista.filter((c) => situacao(c) === f.situacao);
  if (f.responsavel) lista = lista.filter((c) => empresa.get(c.cliente_id)?.responsavel_id === f.responsavel);
  if (f.cliente) lista = lista.filter((c) => c.cliente_id === f.cliente);
  const editar = f.editar ? todos.find((c) => c.id === f.editar) : undefined;

  return (
    <>
      <Titulo subtitulo="Validade dos certificados digitais dos clientes. Não guarde senhas aqui.">Certificados digitais</Titulo>
      {f.erro && <Aviso>{f.erro}</Aviso>}
      {f.ok && <Aviso tipo="ok">{f.ok}</Aviso>}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/app/certificados?situacao=vencido">
          <Indicador rotulo="Vencidos" valor={qtd.vencido} icone={ShieldAlert} tom="vermelho" detalhe="Renovar com urgência" />
        </Link>
        <Link href="/app/certificados?situacao=vencendo">
          <Indicador rotulo="Vencem em 30 dias" valor={qtd.vencendo} icone={CalendarClock} tom="ambar" detalhe="Avisar o cliente" />
        </Link>
        <Link href="/app/certificados?situacao=valido">
          <Indicador rotulo="Válidos" valor={qtd.valido} icone={ShieldCheck} tom="verde" detalhe="Mais de 30 dias" />
        </Link>
        <Link href="/app/certificados?situacao=sem">
          <Indicador rotulo="Clientes sem certificado" valor={semCert.length} icone={KeyRound} detalhe="Nenhum cadastrado" />
        </Link>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <Cartao semEspaco>
            <form className="grid grid-cols-1 items-end gap-3 border-b border-slate-100 p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <Campo rotulo="Cliente">
                <Selecao name="cliente" defaultValue={f.cliente ?? ""} className="w-full">
                  <option value="">Todos</option>
                  {empresas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razao_social}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Situação">
                <Selecao name="situacao" defaultValue={f.situacao ?? ""} className="w-full">
                  <option value="">Todas</option>
                  <option value="vencido">Vencidos</option>
                  <option value="vencendo">Vencem em 30 dias</option>
                  <option value="valido">Válidos</option>
                  <option value="sem">Sem certificado</option>
                </Selecao>
              </Campo>
              <Campo rotulo="Responsável">
                <Selecao name="responsavel" defaultValue={f.responsavel ?? ""} className="w-full">
                  <option value="">Todos</option>
                  {[...nomePessoa].map(([id, nome]) => (
                    <option key={id} value={id}>
                      {nome}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Botao type="submit" variante="secundario">
                Filtrar
              </Botao>
            </form>

            {f.situacao === "sem" ? (
              <Tabela cabecalho={["Cliente", "CNPJ", "Responsável", ""]} vazio={semCert.length === 0}>
                {semCert
                  .filter((c) => !f.responsavel || c.responsavel_id === f.responsavel)
                  .map((c) => (
                    <tr key={c.id}>
                      <Celula>
                        <Link href={`/app/clientes/${c.id}`} className="font-medium text-slate-900 hover:text-marca-600">
                          {c.razao_social}
                        </Link>
                      </Celula>
                      <Celula className="tabular-nums">{formatarCnpj(c.cnpj)}</Celula>
                      <Celula>{c.responsavel_id ? nomePessoa.get(c.responsavel_id) : "-"}</Celula>
                      <Celula>
                        <Link href={`/app/certificados?novo=${c.id}#form`} className="text-xs font-medium text-marca-600 hover:underline">
                          Cadastrar
                        </Link>
                      </Celula>
                    </tr>
                  ))}
              </Tabela>
            ) : (
              <Tabela cabecalho={["Cliente", "Tipo", "Titular / Emissora", "Validade", "Situação", "Responsável", ""]} vazio={lista.length === 0}>
                {lista.map((c) => {
                  const e = empresa.get(c.cliente_id)!;
                  const s = situacao(c);
                  const d = dias(hoje, c.validade);
                  return (
                    <tr key={c.id}>
                      <Celula>
                        <Link href={`/app/clientes/${e.id}`} className="font-medium text-slate-900 hover:text-marca-600">
                          {e.razao_social}
                        </Link>
                        <p className="text-xs tabular-nums text-slate-500">{formatarCnpj(e.cnpj)}</p>
                      </Celula>
                      <Celula className="whitespace-nowrap">{c.tipo}</Celula>
                      <Celula>
                        {c.titular ?? "-"}
                        {c.emissora && <p className="text-xs text-slate-500">{c.emissora}</p>}
                      </Celula>
                      <Celula className="whitespace-nowrap tabular-nums">{formatarData(c.validade)}</Celula>
                      <Celula className="whitespace-nowrap">
                        {s === "vencido" ? (
                          <Etiqueta cor="vermelho">Vencido há {-d} dia(s)</Etiqueta>
                        ) : s === "vencendo" ? (
                          <Etiqueta cor="amarelo">Vence em {d} dia(s)</Etiqueta>
                        ) : (
                          <Etiqueta cor="verde">{d} dias</Etiqueta>
                        )}
                      </Celula>
                      <Celula>{e.responsavel_id ? nomePessoa.get(e.responsavel_id) : "-"}</Celula>
                      <Celula className="whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {s !== "valido" && (
                            <BotaoWhatsApp
                              telefone={e.telefone}
                              rotulo="Avisar"
                              texto={`Olá! O certificado digital ${c.tipo} da ${e.razao_social} ${
                                s === "vencido" ? `venceu em ${formatarData(c.validade)}` : `vence em ${formatarData(c.validade)}`
                              }. Vamos agendar a renovação?`}
                            />
                          )}
                          <Link href={`/app/certificados?editar=${c.id}#form`} className="text-xs font-medium text-marca-600 hover:underline">
                            Editar
                          </Link>
                          <form action={excluirCertificado}>
                            <input type="hidden" name="id" value={c.id} />
                            <button className="text-xs text-red-600 hover:underline">Excluir</button>
                          </form>
                        </div>
                      </Celula>
                    </tr>
                  );
                })}
              </Tabela>
            )}
          </Cartao>
        </div>

        <div id="form" className="scroll-mt-6">
          <Cartao titulo={editar ? "Editar certificado" : "Cadastrar certificado"} descricao="Leia o arquivo do certificado ou preencha à mão.">
            <LeitorCertificado formId="form-certificado" empresas={empresas.map((c) => ({ id: c.id, cnpj: c.cnpj }))} />
            <form id="form-certificado" action={salvarCertificado} className="flex flex-col gap-3" key={editar?.id ?? f.novo ?? "novo"}>
              {editar && <input type="hidden" name="id" value={editar.id} />}
              <Campo rotulo="Cliente">
                <Selecao name="cliente_id" defaultValue={editar?.cliente_id ?? f.novo ?? ""} required className="w-full">
                  <option value="">Selecione</option>
                  {empresas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razao_social}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo rotulo="Tipo">
                  <Selecao name="tipo" defaultValue={editar?.tipo ?? "e-CNPJ A1"} className="w-full">
                    {TIPOS_CERTIFICADO.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </Selecao>
                </Campo>
                <Campo rotulo="Validade">
                  <Entrada type="date" name="validade" defaultValue={editar?.validade ?? ""} required className="w-full" />
                </Campo>
              </div>
              <Campo rotulo="Titular (empresa ou sócio)">
                <Entrada name="titular" defaultValue={editar?.titular ?? ""} />
              </Campo>
              <Campo rotulo="Certificadora (AC)">
                <Entrada name="emissora" defaultValue={editar?.emissora ?? ""} placeholder="Ex.: Serasa, Certisign, Valid, Soluti" />
              </Campo>
              <Campo rotulo="Onde fica">
                <Selecao name="local" defaultValue={editar?.local ?? ""} className="w-full">
                  <option value="">Não informado</option>
                  {LOCAIS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Observações">
                <AreaTexto name="observacoes" rows={2} defaultValue={editar?.observacoes ?? ""} />
              </Campo>
              <div className="flex items-center gap-3">
                <Botao type="submit">{editar ? "Salvar alterações" : "Cadastrar"}</Botao>
                {editar && (
                  <Link href="/app/certificados" className="text-sm text-slate-500 hover:underline">
                    Cancelar
                  </Link>
                )}
              </div>
              <p className="text-xs text-slate-500">Por segurança, não registre a senha do certificado.</p>
            </form>
          </Cartao>
        </div>
      </div>
    </>
  );
}
