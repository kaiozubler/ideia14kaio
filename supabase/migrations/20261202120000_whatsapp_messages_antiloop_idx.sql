-- Índice para a trava anti-loop dos webhooks do WhatsApp
-- (src/lib/whatsapp/antiLoop.server.ts), que conta as mensagens recebidas
-- de um remetente em janelas de 10 min / 1 h / 24 h a cada mensagem.
CREATE INDEX IF NOT EXISTS whatsapp_messages_from_dir_created_idx
  ON public.whatsapp_messages (wa_from, direction, created_at DESC);

-- Garante o índice único de idempotência (wa_message_id). Sem ele, o upsert
-- ON CONFLICT (wa_message_id) dos webhooks falha e as mensagens recebidas
-- deixam de ser gravadas — foi o que aconteceu a partir de 25/09/2026 (a
-- primeira versão era um índice PARCIAL, que não casa com o ON CONFLICT).
DROP INDEX IF EXISTS public.whatsapp_messages_wa_message_id_inbound_uidx;
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_messages_wa_message_id_uidx
  ON public.whatsapp_messages (wa_message_id);
