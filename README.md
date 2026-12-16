# Hub de Soluções

Sistema do escritório com **área do colaborador** e **área do cliente**, em nuvem.

Primeira entrega (MVP):

- Login único, com perfis **Sócio**, **Gestor**, **Colaborador** e **Cliente**.
- Cadastro de clientes (CNPJ validado, regime, responsável, validade do certificado digital).
- Gestor de tarefas: obrigações recorrentes por regime, geração das tarefas do mês, responsável, prazos, atrasadas.
- Portal do cliente: documentos do escritório, envio de documentos e solicitações.
- Permissões no banco (Row Level Security): cada cliente só vê a própria empresa, e tarefas só a equipe vê.

Tecnologia: Next.js 16 + Supabase (PostgreSQL, login e armazenamento de arquivos).

## Como colocar no ar

### 1. Supabase (banco, login e arquivos)

1. Crie um projeto em [supabase.com](https://supabase.com) (região São Paulo).
2. No **SQL Editor**, rode, nesta ordem:
   - `supabase/migrations/0001_base.sql`
   - `supabase/migrations/0002_obrigacoes_iniciais.sql`
3. Em **Authentication > Providers > Email**, desative "Allow new users to sign up". Os usuários são criados pelo gestor dentro do Hub.
4. Crie o primeiro usuário (você) em **Authentication > Users > Add user**, com e-mail e senha, e depois rode no SQL Editor:

   ```sql
   update perfis set papel = 'socio', nome = 'Seu nome' where email = 'seu@email.com';
   ```

5. Em **Project Settings > API**, copie a URL, a chave `anon` e a chave `service_role`.

### 2. Rodar no computador (opcional)

```bash
cp .env.example .env.local   # preencha as três chaves
npm install
npm run dev                  # abre em http://localhost:3000
```

### 3. Publicar (Vercel)

1. Em [vercel.com](https://vercel.com), importe este repositório.
2. Cadastre as variáveis de `.env.example` em **Settings > Environment Variables**.
3. Publique. Cada alteração enviada ao GitHub atualiza o site.

## Uso

- **Obrigações** (gestor): confira os prazos dos modelos iniciais com a legislação vigente. O sistema não ajusta vencimentos que caem em fim de semana ou feriado.
- **Tarefas > Gerar tarefas do mês** (gestor): cria as tarefas de todos os clientes ativos. Pode rodar de novo sem duplicar.
- **Usuários** (gestor): crie colaboradores e usuários de clientes, com senha provisória. Usuário cliente precisa estar ligado a uma empresa.

## Próximas fases

Financeiro do escritório, WhatsApp nas solicitações, monitoramento fiscal (Serpro Integra Contador), certidões, captura de XML com exportação para o Fortes, e análise de cadastro para a Reforma Tributária.
