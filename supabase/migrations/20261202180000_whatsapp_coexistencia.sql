-- WHATSAPP DOS PACIENTES: coexistência com o app WhatsApp Business do celular.
-- O número conectado pelo cadastro integrado continua no celular da recepção.
-- A Meta repassa ao MediCopilot (webhook único do parceiro):
--   smb_message_echoes   mensagens que a recepção envia pelo celular
--   smb_app_state_sync   contatos salvos no app do celular
--   history              até 6 meses de conversas anteriores (se a clínica permitir)
-- A sincronização de contatos e histórico só pode ser pedida nas primeiras 24h
-- depois da conexão (POST /{phone}/smb_app_data).

ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS coexistencia boolean not null default false;

ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS coexistencia_conectada_em timestamptz;

-- pendente: ainda não pedida/aceita; em_andamento: chegando por partes;
-- concluido; recusado: a clínica não quis compartilhar o histórico; erro: o pedido falhou
ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS historico_status text;

ALTER TABLE public.comunicacao_whatsapp_conexoes DROP CONSTRAINT IF EXISTS comunicacao_whatsapp_conexoes_historico_status_check;

ALTER TABLE public.comunicacao_whatsapp_conexoes ADD CONSTRAINT comunicacao_whatsapp_conexoes_historico_status_check CHECK (historico_status is null or historico_status in ('pendente', 'em_andamento', 'concluido', 'recusado', 'erro'));

ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS historico_progresso integer;

ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS historico_erro text;

ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS contatos_sincronizados_em timestamptz;

-- De onde veio a mensagem: 'app' (MediCopilot / webhook normal), 'celular'
-- (enviada pela recepção no app WhatsApp Business) ou 'historico' (importada).
ALTER TABLE public.comunicacao_whatsapp_mensagens ADD COLUMN IF NOT EXISTS origem text not null default 'app';

ALTER TABLE public.comunicacao_whatsapp_mensagens DROP CONSTRAINT IF EXISTS comunicacao_whatsapp_mensagens_origem_check;

ALTER TABLE public.comunicacao_whatsapp_mensagens ADD CONSTRAINT comunicacao_whatsapp_mensagens_origem_check CHECK (origem in ('app', 'celular', 'historico'));

-- Contatos salvos no app WhatsApp Business do celular da clínica.
CREATE TABLE IF NOT EXISTS public.comunicacao_whatsapp_contatos (
  id uuid primary key default gen_random_uuid(),
  id_medico uuid not null references auth.users(id) on delete cascade,
  telefone text not null check (length(telefone) between 8 and 15 and telefone !~ '[^0-9]'),
  nome text,
  origem text not null default 'celular' check (origem in ('celular')),
  atualizado_em timestamptz not null default now(),
  created_at timestamptz not null default now()
);

CREATE UNIQUE INDEX IF NOT EXISTS comunicacao_whatsapp_contatos_telefone_uidx ON public.comunicacao_whatsapp_contatos (id_medico, telefone);

GRANT SELECT ON public.comunicacao_whatsapp_contatos TO authenticated;

GRANT ALL ON public.comunicacao_whatsapp_contatos TO service_role;

ALTER TABLE public.comunicacao_whatsapp_contatos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Medico le seus contatos de WhatsApp" ON public.comunicacao_whatsapp_contatos;

CREATE POLICY "Medico le seus contatos de WhatsApp" ON public.comunicacao_whatsapp_contatos FOR SELECT TO authenticated USING (auth.uid() = id_medico);
