/**
 * Trava anti-loop dos webhooks do WhatsApp (assistente-medico-webhook.ts e
 * whatsapp-webhook.ts).
 *
 * Por que existe: os dois webhooks respondem automaticamente a quem escreve.
 * Quando do outro lado também há uma resposta automática (outro bot, um
 * "estou ausente", um autoatendimento de empresa), os dois ficam se
 * respondendo indefinidamente. Em 01/12/2026 isso gerou ~6.900 mensagens de
 * serviço num único dia (~R$ 206 cobrados pela Meta). A idempotência por
 * wa_message_id não ajuda, porque cada volta do loop é uma mensagem nova.
 *
 * Regras (contadas sobre as mensagens RECEBIDAS em whatsapp_messages, que os
 * dois webhooks já gravam antes de responder — inclusive a mensagem atual):
 *  1) Limite por remetente: mais de LIMITE_10MIN mensagens em 10 minutos ou
 *     LIMITE_1H em 1 hora → silêncio (não responde e não chama a IA).
 *  2) Repetição: as últimas REPETICOES_MAX mensagens do remetente nos últimos
 *     10 minutos têm exatamente o mesmo texto → é um robô, silêncio.
 *  3) Avisos de recusa (número não cadastrado, sem permissão, agendamento
 *     desativado) são enviados no máximo UMA vez a cada 24h por número.
 */

// deno-lint-ignore no-explicit-any
type Db = any;

const DEZ_MIN_MS = 10 * 60 * 1000;
const UMA_HORA_MS = 60 * 60 * 1000;
const UM_DIA_MS = 24 * 60 * 60 * 1000;

export const LIMITE_10MIN = 20;
export const LIMITE_1H = 80;
export const REPETICOES_MAX = 4;

async function contarRecebidas(db: Db, telefone: string, desdeMs: number): Promise<number> {
  const { count, error } = await db
    .from("whatsapp_messages")
    .select("id", { count: "exact", head: true })
    .eq("wa_from", telefone)
    .eq("direction", "inbound")
    .gte("created_at", new Date(Date.now() - desdeMs).toISOString());
  if (error) throw error;
  return count ?? 0;
}

/**
 * Diz se o webhook pode responder a este remetente agora (regras 1 e 2).
 * Em caso de erro de banco, libera (mantém o comportamento anterior) mas loga.
 */
export async function podeResponder(
  db: Db,
  telefone: string,
  origem: string,
): Promise<boolean> {
  try {
    const em10min = await contarRecebidas(db, telefone, DEZ_MIN_MS);
    if (em10min > LIMITE_10MIN) {
      console.error(
        `[${origem}] ANTI-LOOP: ${em10min} mensagens de ${telefone} em 10 min — silenciando (possível robô).`,
      );
      return false;
    }
    const em1h = await contarRecebidas(db, telefone, UMA_HORA_MS);
    if (em1h > LIMITE_1H) {
      console.error(
        `[${origem}] ANTI-LOOP: ${em1h} mensagens de ${telefone} em 1 h — silenciando (possível robô).`,
      );
      return false;
    }

    const { data: ultimas, error } = await db
      .from("whatsapp_messages")
      .select("content")
      .eq("wa_from", telefone)
      .eq("direction", "inbound")
      .gte("created_at", new Date(Date.now() - DEZ_MIN_MS).toISOString())
      .order("created_at", { ascending: false })
      .limit(REPETICOES_MAX);
    if (error) throw error;
    if (
      Array.isArray(ultimas) &&
      ultimas.length >= REPETICOES_MAX &&
      ultimas.every((m: { content: string | null }) => (m.content || "") === (ultimas[0].content || ""))
    ) {
      console.error(
        `[${origem}] ANTI-LOOP: ${telefone} mandou o mesmo texto ${REPETICOES_MAX}x seguidas — silenciando (resposta automática).`,
      );
      return false;
    }
    return true;
  } catch (e) {
    console.error(`[${origem}] ANTI-LOOP: falha ao consultar histórico, respondendo mesmo assim:`, e);
    return true;
  }
}

/**
 * Avisos de recusa só uma vez a cada 24h por número (regra 3): se já houve
 * outra mensagem recebida desse número nas últimas 24h, ele já foi avisado.
 * Em caso de erro de banco, NÃO avisa — um aviso perdido é inofensivo, um
 * loop de avisos custa caro.
 */
export async function podeEnviarAviso(db: Db, telefone: string, origem: string): Promise<boolean> {
  try {
    const em24h = await contarRecebidas(db, telefone, UM_DIA_MS);
    if (em24h > 1) {
      console.warn(`[${origem}] Aviso já enviado a ${telefone} nas últimas 24h — não repetindo.`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`[${origem}] Falha ao checar avisos anteriores, não enviando aviso:`, e);
    return false;
  }
}
