import { createFileRoute } from "@tanstack/react-router";

/**
 * Webhook do Asaas da CLÍNICA (Recebimento online).
 *
 * O app cadastra esta URL na conta Asaas de cada clínica ao conectar
 * (src/lib/recebimento/conta.server.ts):
 *   /api/public/webhooks/asaas-clinica/<webhook_chave>
 * A chave identifica a clínica e o header asaas-access-token precisa bater
 * com o token gerado para ELA. Falha fechada: sem token salvo, recusa.
 *
 * Não confundir com /api/asaas/webhook (conta do Zubler, assinaturas do app,
 * ASAAS_WEBHOOK_TOKEN).
 *
 * Guarda o evento (deduplicado pelo id, entrega é "pelo menos uma vez"),
 * marca ultimo_evento_em e aplica o aviso à cobrança gerada pelo app
 * (src/lib/recebimento/cobrancas.server.ts): baixa no lançamento do
 * Faturamento quando pago, reabre em estorno/chargeback.
 */

type EventoAsaas = { id?: unknown; event?: unknown; payment?: { id?: unknown } };

export const Route = createFileRoute("/api/public/webhooks/asaas-clinica/$chave")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { contaDoWebhook } = await import("@/lib/recebimento/conta.server");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const db = supabaseAdmin as any;
        const conta = await contaDoWebhook(
          db,
          params.chave,
          request.headers.get("asaas-access-token"),
        );
        if (!conta) return new Response("Unauthorized", { status: 401 });

        let body: EventoAsaas;
        try {
          body = (await request.json()) as EventoAsaas;
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }
        const eventoId = typeof body.id === "string" ? body.id.slice(0, 120) : null;
        const evento = typeof body.event === "string" ? body.event.slice(0, 80) : null;
        if (!eventoId || !evento) return new Response("Missing event", { status: 400 });
        const paymentId =
          typeof body.payment?.id === "string" ? body.payment.id.slice(0, 120) : null;

        const { error } = await db.from("recebimento_asaas_eventos").upsert(
          {
            clinica_id: conta.clinica_id,
            evento_id: eventoId,
            evento,
            payment_id: paymentId,
            payload: body,
          },
          { onConflict: "clinica_id,evento_id", ignoreDuplicates: true },
        );
        // Erro de banco: 500 faz o Asaas reenviar depois (e pausar a fila só após 15 falhas seguidas).
        if (error) {
          console.error("[asaas-clinica] falha ao gravar evento:", error.message);
          return new Response("Error", { status: 500 });
        }
        await db
          .from("recebimento_asaas_contas")
          .update({ ultimo_evento_em: new Date().toISOString() })
          .eq("clinica_id", conta.clinica_id);

        // Fase 2: baixa/reabertura do lançamento da cobrança gerada pelo app.
        // Idempotente; se falhar, 500 faz o Asaas reenviar o mesmo evento.
        try {
          const { processarEventoCobranca } = await import("@/lib/recebimento/cobrancas.server");
          await processarEventoCobranca(db, conta.clinica_id, evento, body.payment as never);
          await db
            .from("recebimento_asaas_eventos")
            .update({ processado_em: new Date().toISOString() })
            .eq("clinica_id", conta.clinica_id)
            .eq("evento_id", eventoId);
        } catch (e) {
          console.error(
            "[asaas-clinica] falha ao processar evento:",
            e instanceof Error ? e.message : e,
          );
          return new Response("Error", { status: 500 });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
