-- WHATSAPP DOS PACIENTES: modelos de mensagem padrão do MediCopilot.
-- Na primeira conexão de número da clínica, o servidor cria um modelo por ação
-- do sistema (confirmação, lembrete, documento, chamada, teleconsulta, retorno)
-- e submete todos à análise da Meta (src/lib/comunicacao/modelos-padrao.server.ts).

-- Reserva de execução única: preenchida quando os padrões são enviados;
-- reconectar ou trocar de número não reenvia.
ALTER TABLE public.comunicacao_whatsapp_conexoes ADD COLUMN IF NOT EXISTS modelos_padrao_enviados_em timestamptz;

-- Clínicas que já tinham número conectado antes desta versão não recebem o
-- pacote de surpresa (já montaram os próprios modelos).
UPDATE public.comunicacao_whatsapp_conexoes
SET modelos_padrao_enviados_em = now()
WHERE modelos_padrao_enviados_em IS NULL AND testado_em IS NOT NULL;

-- 'padrao' = criado pelo MediCopilot; 'clinica' = criado/sincronizado pela clínica.
ALTER TABLE public.comunicacao_whatsapp_modelos ADD COLUMN IF NOT EXISTS origem text not null default 'clinica';

ALTER TABLE public.comunicacao_whatsapp_modelos DROP CONSTRAINT IF EXISTS comunicacao_whatsapp_modelos_origem_check;

ALTER TABLE public.comunicacao_whatsapp_modelos ADD CONSTRAINT comunicacao_whatsapp_modelos_origem_check CHECK (origem in ('padrao', 'clinica'));

-- Nova finalidade: link da teleconsulta.
ALTER TABLE public.comunicacao_whatsapp_modelos DROP CONSTRAINT IF EXISTS comunicacao_whatsapp_modelos_finalidade_check;

ALTER TABLE public.comunicacao_whatsapp_modelos ADD CONSTRAINT comunicacao_whatsapp_modelos_finalidade_check CHECK (finalidade in ('geral', 'chamada', 'lembrete_consulta', 'confirmacao_agendamento', 'envio_documento', 'teleconsulta', 'retorno', 'cobranca'));
