import { createFileRoute } from "@tanstack/react-router";
import { getUserIdFromRequest } from "@/lib/signature/requestAuth.server";

/**
 * Link de pagamento do paciente (Recebimento online, Fase 2).
 *
 * POST { lancamento_id | agendamento_id, momento, enviar_whatsapp?, automatico? }
 *   Gera (ou reaproveita) a cobrança do lançamento na conta Asaas da clínica
 *   e devolve link da fatura + QR Code PIX; com enviar_whatsapp, manda o link
 *   ao paciente pelo WhatsApp da clínica.
 *
 *   automatico: chamado pelo app ao agendar, na chegada ou ao finalizar. Só
 *   age se a clínica ligou aquele momento em Serviços e pagamentos, nunca
 *   reenvia um link que já foi, e não devolve o link (a enfermagem também
 *   move cards e não lê o Faturamento).
 *
 * Manual: titular e secretária (quem lança cobranças); a enfermagem não.
 * O valor vem sempre do lançamento no banco, nunca do navegador.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CAMPO_AUTO = {
  agendamento: "auto_agendamento",
  chegada: "auto_chegada",
  finalizacao: "auto_finalizacao",
} as const;

async function papelDoUsuario(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: membro, error } = await (supabaseAdmin as any)
    .from("clinica_membros")
    .select("clinica_id,papel")
    .eq("user_id", userId)
    .eq("status", "ativo")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return membro
    ? { clinicaId: membro.clinica_id as string, papel: membro.papel as string }
    : { clinicaId: userId, papel: "medico" };
}

function erro(e: unknown) {
  const nome = e && typeof e === "object" ? (e as { name?: string }).name : null;
  if (nome === "RecebimentoError") {
    const r = e as { codigo: string; message: string; status: number };
    return { status: r.status, error: r.codigo, message: r.message };
  }
  if (e && typeof e === "object" && "codigo" in e) {
    const r = e as { codigo: string; message: string };
    return { status: 400, error: r.codigo, message: r.message };
  }
  const msg = e instanceof Error ? e.message : String(e);
  console.error("[recebimento/cobranca]", msg);
  return { status: 500, error: "erro_interno", message: "Não foi possível concluir agora." };
}

export const Route = createFileRoute("/api/recebimento/cobranca")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await getUserIdFromRequest(request);
        if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
        let body: Record<string, unknown>;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400 });
        }
        const { MOMENTOS } = await import("@/lib/recebimento/regras");
        const momento = (MOMENTOS as readonly string[]).includes(String(body.momento))
          ? (body.momento as (typeof MOMENTOS)[number])
          : "manual";
        const lancamentoId = typeof body.lancamento_id === "string" ? body.lancamento_id : null;
        const agendamentoId = typeof body.agendamento_id === "string" ? body.agendamento_id : null;
        if (
          (lancamentoId && !UUID.test(lancamentoId)) ||
          (agendamentoId && !UUID.test(agendamentoId)) ||
          (!lancamentoId && !agendamentoId)
        ) {
          return Response.json(
            { error: "validacao", message: "Informe a cobrança ou o agendamento." },
            { status: 400 },
          );
        }
        const automatico = body.automatico === true && momento !== "manual";

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const db = supabaseAdmin as any;
        let clinicaId: string;
        try {
          const papel = await papelDoUsuario(userId);
          clinicaId = papel.clinicaId;
          if (!automatico && papel.papel === "enfermeiro") {
            return Response.json(
              { error: "sem_permissao", message: "Cobranças ficam com a recepção e o médico." },
              { status: 403 },
            );
          }
        } catch (e) {
          const r = erro(e);
          return Response.json({ error: r.error, message: r.message }, { status: r.status });
        }

        const { carregarConta, preferenciasDaConta } =
          await import("@/lib/recebimento/conta.server");
        const { gerarCobranca, enviarCobrancaWhatsApp } =
          await import("@/lib/recebimento/cobrancas.server");

        if (automatico) {
          // Momento desligado ou conta não conectada: nada a fazer, sem erro.
          const conta = await carregarConta(db, clinicaId).catch(() => null);
          const campo = CAMPO_AUTO[momento as keyof typeof CAMPO_AUTO];
          if (!conta || conta.status !== "conectado" || !preferenciasDaConta(conta)[campo])
            return Response.json({ ok: true, ignorado: true });
          try {
            const g = await gerarCobranca(db, {
              clinicaId,
              usuarioId: userId,
              lancamentoId,
              agendamentoId,
              momento,
            });
            if (g.cobranca.pago || g.linha.enviado_whatsapp_em)
              return Response.json({ ok: true, ignorado: true });
            await enviarCobrancaWhatsApp(db, {
              clinicaId,
              usuarioId: userId,
              linha: g.linha,
              pacienteNome: g.lancamento.paciente_nome,
            });
            return Response.json({ ok: true, enviado: true });
          } catch (e) {
            const r = erro(e);
            // Automático não trava o fluxo da recepção: volta um aviso.
            if (r.error === "ja_pago") return Response.json({ ok: true, ignorado: true });
            return Response.json({ ok: false, error: r.error, message: r.message });
          }
        }

        try {
          const g = await gerarCobranca(db, {
            clinicaId,
            usuarioId: userId,
            lancamentoId,
            agendamentoId,
            momento,
          });
          let whatsapp: { enviado: boolean; erro?: string; enviado_em?: string } | null = null;
          if (body.enviar_whatsapp === true && !g.cobranca.pago) {
            try {
              const r = await enviarCobrancaWhatsApp(db, {
                clinicaId,
                usuarioId: userId,
                linha: g.linha,
                pacienteNome: g.lancamento.paciente_nome,
              });
              whatsapp = { enviado: true, enviado_em: r.enviado_em };
              g.cobranca.enviado_whatsapp_em = r.enviado_em;
            } catch (e) {
              whatsapp = { enviado: false, erro: erro(e).message };
            }
          }
          return Response.json({
            ok: true,
            cobranca: g.cobranca,
            lancamento_id: g.lancamento.id,
            paciente_nome: g.lancamento.paciente_nome,
            whatsapp,
          });
        } catch (e) {
          const r = erro(e);
          return Response.json({ error: r.error, message: r.message }, { status: r.status });
        }
      },
    },
  },
});
