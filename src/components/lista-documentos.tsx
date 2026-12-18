import { alternarVisibilidade, excluirDocumento } from "@/lib/acoes/documentos";
import { RecebimentoCliente } from "@/components/recebimento-cliente";
import { Celula, Etiqueta, Tabela } from "@/components/ui";
import { formatarCompetencia, formatarData } from "@/lib/formato";
import { nomeCategoria, type Documento } from "@/lib/tipos";

export function ListaDocumentos({ documentos, equipe, nomes = {} }: { documentos: Documento[]; equipe: boolean; nomes?: Record<string, string> }) {
  return (
    <Tabela cabecalho={equipe ? ["Documento", "Categoria", "Compet.", "Enviado em", "Portal", "Cliente recebeu", ""] : ["Documento", "Categoria", "Compet.", "Enviado em"]} vazio={documentos.length === 0}>
      {documentos.map((d) => (
        <tr key={d.id}>
          <Celula>
            <a href={`/arquivo/${d.id}`} className="font-medium text-marca-600 hover:underline">
              {d.nome}
            </a>
          </Celula>
          <Celula>{nomeCategoria(d.categoria)}</Celula>
          <Celula>{formatarCompetencia(d.competencia)}</Celula>
          <Celula>{formatarData(d.criado_em)}</Celula>
          {equipe && (
            <>
              <Celula>
                <form action={alternarVisibilidade}>
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="visivel" value={String(d.visivel_cliente)} />
                  <button title="Clique para alternar">
                    {d.visivel_cliente ? <Etiqueta cor="verde">Visível</Etiqueta> : <Etiqueta>Oculto</Etiqueta>}
                  </button>
                </form>
              </Celula>
              <Celula>
                {d.categoria === "enviado_pelo_cliente" ? (
                  <span className="text-xs text-slate-400">Enviado pelo cliente</span>
                ) : (
                  <RecebimentoCliente
                    visivel={d.visivel_cliente}
                    recebidoEm={d.recebido_em}
                    ultimoAcesso={d.ultimo_acesso_em}
                    acessos={d.acessos_cliente}
                    quem={d.recebido_por ? nomes[d.recebido_por] : null}
                  />
                )}
              </Celula>
              <Celula>
                <form action={excluirDocumento}>
                  <input type="hidden" name="id" value={d.id} />
                  <button className="text-xs text-red-600 hover:underline">Excluir</button>
                </form>
              </Celula>
            </>
          )}
        </tr>
      ))}
    </Tabela>
  );
}
