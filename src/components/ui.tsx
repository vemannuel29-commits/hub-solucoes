import type { ComponentProps, ReactNode } from "react";

export function Titulo({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold text-slate-900">{children}</h1>
      {acao}
    </div>
  );
}

export function Cartao({ titulo, children, className = "" }: { titulo?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-slate-200 bg-white p-5 ${className}`}>
      {titulo && <h2 className="mb-4 text-base font-semibold text-slate-800">{titulo}</h2>}
      {children}
    </section>
  );
}

export function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-slate-700">{rotulo}</span>
      {children}
    </label>
  );
}

const estiloEntrada =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none";

export function Entrada({ className = "", ...props }: ComponentProps<"input">) {
  return <input {...props} className={`${estiloEntrada} ${className}`} />;
}

export function Selecao({ className = "", ...props }: ComponentProps<"select">) {
  return <select {...props} className={`${estiloEntrada} ${className}`} />;
}

export function AreaTexto({ className = "", ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={`${estiloEntrada} ${className}`} />;
}

export function Botao({
  variante = "primario",
  className = "",
  ...props
}: ComponentProps<"button"> & { variante?: "primario" | "secundario" | "perigo" }) {
  const cores = {
    primario: "bg-blue-700 text-white hover:bg-blue-800 disabled:bg-blue-300",
    secundario: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
    perigo: "bg-red-600 text-white hover:bg-red-700",
  }[variante];
  return <button {...props} className={`rounded-md px-4 py-2 text-sm font-medium ${cores} ${className}`} />;
}

export type CorEtiqueta = "cinza" | "verde" | "amarelo" | "vermelho" | "azul";

export function Etiqueta({ children, cor = "cinza" }: { children: ReactNode; cor?: CorEtiqueta }) {
  const cores = {
    cinza: "bg-slate-100 text-slate-700",
    verde: "bg-green-100 text-green-800",
    amarelo: "bg-amber-100 text-amber-800",
    vermelho: "bg-red-100 text-red-800",
    azul: "bg-blue-100 text-blue-800",
  }[cor];
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${cores}`}>{children}</span>;
}

export function Tabela({ cabecalho, children, vazio }: { cabecalho: string[]; children: ReactNode; vazio?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-slate-500">
          <tr>
            {cabecalho.map((c) => (
              <th key={c} className="px-3 py-2 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
      {vazio && <p className="px-3 py-6 text-center text-sm text-slate-500">Nada por aqui ainda.</p>}
    </div>
  );
}

export function Celula({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={`px-3 py-2 align-top ${className}`}>{children}</td>;
}

export function Aviso({ children, tipo = "erro" }: { children: ReactNode; tipo?: "erro" | "ok" }) {
  const cores = tipo === "erro" ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800";
  return <p className={`mb-4 rounded-md border px-4 py-3 text-sm ${cores}`}>{children}</p>;
}
