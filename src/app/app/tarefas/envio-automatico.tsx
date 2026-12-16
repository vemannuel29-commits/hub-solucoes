"use client";

import type { ComponentProps } from "react";

// Select que envia o formulário assim que muda de valor
export function SelecaoAutomatica(props: ComponentProps<"select">) {
  return (
    <select
      {...props}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 hover:border-slate-300 focus:border-marca-500 focus:outline-none"
    />
  );
}
