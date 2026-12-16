// Gráfico de pizza (rosca) em SVG puro, renderizado no servidor.
// Fatias separadas por 2px da cor de fundo; passar o mouse mostra nome, quantidade e percentual.
export type Fatia = { rotulo: string; valor: number; cor: string };

function arco(cx: number, cy: number, r: number, ini: number, fim: number) {
  const p = (a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const [x1, y1] = p(ini);
  const [x2, y2] = p(fim);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${fim - ini > Math.PI ? 1 : 0} 1 ${x2} ${y2}`;
}

export function Rosca({ fatias, tamanho = 160, centro, legenda = true }: { fatias: Fatia[]; tamanho?: number; centro?: string; legenda?: boolean }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  const r = tamanho / 2 - 14;
  const c = tamanho / 2;
  const visiveis = fatias.filter((f) => f.valor > 0);
  let angulo = 0;
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-5">
      <svg width={tamanho} height={tamanho} viewBox={`0 0 ${tamanho} ${tamanho}`} role="img" aria-label={fatias.map((f) => `${f.rotulo}: ${f.valor}`).join(", ")}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="#e2e8f0" strokeWidth={22} />
        {visiveis.length === 1 ? (
          <circle cx={c} cy={c} r={r} fill="none" stroke={visiveis[0].cor} strokeWidth={22}>
            <title>{`${visiveis[0].rotulo}: ${visiveis[0].valor} (100%)`}</title>
          </circle>
        ) : (
          visiveis.map((f) => {
            const ini = angulo;
            const fim = angulo + (f.valor / total) * Math.PI * 2;
            angulo = fim;
            const folga = Math.min(0.02, (fim - ini) / 4); // separação de ~2px entre fatias
            return (
              <path key={f.rotulo} d={arco(c, c, r, ini + folga, fim - folga)} fill="none" stroke={f.cor} strokeWidth={22} className="transition-opacity hover:opacity-80">
                <title>{`${f.rotulo}: ${f.valor} (${Math.round((f.valor / total) * 100)}%)`}</title>
              </path>
            );
          })
        )}
        <text x={c} y={c - 2} textAnchor="middle" className="fill-slate-900 text-2xl font-semibold">
          {centro ?? total}
        </text>
        <text x={c} y={c + 16} textAnchor="middle" className="fill-slate-500 text-[11px]">
          {centro ? "no prazo" : "tarefas"}
        </text>
      </svg>
      {legenda && (
        <ul className="space-y-1.5 text-sm">
          {fatias.map((f) => (
            <li key={f.rotulo} className="flex items-center gap-2 text-slate-600">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: f.cor }} />
              <span>{f.rotulo}</span>
              <span className="ml-auto pl-3 font-semibold tabular-nums text-slate-900">{f.valor}</span>
              <span className="w-10 text-right text-xs tabular-nums text-slate-400">{total ? `${Math.round((f.valor / total) * 100)}%` : "-"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
