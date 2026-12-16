import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function Titulo({ children, subtitulo, acao }: { children: ReactNode; subtitulo?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">{children}</h1>
        {subtitulo && <p className="mt-1 text-sm text-slate-500">{subtitulo}</p>}
      </div>
      {acao}
    </div>
  );
}

export function Cartao({
  titulo,
  descricao,
  acao,
  children,
  className = "",
  semEspaco = false,
}: {
  titulo?: string;
  descricao?: string;
  acao?: ReactNode;
  children: ReactNode;
  className?: string;
  semEspaco?: boolean;
}) {
  return (
    <section className={`rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${className}`}>
      {titulo && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">{titulo}</h2>
            {descricao && <p className="mt-0.5 text-xs text-slate-500">{descricao}</p>}
          </div>
          {acao}
        </header>
      )}
      <div className={semEspaco ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function Indicador({
  rotulo,
  valor,
  icone: Icone,
  tom = "marca",
  detalhe,
}: {
  rotulo: string;
  valor: ReactNode;
  icone: LucideIcon;
  tom?: "marca" | "vermelho" | "ambar" | "verde";
  detalhe?: string;
}) {
  const tons = {
    marca: "bg-marca-50 text-marca-600",
    vermelho: "bg-red-50 text-red-600",
    ambar: "bg-amber-50 text-amber-600",
    verde: "bg-emerald-50 text-emerald-600",
  }[tom];
  return (
    <div className="flex items-start justify-between rounded-xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:border-marca-500/40 hover:shadow-md">
      <div>
        <p className="text-[13px] font-medium text-slate-500">{rotulo}</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{valor}</p>
        {detalhe && <p className="mt-1 text-xs text-slate-400">{detalhe}</p>}
      </div>
      <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${tons}`}>
        <Icone className="h-5 w-5" strokeWidth={2} />
      </span>
    </div>
  );
}

export function Campo({ rotulo, children, ajuda }: { rotulo: string; children: ReactNode; ajuda?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-[13px] font-medium text-slate-700">{rotulo}</span>
      {children}
      {ajuda && <span className="text-xs text-slate-400">{ajuda}</span>}
    </label>
  );
}

const estiloEntrada =
  "h-10 min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-[0_1px_2px_rgba(16,24,40,0.04)] placeholder:text-slate-400 focus:border-marca-500 focus:outline-none focus:ring-4 focus:ring-marca-100 disabled:bg-slate-50";

export function Entrada({ className = "", ...props }: ComponentProps<"input">) {
  const arquivo = props.type === "file";
  return (
    <input
      {...props}
      className={`${arquivo ? "rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-marca-600 file:px-3 file:py-1.5 file:text-white" : estiloEntrada} ${className}`}
    />
  );
}

export function Selecao({ className = "", ...props }: ComponentProps<"select">) {
  return <select {...props} className={`${estiloEntrada} pr-8 ${className}`} />;
}

export function AreaTexto({ className = "", ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={`${estiloEntrada} h-auto py-2 ${className}`} />;
}

export function Botao({
  variante = "primario",
  className = "",
  ...props
}: ComponentProps<"button"> & { variante?: "primario" | "secundario" | "perigo" }) {
  const cores = {
    primario: "bg-marca-600 text-white shadow-sm hover:bg-marca-700 disabled:bg-marca-500/50",
    secundario: "border border-slate-300 bg-white text-slate-700 shadow-sm hover:bg-slate-50",
    perigo: "bg-red-600 text-white hover:bg-red-700",
  }[variante];
  return (
    <button
      {...props}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition ${cores} ${className}`}
    />
  );
}

export const estiloBotaoLink =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-marca-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-marca-700";

export type CorEtiqueta = "cinza" | "verde" | "amarelo" | "vermelho" | "azul";

export function Etiqueta({ children, cor = "cinza" }: { children: ReactNode; cor?: CorEtiqueta }) {
  const cores = {
    cinza: "bg-slate-100 text-slate-600 ring-slate-500/10",
    verde: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    amarelo: "bg-amber-50 text-amber-700 ring-amber-600/20",
    vermelho: "bg-red-50 text-red-700 ring-red-600/20",
    azul: "bg-marca-50 text-marca-700 ring-marca-600/20",
  }[cor];
  const ponto = {
    cinza: "bg-slate-400",
    verde: "bg-emerald-500",
    amarelo: "bg-amber-500",
    vermelho: "bg-red-500",
    azul: "bg-marca-500",
  }[cor];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cores}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ponto}`} />
      {children}
    </span>
  );
}

export function Tabela({ cabecalho, children, vazio }: { cabecalho: string[]; children: ReactNode; vazio?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80">
            {cabecalho.map((c, i) => (
              <th key={`${c}-${i}`} className="whitespace-nowrap px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 [&>tr:hover]:bg-slate-50/60">{children}</tbody>
      </table>
      {vazio && (
        <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
          <p className="text-sm font-medium text-slate-600">Nada por aqui ainda</p>
          <p className="text-xs text-slate-400">Quando houver registros, eles aparecem nesta lista.</p>
        </div>
      )}
    </div>
  );
}

export function Celula({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-middle text-slate-700 ${className}`}>{children}</td>;
}

export function Aviso({ children, tipo = "erro" }: { children: ReactNode; tipo?: "erro" | "ok" }) {
  const cores = tipo === "erro" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800";
  return <p className={`mb-4 rounded-lg border px-4 py-3 text-sm ${cores}`}>{children}</p>;
}
