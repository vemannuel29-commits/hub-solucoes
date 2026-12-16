import { Building2, CheckCircle2, ListChecks, ShieldCheck } from "lucide-react";
import { FormularioLogin } from "./formulario";

const DESTAQUES = [
  { icone: ListChecks, texto: "Obrigações e prazos de cada cliente em um só lugar" },
  { icone: Building2, texto: "Portal do cliente com documentos e solicitações" },
  { icone: ShieldCheck, texto: "Acesso por perfil: cada pessoa vê só o que deve" },
];

export default function Login() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-lateral p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-marca-600/30 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-marca-500/20 blur-3xl" />
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-branca.png" alt="Forte Contabilidade" className="h-20 w-auto" />
          <p className="mt-3 text-sm font-medium uppercase tracking-[0.2em] text-marca-100/70">Hub de Soluções</p>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">A rotina do escritório organizada, do prazo ao cliente.</h1>
          <ul className="mt-8 space-y-4">
            {DESTAQUES.map(({ icone: Icone, texto }) => (
              <li key={texto} className="flex items-center gap-3 text-slate-300">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
                  <Icone className="h-[18px] w-[18px] text-marca-500" />
                </span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-slate-500">
          <CheckCircle2 className="h-4 w-4" /> Dados protegidos e acesso individual
        </p>
      </section>

      <section className="flex items-center justify-center bg-white p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Forte Contabilidade" className="h-16 w-auto" />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Entrar</h2>
          <p className="mb-8 mt-1 text-sm text-slate-500">Use o e-mail e a senha enviados pelo escritório.</p>
          <FormularioLogin />
        </div>
      </section>
    </main>
  );
}
