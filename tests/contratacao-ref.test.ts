import { test } from "node:test";
import assert from "node:assert/strict";

process.env.SUPABASE_SERVICE_ROLE_KEY ||= "chave-de-teste";
const { referenciaContratacao, idDaReferencia } = await import("../src/lib/contratacao/ref.server.ts");

const id = "3f2b7c1e-8a4d-4c2b-9e1f-0a1b2c3d4e5f";

test("referência assinada devolve o id da contratação", () => {
  assert.equal(idDaReferencia(referenciaContratacao(id)), id);
});

test("id puro ou assinatura de outro id é recusado", () => {
  assert.equal(idDaReferencia(id), null);
  const outra = referenciaContratacao("00000000-0000-4000-8000-000000000000").split(".")[1];
  assert.equal(idDaReferencia(`${id}.${outra}`), null);
});
