import { FormularioLogin } from "./formulario";

export default function Login() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold">Hub de Soluções</h1>
        <p className="mb-6 text-sm text-slate-500">Acesso de colaboradores e clientes</p>
        <FormularioLogin />
      </div>
    </main>
  );
}
