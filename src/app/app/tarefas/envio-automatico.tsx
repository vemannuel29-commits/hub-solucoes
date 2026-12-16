"use client";

import type { ComponentProps } from "react";

// Select que envia o formulário assim que muda de valor
export function SelecaoAutomatica(props: ComponentProps<"select">) {
  return (
    <select
      {...props}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
    />
  );
}
