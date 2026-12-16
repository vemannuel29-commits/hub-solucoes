import "server-only";
import { createClient } from "@supabase/supabase-js";

// Cliente com a chave de serviço. Usar só em ações já validadas como de gestor.
export function criarClienteAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
