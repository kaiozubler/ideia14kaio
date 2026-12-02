import { createFileRoute } from "@tanstack/react-router";
import { getUserIdFromRequest } from "@/lib/signature/requestAuth.server";

/**
 * Cadastro integrado da Meta (Embedded Signup) pelo App do MediCopilot.
 * Tela: Configurações > WhatsApp dos pacientes > Conexão > "Conectar WhatsApp".
 *
 * GET:  dados públicos para abrir a janela da Meta (App ID, Config ID, Solution ID)
 *       ou { disponivel: false } quando o App do MediCopilot não está configurado.
 * POST: { code, waba_id, phone_number_id, business_id?, coexistencia? }
 *       troca o code pelo token da clínica e conclui a conexão (modo 'parceiro').
 */
export const Route = createFileRoute("/api/comunicacao/conexao-meta")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const userId = await getUserIdFromRequest(request);
        if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
        const { configPublica } = await import("@/lib/comunicacao/parceiro.server");
        return Response.json(configPublica());
      },

      POST: async ({ request }) => {
        const userId = await getUserIdFromRequest(request);
        if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
        let body: Record<string, unknown>;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400 });
        }
        const { respostaDeErro } = await import("@/lib/comunicacao/envio.server");
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { concluirCadastro } = await import("@/lib/comunicacao/parceiro.server");
          const r = await concluirCadastro(supabaseAdmin, userId, {
            code: String(body.code || ""),
            waba_id: String(body.waba_id || ""),
            phone_number_id: String(body.phone_number_id || ""),
            business_id: body.business_id ? String(body.business_id) : null,
            coexistencia: body.coexistencia === true,
          });
          return Response.json({ ok: true, ...r });
        } catch (e) {
          return respostaDeErro(e);
        }
      },
    },
  },
});
