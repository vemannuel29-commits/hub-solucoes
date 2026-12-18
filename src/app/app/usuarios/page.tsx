import Link from "next/link";
import { ArrowRightLeft, Building2, ChevronDown, ShieldCheck, UserPlus, Users } from "lucide-react";
import { alterarEmail, alternarAtivo, definirSenha, salvarWhatsappEscritorio, vincularEmpresa } from "./actions";
import { FormularioUsuario } from "./formulario";
import { Botao, Cartao, Entrada, Etiqueta, Indicador, Selecao, Titulo, estiloBotaoLink, type CorEtiqueta } from "@/components/ui";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { exigirGestor } from "@/lib/sessao";
import { NOME_PAPEL, type Cliente, type Papel, type Perfil } from "@/lib/tipos";

const COR_PAPEL: Record<Papel, CorEtiqueta> = { socio: "azul", gestor: "azul", colaborador: "cinza", cliente: "amarelo" };

function iniciais(nome: string) {
  return nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
function ultimoAcesso(iso: string | null | undefined) {
  if (!iso) return "Nunca entrou";
  const d = new Date(iso);
  return `Último acesso ${d.toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" })}`;
}

export default async function Usuarios() {
  const { supabase, perfil } = await exigirGestor();
  const [{ data: perfis }, { data: clientes }, { data: vinculos }, { data: carteiras }, { data: abertas }, acessos] = await Promise.all([
    supabase.from("perfis").select("*").order("nome"),
    supabase.from("clientes").select("id, razao_social, nome_fantasia").eq("ativo", true).order("razao_social"),
    supabase.from("cliente_usuarios").select("cliente_id, usuario_id"),
    supabase.from("clientes").select("responsavel_id").eq("ativo", true),
    supabase.from("tarefas").select("responsavel_id").in("status", ["pendente", "em_andamento"]).limit(10000),
    criarClienteAdmin().auth.admin.listUsers({ perPage: 500 }),
  ]);
  const { data: escritorio } = await supabase.from("escritorio").select("whatsapp").maybeSingle();
  const todos = (perfis ?? []) as Perfil[];
  const equipe = todos.filter((p) => p.papel !== "cliente");
  const portal = todos.filter((p) => p.papel === "cliente");
  const empresas = (clientes ?? []) as Pick<Cliente, "id" | "razao_social" | "nome_fantasia">[];
  const nomeEmpresa = new Map(empresas.map((c) => [c.id, c.razao_social]));
  const empresasDo = (uid: string) =>
    ((vinculos ?? []) as { cliente_id: string; usuario_id: string }[]).filter((v) => v.usuario_id === uid).map((v) => nomeEmpresa.get(v.cliente_id) ?? "-");
  const contar = (lista: { responsavel_id: string | null }[] | null) => {
    const m = new Map<string, number>();
    for (const r of lista ?? []) if (r.responsavel_id) m.set(r.responsavel_id, (m.get(r.responsavel_id) ?? 0) + 1);
    return m;
  };
  const nClientes = contar(carteiras);
  const nAbertas = contar(abertas);
  const acesso = new Map((acessos.data?.users ?? []).map((u) => [u.id, u.last_sign_in_at]));
  const podeEditar = (p: Perfil) => p.papel === "colaborador" || p.papel === "cliente" || perfil.papel === "socio";

  // Ações da linha (e-mail, senha, bloquear)
  const acoes = (p: Perfil) => (
    <div className="grid gap-4 border-t border-slate-100 bg-slate-50/60 px-5 py-4 md:grid-cols-2">
      {podeEditar(p) && (
        <form action={alterarEmail} className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-600">E-mail de acesso</label>
          <div className="flex gap-2">
            <input type="hidden" name="id" value={p.id} />
            <Entrada type="email" name="email" required defaultValue={p.email} className="h-9" />
            <Botao type="submit" variante="secundario">
              Salvar
            </Botao>
          </div>
        </form>
      )}
      {p.id !== perfil.id && (
        <form action={definirSenha} className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-600">Nova senha provisória (mín. 8)</label>
          <div className="flex gap-2">
            <input type="hidden" name="id" value={p.id} />
            <Entrada name="senha" minLength={8} required autoComplete="off" placeholder="Digite a senha" className="h-9" />
            <Botao type="submit" variante="secundario">
              Definir
            </Botao>
          </div>
        </form>
      )}
      {p.id !== perfil.id && (
        <form action={alternarAtivo} className="md:col-span-2">
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="ativo" value={String(p.ativo)} />
          <button className={`text-xs font-medium hover:underline ${p.ativo ? "text-red-600" : "text-emerald-700"}`}>
            {p.ativo ? "Bloquear acesso ao Hub" : "Reativar acesso"}
          </button>
        </form>
      )}
    </div>
  );

  return (
    <>
      <Titulo
        subtitulo="Equipe do escritório, acessos dos clientes ao portal e carteira de cada colaborador."
        acao={
          <div className="flex gap-2">
            <Link href="/app/usuarios/transferir" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <ArrowRightLeft className="h-4 w-4" /> Transferir carteira
            </Link>
            <Link href="#novo" className={estiloBotaoLink}>
              <UserPlus className="h-4 w-4" /> Novo usuário
            </Link>
          </div>
        }
      >
        Usuários
      </Titulo>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Indicador rotulo="Equipe ativa" valor={equipe.filter((p) => p.ativo).length} icone={Users} detalhe={`${equipe.filter((p) => !p.ativo).length} bloqueados`} />
        <Indicador rotulo="Sem primeiro acesso" valor={equipe.filter((p) => p.ativo && !acesso.get(p.id)).length} icone={ShieldCheck} tom="ambar" detalhe="Defina a senha e passe para a pessoa" />
        <Indicador rotulo="Clientes no portal" valor={portal.length} icone={Building2} tom="verde" detalhe="Usuários de clientes com acesso" />
      </div>

      <div className="flex flex-col gap-6">
        <Cartao titulo="Equipe do escritório" descricao="Clique na pessoa para alterar e-mail, definir senha ou bloquear" semEspaco>
          <div className="hidden grid-cols-[minmax(0,1fr)_7.5rem_4.5rem_6.5rem_6rem_1rem] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 lg:grid">
            <span>Pessoa</span>
            <span>Perfil</span>
            <span className="text-right">Clientes</span>
            <span className="text-right">Tarefas abertas</span>
            <span>Situação</span>
            <span />
          </div>
          {equipe.map((p) => (
            <details key={p.id} className="group border-b border-slate-100 last:border-b-0">
              <summary className="grid cursor-pointer list-none grid-cols-1 items-center gap-2 px-5 py-3.5 transition hover:bg-slate-50 lg:grid-cols-[minmax(0,1fr)_7.5rem_4.5rem_6.5rem_6rem_1rem] lg:gap-4 [&::-webkit-details-marker]:hidden">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${p.ativo ? "bg-marca-50 text-marca-700" : "bg-slate-100 text-slate-400"}`}>
                    {iniciais(p.nome)}
                  </span>
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-semibold ${p.ativo ? "text-slate-900" : "text-slate-400"}`}>
                      {p.nome}
                      {p.id === perfil.id && <span className="ml-1 text-xs font-normal text-slate-400">(você)</span>}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {p.email} · {ultimoAcesso(acesso.get(p.id))}
                    </p>
                  </div>
                </div>
                <div>
                  <Etiqueta cor={COR_PAPEL[p.papel]}>{NOME_PAPEL[p.papel]}</Etiqueta>
                </div>
                <p className="text-sm tabular-nums text-slate-700 lg:text-right">
                  <span className="text-xs text-slate-400 lg:hidden">Clientes: </span>
                  {nClientes.get(p.id) ?? 0}
                </p>
                <p className="text-sm tabular-nums text-slate-700 lg:text-right">
                  <span className="text-xs text-slate-400 lg:hidden">Tarefas abertas: </span>
                  {nAbertas.get(p.id) ?? 0}
                </p>
                <div>{p.ativo ? <Etiqueta cor="verde">Ativo</Etiqueta> : <Etiqueta>Bloqueado</Etiqueta>}</div>
                <ChevronDown className="hidden h-4 w-4 text-slate-400 transition group-open:rotate-180 lg:block" />
              </summary>
              {acoes(p)}
            </details>
          ))}
        </Cartao>

        <Cartao titulo="Acessos dos clientes ao portal" descricao="Cada usuário de cliente vê só as empresas vinculadas a ele" semEspaco>
          {portal.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">Nenhum cliente com acesso ao portal ainda. Crie em “Novo usuário” com o perfil Cliente.</p>}
          {portal.map((p) => (
            <details key={p.id} className="group border-b border-slate-100 last:border-b-0">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3.5 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xs font-bold text-amber-700">{iniciais(p.nome)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{p.nome}</p>
                  <p className="truncate text-xs text-slate-500">
                    {p.email} · {empresasDo(p.id).join(", ") || "sem empresa"}
                  </p>
                </div>
                {p.ativo ? <Etiqueta cor="verde">Ativo</Etiqueta> : <Etiqueta>Bloqueado</Etiqueta>}
                <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
              </summary>
              <form action={vincularEmpresa} className="flex flex-wrap items-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 pt-4">
                <input type="hidden" name="usuario_id" value={p.id} />
                <div className="min-w-64 flex-1">
                  <label className="text-xs font-medium text-slate-600">Vincular outra empresa</label>
                  <Selecao name="cliente_id" defaultValue="" className="h-9">
                    <option value="" disabled>
                      Escolha a empresa
                    </option>
                    {empresas.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.razao_social}
                      </option>
                    ))}
                  </Selecao>
                </div>
                <Botao type="submit" variante="secundario">
                  Vincular
                </Botao>
              </form>
              {acoes(p)}
            </details>
          ))}
        </Cartao>

        <div id="whatsapp" className="scroll-mt-6">
          <Cartao titulo="WhatsApp do escritório" descricao="Número que recebe os arquivos e mensagens enviados pelo portal do cliente">
            <form action={salvarWhatsappEscritorio} className="flex flex-wrap items-center gap-2">
              <Entrada name="whatsapp" defaultValue={(escritorio as { whatsapp: string | null } | null)?.whatsapp ?? ""} placeholder="(86) 99999-9999" className="max-w-56" />
              <Botao type="submit" variante="secundario">
                Salvar
              </Botao>
              {!(escritorio as { whatsapp: string | null } | null)?.whatsapp && <Etiqueta cor="amarelo">Não cadastrado</Etiqueta>}
            </form>
          </Cartao>
        </div>

        <div id="novo" className="scroll-mt-6">
          <Cartao titulo="Novo usuário" descricao="Colaborador, gestor ou cliente do portal. A senha pode ser definida depois.">
            <FormularioUsuario clientes={empresas} podeCriarGestor={perfil.papel === "socio"} />
          </Cartao>
        </div>
      </div>
    </>
  );
}
