-- WHATSAPP DOS PACIENTES: conexão pelo cadastro integrado da Meta (Embedded Signup)
-- A clínica clica em "Conectar WhatsApp" no MediCopilot e confirma o número na
-- janela da Meta. O App é o do MediCopilot (Tech Provider), o token é o token de
-- negócio da clínica gerado pelo cadastro e os webhooks chegam num endpoint único
-- (/api/public/webhooks/whatsapp-parceiro) validado pelo App Secret do MediCopilot.
-- As mensagens são pagas pela linha de crédito da solução conjunta (Multi-Partner
-- Solution), então a clínica não cadastra cartão na Meta.
--
-- modo = 'manual'   App próprio da clínica (fluxo antigo, credenciais coladas na tela)
-- modo = 'parceiro' cadastro integrado pelo App do MediCopilot

ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS modo text not null default 'manual';

ALTER TABLE public.comunicacao_whatsapp_conexoes DROP CONSTRAINT IF EXISTS comunicacao_whatsapp_conexoes_modo_check;

ALTER TABLE public.comunicacao_whatsapp_conexoes ADD CONSTRAINT comunicacao_whatsapp_conexoes_modo_check CHECK (modo in ('manual', 'parceiro'));

-- PIN da verificação em duas etapas definido pelo app ao registrar o número (cifrado)
ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS pin_registro_cifrado text;

-- O webhook único identifica a clínica pela WABA (entry.id)
CREATE INDEX IF NOT EXISTS comunicacao_whatsapp_conexoes_waba_id_idx ON public.comunicacao_whatsapp_conexoes (waba_id);
