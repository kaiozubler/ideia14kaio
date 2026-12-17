import { createFileRoute } from "@tanstack/react-router";
import { getUserIdFromRequest } from "@/lib/signature/requestAuth.server";

/**
 * Conta Asaas da CLÍNICA para o Recebimento online.
 * Tela: Configurações › Serviços e pagamentos › Recebimento online.
 *
 * GET:    status da conexão (nunca a chave). Titular e equipe veem.
 * POST:   { ambiente, api_key } valida a chave no Asaas, cadastra o webhook
 *         e grava cifrado. Só o titular (conta do médico), nunca a equipe.
 * PATCH:  { auto_agendamento, auto_chegada, auto_finalizacao, vencimento_dias }
 *         quando o link de pagamento sai sozinho para o paciente. Só o titular.
 * DELETE: desconecta (remove o webhook no Asaas e apaga a chave). Só o titular.
 */

const SITE_PUBLICO = "https://medicopilot.lovable.app";

/**
 * URL pública que o Asaas vai chamar. Editor/preview do Lovable exigem login
 * e localhost não é alcançável pelo Asaas, então nesses casos usa o site
 * publicado (mesmo banco).
 */
function baseUrl(request: Request) {
  const env = process.env.PUBLIC_BASE_URL;
  if (env) return env.replace(/\/$/, "");
  const url = new URL(request.url);
  const host = url.hostname;
  const privado =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".lovableproject.com") ||
    host.startsWith("id-preview--") ||
    url.protocol !== "https:";
  return privado ? SITE_PUBLICO : url.origin;
}

async function papelDoUsuario(userId: string): Promise<{ clinicaId: string; titular: boolean }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: membro, error } = await (supabaseAdmin as any)
    .from("clinica_membros")
    .select("clinica_id")
    .eq("user_id", userId)
    .eq("status", "ativo")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return membro
    ? { clinicaId: membro.clinica_id, titular: false }
    : { clinicaId: userId, titular: true };
}

function respostaErro(e: unknown) {
  if (e && typeof e === "object" && (e as { name?: string }).name === "RecebimentoError") {
    const r = e as { codigo: string; message: string; status: number };
    return Response.json({ error: r.codigo, message: r.message }, { status: r.status });
  }
  console.error("[recebimento/conta]", e instanceof Error ? e.message : e);
  return Response.json(
    { error: "erro_interno", message: "Não foi possível concluir agora." },
    { status: 500 },
  );
}

const somenteTitular = () =>
  Response.json(
    {
      error: "somente_titular",
      message: "Só o titular da clínica configura o recebimento online.",
    },
    { status: 403 },
  );

export const Route = createFileRoute("/api/recebimento/conta")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const userId = await getUserIdFromRequest(request);
        if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { carregarConta, contaParaTela } = await import("@/lib/recebimento/conta.server");
          const { clinicaId, titular } = await papelDoUsuario(userId);
          const c = await carregarConta(supabaseAdmin, clinicaId);
          return Response.json({ ...contaParaTela(c), pode_configurar: titular });
        } catch (e) {
          return respostaErro(e);
        }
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
        const { AMBIENTES, erroFormatoChave } = await import("@/lib/recebimento/regras");
        const ambiente = body.ambiente;
        if (typeof ambiente !== "string" || !(AMBIENTES as readonly string[]).includes(ambiente)) {
          return Response.json(
            { error: "validacao", message: "Escolha o ambiente: Sandbox ou Produção." },
            { status: 400 },
          );
        }
        const apiKey = typeof body.api_key === "string" ? body.api_key.trim() : "";
        const erro = erroFormatoChave(apiKey, ambiente as "sandbox" | "production");
        if (erro) return Response.json({ error: "validacao", message: erro }, { status: 400 });

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { titular } = await papelDoUsuario(userId);
          if (!titular) return somenteTitular();
          const { conectarConta, contaParaTela } = await import("@/lib/recebimento/conta.server");
          const { data: u } = await supabaseAdmin.auth.admin.getUserById(userId);
          const c = await conectarConta(supabaseAdmin, {
            clinicaId: userId,
            apiKey,
            ambiente: ambiente as "sandbox" | "production",
            baseUrl: baseUrl(request),
            emailFallback: u?.user?.email ?? null,
          });
          return Response.json({ ...contaParaTela(c), pode_configurar: true });
        } catch (e) {
          return respostaErro(e);
        }
      },

      PATCH: async ({ request }) => {
        const userId = await getUserIdFromRequest(request);
        if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
        let body: Record<string, unknown>;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400 });
        }
        const dias = Number(body.vencimento_dias);
        if (!Number.isInteger(dias) || dias < 0 || dias > 30) {
          return Response.json(
            { error: "validacao", message: "O vencimento deve ficar entre 0 e 30 dias." },
            { status: 400 },
          );
        }
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { titular } = await papelDoUsuario(userId);
          if (!titular) return somenteTitular();
          const { salvarPreferencias, contaParaTela } =
            await import("@/lib/recebimento/conta.server");
          const c = await salvarPreferencias(supabaseAdmin, userId, {
            auto_agendamento: body.auto_agendamento === true,
            auto_chegada: body.auto_chegada === true,
            auto_finalizacao: body.auto_finalizacao === true,
            vencimento_dias: dias,
          });
          return Response.json({ ...contaParaTela(c), pode_configurar: true });
        } catch (e) {
          return respostaErro(e);
        }
      },

      DELETE: async ({ request }) => {
        const userId = await getUserIdFromRequest(request);
        if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { titular } = await papelDoUsuario(userId);
          if (!titular) return somenteTitular();
          const { desconectarConta, contaParaTela } =
            await import("@/lib/recebimento/conta.server");
          const c = await desconectarConta(supabaseAdmin, userId);
          return Response.json({ ...contaParaTela(c), pode_configurar: true });
        } catch (e) {
          return respostaErro(e);
        }
      },
    },
  },
});
