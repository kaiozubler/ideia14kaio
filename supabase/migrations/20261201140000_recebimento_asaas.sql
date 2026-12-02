-- RECEBIMENTO ONLINE (Configurações › Serviços e pagamentos › Recebimento online)
-- Cada clínica conecta a PRÓPRIA conta Asaas (chave de API da clínica) para
-- cobrar pacientes por link (PIX/cartão/boleto). O dinheiro cai direto na
-- conta da clínica; a conta Asaas do Zubler (ASAAS_API_KEY, assinaturas) não
-- participa desse fluxo.
--
-- Chave de API e token do webhook ficam cifrados (AES-GCM com
-- SIGNATURE_ENCRYPTION_KEY, src/lib/recebimento/conta.server.ts) e a tabela é
-- só do servidor: o navegador lê o status por /api/recebimento/conta.

CREATE TABLE IF NOT EXISTS public.recebimento_asaas_contas (
  clinica_id uuid primary key references auth.users(id) on delete cascade,
  ambiente text not null default 'sandbox' check (ambiente in ('sandbox', 'production')),
  api_key_cifrada text,
  api_key_final text check (api_key_final is null or length(api_key_final) <= 8),
  -- dados da conta lidos do Asaas na conexão (só exibição)
  conta_nome text,
  conta_cpf_cnpj text,
  conta_email text,
  conta_status text,
  wallet_id text,
  -- webhook cadastrado pelo app na conta da clínica:
  --   /api/public/webhooks/asaas-clinica/<webhook_chave>, header asaas-access-token
  webhook_chave uuid not null default gen_random_uuid(),
  webhook_token_cifrado text,
  asaas_webhook_id text,
  status text not null default 'desconectado' check (status in ('conectado', 'erro', 'desconectado')),
  ultimo_erro text,
  conectado_em timestamptz,
  ultimo_evento_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recebimento_asaas_conectado_completo check (
    status <> 'conectado' or (api_key_cifrada is not null and webhook_token_cifrado is not null and asaas_webhook_id is not null)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS recebimento_asaas_contas_webhook_chave_uidx ON public.recebimento_asaas_contas (webhook_chave);

DROP TRIGGER IF EXISTS trg_recebimento_asaas_contas_updated ON public.recebimento_asaas_contas;

CREATE TRIGGER trg_recebimento_asaas_contas_updated BEFORE UPDATE ON public.recebimento_asaas_contas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

REVOKE ALL ON public.recebimento_asaas_contas FROM anon, authenticated;

GRANT ALL ON public.recebimento_asaas_contas TO service_role;

ALTER TABLE public.recebimento_asaas_contas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recebimento_asaas_contas server only" ON public.recebimento_asaas_contas;

CREATE POLICY "recebimento_asaas_contas server only" ON public.recebimento_asaas_contas FOR ALL TO authenticated USING (false) WITH CHECK (false);

-- Eventos recebidos do webhook da clínica. Entrega do Asaas é "pelo menos
-- uma vez": o id do evento é único por clínica. A Fase 2 (cobranças de
-- pacientes) processa daqui; por ora só guarda e marca ultimo_evento_em.
CREATE TABLE IF NOT EXISTS public.recebimento_asaas_eventos (
  id uuid primary key default gen_random_uuid(),
  clinica_id uuid not null references auth.users(id) on delete cascade,
  evento_id text not null,
  evento text not null,
  payment_id text,
  payload jsonb not null,
  recebido_em timestamptz not null default now(),
  processado_em timestamptz,
  unique (clinica_id, evento_id)
);

CREATE INDEX IF NOT EXISTS recebimento_asaas_eventos_pendentes_idx ON public.recebimento_asaas_eventos (clinica_id, recebido_em) WHERE processado_em IS NULL;

REVOKE ALL ON public.recebimento_asaas_eventos FROM anon, authenticated;

GRANT ALL ON public.recebimento_asaas_eventos TO service_role;

ALTER TABLE public.recebimento_asaas_eventos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recebimento_asaas_eventos server only" ON public.recebimento_asaas_eventos;

CREATE POLICY "recebimento_asaas_eventos server only" ON public.recebimento_asaas_eventos FOR ALL TO authenticated USING (false) WITH CHECK (false);
