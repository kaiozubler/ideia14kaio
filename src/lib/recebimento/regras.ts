// Regras puras do Recebimento online (conta Asaas da clínica). Sem acesso a
// banco nem rede, para os testes em tests/recebimento.test.ts.

export type AmbienteAsaas = "sandbox" | "production";

export const AMBIENTES: readonly AmbienteAsaas[] = ["sandbox", "production"];

/**
 * Eventos que o webhook da clínica assina no Asaas. A Fase 2 (cobranças de
 * pacientes) usa estes para dar baixa, reabrir ou estornar o lançamento.
 */
export const EVENTOS_WEBHOOK = [
  "PAYMENT_CREATED",
  "PAYMENT_UPDATED",
  "PAYMENT_CONFIRMED",
  "PAYMENT_RECEIVED",
  "PAYMENT_OVERDUE",
  "PAYMENT_DELETED",
  "PAYMENT_RESTORED",
  "PAYMENT_REFUNDED",
  "PAYMENT_PARTIALLY_REFUNDED",
  "PAYMENT_REFUND_IN_PROGRESS",
  "PAYMENT_RECEIVED_IN_CASH_UNDONE",
  "PAYMENT_CHARGEBACK_REQUESTED",
  "PAYMENT_CHARGEBACK_DISPUTE",
  "PAYMENT_AWAITING_CHARGEBACK_REVERSAL",
  "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED",
] as const;

/**
 * Confere o formato da chave de API antes de chamar o Asaas. Chaves atuais
 * trazem o ambiente no prefixo ($aact_prod_ / $aact_hmlg_); chaves antigas
 * só têm $aact_ e passam, ficando a validação real com a chamada ao Asaas.
 * Devolve a mensagem de erro, ou null se o formato serve.
 */
export function erroFormatoChave(chave: string, ambiente: AmbienteAsaas): string | null {
  if (!chave) return "Informe a chave de API do Asaas.";
  if (/\s/.test(chave)) return "A chave de API não pode ter espaços.";
  if (!chave.startsWith("$aact_") || chave.length < 30 || chave.length > 400)
    return "Chave de API inválida: ela começa com $aact_ (Asaas › Integrações › Chaves de API).";
  if (ambiente === "production" && chave.startsWith("$aact_hmlg_"))
    return "Esta é uma chave do Sandbox. Escolha o ambiente Sandbox ou use a chave de produção.";
  if (ambiente === "sandbox" && chave.startsWith("$aact_prod_"))
    return "Esta é uma chave de produção. Escolha o ambiente Produção ou use a chave do Sandbox.";
  return null;
}

/** Últimos caracteres da chave, para a tela mostrar qual está salva. */
export function finalDaChave(chave: string): string {
  return chave.slice(-4);
}

/** Token aleatório (64 hex) que o Asaas devolve no header asaas-access-token. */
export function gerarTokenWebhook(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparação de tamanho fixo que não para no primeiro byte diferente. */
export function tokensIguais(
  esperado: string | null | undefined,
  recebido: string | null | undefined,
): boolean {
  if (!esperado || !recebido) return false;
  const a = new TextEncoder().encode(esperado);
  const b = new TextEncoder().encode(recebido);
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

/** Mascara CPF/CNPJ da conta para exibição (mantém só o começo e o fim). */
export function mascararDocumento(doc: string | null | undefined): string | null {
  const d = (doc || "").replace(/\D/g, "");
  if (d.length === 11) return `${d.slice(0, 3)}.•••.•••-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.•••.•••/${d.slice(8, 12)}-${d.slice(12)}`;
  return d ? "•".repeat(d.length) : null;
}
