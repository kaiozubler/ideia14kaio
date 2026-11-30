import { createHmac, timingSafeEqual } from "node:crypto";

// A contratação pública não tem conta: quem a criou recebe uma referência
// assinada ("<uuid>.<assinatura>") e só ela permite editar, aplicar cupom ou
// gerar o pagamento. O id puro nunca basta.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function chave(): string {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!k) throw new Error("chave de assinatura indisponível");
  return k;
}

function assinatura(id: string): string {
  return createHmac("sha256", chave()).update(`contratacao:${id.toLowerCase()}`).digest("base64url");
}

export function referenciaContratacao(id: string): string {
  return `${id}.${assinatura(id)}`;
}

/** Devolve o uuid da contratação se a referência for autêntica; senão null. */
export function idDaReferencia(ref: unknown): string | null {
  if (typeof ref !== "string") return null;
  const [id, sig, ...resto] = ref.split(".");
  if (resto.length || !id || !sig || !UUID.test(id)) return null;
  const esperado = Buffer.from(assinatura(id));
  const recebido = Buffer.from(sig);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  return id;
}
