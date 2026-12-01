// Validade das receitas no Histórico de receitas (uso contínuo = 6 meses) e a
// regra de aviso ao paciente 10 e 2 dias antes. Rodar com: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

// Script de navegador (sem export): registra-se em globalThis.ReceitasValidade.
await import("../public/receitas-validade.js");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const RV = (globalThis as any).ReceitasValidade;

const receita = (created_at: string, conteudo: Record<string, unknown>) => ({ created_at, conteudo });

test("receita comum vale 30 dias e vence no dia seguinte ao prazo", () => {
  const d = receita("2026-11-01", { documento: "Receituário Médico", modo: "COMUM", validade_dias: 30 });
  assert.equal(RV.validade(d).vencimento, "2026-12-01");
  assert.equal(RV.situacao(d, "2026-12-01").vencida, false);
  assert.equal(RV.situacao(d, "2026-12-02").vencida, true);
});

test("uso contínuo vale 6 meses, só na receita comum", () => {
  const d = receita("2026-08-31", { modo: "COMUM", uso_continuo: true });
  assert.equal(RV.validade(d).vencimento, "2027-02-28");
  assert.equal(RV.validade(d).usoContinuo, true);
  const ce = receita("2026-08-31", { modo: "CE", uso_continuo: true, validade_dias: 30 });
  assert.equal(RV.validade(ce).usoContinuo, false);
  assert.equal(RV.validade(ce).vencimento, "2026-09-30");
});

test("receitas antigas deduzem o tipo pelo título", () => {
  assert.equal(RV.modoDaReceita(receita("2026-01-01", { documento: "Receita de Antimicrobiano" })), "RET_ATM");
  assert.equal(RV.modoDaReceita(receita("2026-01-01", { documento: 'Espelho — Notificação de Receita "B2"' })), "NOTIF_B2");
  assert.equal(RV.modoDaReceita(receita("2026-01-01", { documento: 'Espelho — Notificação de Receita "B"' })), "NOTIF_B");
  assert.equal(RV.validade(receita("2026-01-01", { documento: "Receita de Antimicrobiano" })).vencimento, "2026-01-11");
});

test("avisos de uso contínuo caem 10 e 2 dias antes do vencimento", () => {
  const d = receita("2026-06-15", { modo: "COMUM", uso_continuo: true });
  assert.deepEqual(RV.avisosUsoContinuo(d).map((a: { data: string }) => a.data), ["2026-12-05", "2026-12-13"]);
  assert.equal(RV.avisosDoDia([d], "2026-12-05")[0].diasAntes, 10);
  assert.equal(RV.avisosDoDia([d], "2026-12-06").length, 0);
  assert.equal(RV.avisosUsoContinuo(receita("2026-06-15", { modo: "COMUM" })).length, 0);
});
