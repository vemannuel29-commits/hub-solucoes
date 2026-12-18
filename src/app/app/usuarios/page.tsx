import Link from "next/link";
import { alterarEmail, alternarAtivo, definirSenha, vincularEmpresa } from "./actions";
import { FormularioUsuario } from "./formulario";
import { Cartao, Celula, Etiqueta, Selecao, Tabela, Titulo, estiloBotaoLink } from "@/components/ui";
import { exigirGestor } from "@/lib/sessao";
import { NOME_PAPEL, type Cliente, type Perfil } from "@/lib/tipos";

export default async function Usuarios() {
  const { supabase, perfil } = await exigirGestor();
  const [{ data: perfis }, { data: clientes }, { data: vinculos }] = await Promise.all([
    supabase.from("perfis").select("*").order("papel").order("nome"),
    supabase.from("clientes").select("id, razao_social, nome_fantasia").eq("ativo", true).order("razao_social"),
    supabase.from("cliente_usuarios").select("cliente_id, usuario_id"),
  ]);
  const empresas = (clientes ?? []) as Pick<Cliente, "id" | "razao_social" | "nome_fantasia">[];
  const nomeEmpresa = new Map(empresas.map((c) => [c.id, c.nome_fantasia || c.razao_social]));
  const empresasDo = (uid: string) =>
    ((vinculos ?? []) as { cliente_id: string; usuario_id: string }[])
      .filter((v) => v.usuario_id === uid)
      .map((v) => nomeEmpresa.get(v.cliente_id) ?? "-");

  return (
    <>
      <Titulo
        subtitulo="Equipe do escritório e acessos dos clientes ao portal"
        acao={
          <Link href="/app/usuarios/transferir" className={estiloBotaoLink}>
            Transferir carteira
          </Link>
        }
      >
        Usuários
      </Titulo>
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Cartao semEspaco>
          <Tabela cabecalho={["Nome", "E-mail", "Perfil", "Empresas (cliente)", "Situação"]}>
            {((perfis ?? []) as Perfil[]).map((p) => (
              <tr key={p.id}>
                <Celula>{p.nome}</Celula>
                <Celula>
                  <p>{p.email}</p>
                  {(p.papel === "colaborador" || p.papel === "cliente" || perfil.papel === "socio") && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs font-medium text-marca-600">Alterar e-mail</summary>
                      <form action={alterarEmail} className="mt-1 flex items-center gap-1">
                        <input type="hidden" name="id" value={p.id} />
                        <input type="email" name="email" required defaultValue={p.email} className="h-7 w-52 rounded border border-slate-200 px-2 text-xs" />
                        <button className="text-xs font-medium text-marca-600 hover:underline">Salvar</button>
                      </form>
                    </details>
                  )}
                </Celula>
                <Celula>{NOME_PAPEL[p.papel]}</Celula>
                <Celula>
                  {p.papel === "cliente" && (
                    <>
                      <p className="mb-1">{empresasDo(p.id).join(", ") || "-"}</p>
                      <form action={vincularEmpresa} className="flex gap-1">
                        <input type="hidden" name="usuario_id" value={p.id} />
                        <Selecao name="cliente_id" defaultValue="" className="h-8 text-xs">
                          <option value="" disabled>
                            Adicionar empresa
                          </option>
                          {empresas.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nome_fantasia || c.razao_social}
                            </option>
                          ))}
                        </Selecao>
                        <button className="text-xs font-medium text-marca-600 hover:underline">Vincular</button>
                      </form>
                    </>
                  )}
                </Celula>
                <Celula>
                  <form action={alternarAtivo} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="ativo" value={String(p.ativo)} />
                    {p.ativo ? <Etiqueta cor="verde">Ativo</Etiqueta> : <Etiqueta>Bloqueado</Etiqueta>}
                    {p.id !== perfil.id && (
                      <button className="text-xs text-slate-500 hover:underline">{p.ativo ? "Bloquear" : "Reativar"}</button>
                    )}
                  </form>
                  {p.id !== perfil.id && (
                    <form action={definirSenha} className="mt-1 flex items-center gap-1">
                      <input type="hidden" name="id" value={p.id} />
                      <input name="senha" minLength={8} required autoComplete="off" placeholder="Nova senha" className="h-7 w-28 rounded border border-slate-200 px-2 text-xs" />
                      <button className="text-xs font-medium text-marca-600 hover:underline">Definir senha</button>
                    </form>
                  )}
                </Celula>
              </tr>
            ))}
          </Tabela>
        </Cartao>
        <Cartao titulo="Novo usuário">
          <FormularioUsuario clientes={empresas} podeCriarGestor={perfil.papel === "socio"} />
        </Cartao>
      </div>
    </>
  );
}
