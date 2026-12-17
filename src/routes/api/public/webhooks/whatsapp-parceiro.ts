import { createFileRoute } from "@tanstack/react-router";

/**
 * Webhook ÚNICO do App do MediCopilot (Tech Provider) para o canal
 * CLÍNICA ↔ PACIENTE das clínicas conectadas pelo cadastro integrado
 * (comunicacao_whatsapp_conexoes.modo = 'parceiro').
 *
 * Cadastrado uma vez no App do MediCopilot (WhatsApp → Configuração → Webhook)
 * com META_PARCEIRO_VERIFY_TOKEN; o POST é validado com META_PARCEIRO_APP_SECRET.
 * Sem essas variáveis o endpoint recusa tudo. Cada `entry.id` é a WABA da
 * clínica, e os eventos seguem para o mesmo processamento do modo manual.
 *
 * Clínicas em modo manual continuam em /api/public/webhooks/whatsapp-clinica/<chave>.
 */
export const Route = createFileRoute("/api/public/webhooks/whatsapp-parceiro")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const esperado = (process.env.META_PARCEIRO_VERIFY_TOKEN || "").trim();
        const token = url.searchParams.get("hub.verify_token");
        if (!esperado || url.searchParams.get("hub.mode") !== "subscribe" || token !== esperado) {
          return new Response("Forbidden", { status: 403 });
        }
        return new Response(url.searchParams.get("hub.challenge") || "", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        });
      },

      POST: async ({ request }) => {
        const corpo = await request.text();
        const { configParceiro, conexoesDaWaba } =
          await import("@/lib/comunicacao/parceiro.server");
        const cfg = configParceiro();
        if (!cfg) return new Response("Not configured", { status: 401 });
        const { verificarAssinatura, processarEventos } =
          await import("@/lib/comunicacao/webhook.server");
        const ok = await verificarAssinatura(
          cfg.appSecret,
          request.headers.get("x-hub-signature-256"),
          corpo,
        );
        if (!ok) return new Response("Invalid signature", { status: 401 });

        let body: any;
        try {
          body = JSON.parse(corpo);
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }
        if (body?.object !== "whatsapp_business_account") return Response.json({ ok: true });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;
        for (const entry of body.entry || []) {
          const wabaId = String(entry?.id || "");
          if (!/^\d+$/.test(wabaId)) continue;
          try {
            const conexoes = await conexoesDaWaba(db, wabaId);
            for (const c of conexoes) {
              // A clínica removeu o MediCopilot da conta na Meta: o token deixa de valer.
              const removido = (entry.changes || []).some(
                (ch: any) =>
                  ch?.field === "account_update" && ch?.value?.event === "PARTNER_REMOVED",
              );
              if (removido) {
                await db
                  .from("comunicacao_whatsapp_conexoes")
                  .update({
                    status: "desconectado",
                    ultimo_erro:
                      "O acesso do MediCopilot foi removido na conta do WhatsApp da clínica.",
                  })
                  .eq("id_medico", c.id_medico);
                continue;
              }
              await processarEventos(db, c, { entry: [entry] });
            }
          } catch (e) {
            // 200 mesmo assim: um 5xx faria a Meta reentregar por dias.
            console.error("[whatsapp-parceiro] erro ao processar webhook:", e);
          }
        }
        return Response.json({ ok: true });
      },
    },
  },
});
