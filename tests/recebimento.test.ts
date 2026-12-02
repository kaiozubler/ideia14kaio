// Recebimento online: formato da chave Asaas da clínica e token do webhook.
// Rodar com: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  erroFormatoChave,
  finalDaChave,
  gerarTokenWebhook,
  mascararDocumento,
  tokensIguais,
} from "../src/lib/recebimento/regras.ts";

const SANDBOX = "$aact_hmlg_000MzkwODA2MWY2OGM3MWRlMDU2NWM3MzJlNzZmNGZhZGY6OmE0";
const PROD = "$aact_prod_000MzkwODA2MWY2OGM3MWRlMDU2NWM3MzJlNzZmNGZhZGY6OmE0";
const ANTIGA = "$aact_YTU5YTE0M2M2N2I4MTliNzk0YTI5N2U5MzdjNWZmNDQ6OjA";

test("aceita chave do ambiente certo e chave antiga sem marcador", () => {
  assert.equal(erroFormatoChave(SANDBOX, "sandbox"), null);
  assert.equal(erroFormatoChave(PROD, "production"), null);
  assert.equal(erroFormatoChave(ANTIGA, "production"), null);
  assert.equal(erroFormatoChave(ANTIGA, "sandbox"), null);
});

test("recusa chave do outro ambiente", () => {
  assert.match(erroFormatoChave(SANDBOX, "production") ?? "", /Sandbox/);
  assert.match(erroFormatoChave(PROD, "sandbox") ?? "", /produção/);
});

test("recusa vazio, espaços e o que não é chave Asaas", () => {
  assert.ok(erroFormatoChave("", "sandbox"));
  assert.ok(erroFormatoChave(SANDBOX + " x", "sandbox"));
  assert.ok(erroFormatoChave("chave-de-outro-servico-" + "x".repeat(20), "production"));
  assert.ok(erroFormatoChave("$aact_curta", "sandbox"));
});

test("só os 4 últimos caracteres da chave vão para a tela", () => {
  assert.equal(finalDaChave(PROD), "OmE0");
});

test("token do webhook: 64 hex, aleatório e dentro do limite do Asaas (32–255)", () => {
  const a = gerarTokenWebhook();
  const b = gerarTokenWebhook();
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, b);
});

test("comparação de token falha fechada", () => {
  const t = gerarTokenWebhook();
  assert.equal(tokensIguais(t, t), true);
  assert.equal(tokensIguais(t, t.slice(0, -1) + (t.endsWith("0") ? "1" : "0")), false);
  assert.equal(tokensIguais(t, t + "0"), false);
  assert.equal(tokensIguais(null, t), false);
  assert.equal(tokensIguais(t, null), false);
  assert.equal(tokensIguais("", ""), false);
});

test("documento da conta aparece mascarado", () => {
  assert.equal(mascararDocumento("123.456.789-01"), "123.•••.•••-01");
  assert.equal(mascararDocumento("12.345.678/0001-90"), "12.•••.•••/0001-90");
  assert.equal(mascararDocumento(null), null);
});
