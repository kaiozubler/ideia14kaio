-- Índice para a trava anti-loop dos webhooks do WhatsApp
-- (src/lib/whatsapp/antiLoop.server.ts), que conta as mensagens recebidas
-- de um remetente em janelas de 10 min / 1 h / 24 h a cada mensagem.
CREATE INDEX IF NOT EXISTS whatsapp_messages_from_dir_created_idx
  ON public.whatsapp_messages (wa_from, direction, created_at DESC);
