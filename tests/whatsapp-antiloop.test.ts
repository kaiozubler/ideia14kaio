import { describe, expect, it } from "vitest";
import {
  LIMITE_10MIN,
  REPETICOES_MAX,
  podeEnviarAviso,
  podeResponder,
} from "../src/lib/whatsapp/antiLoop.server";

type Msg = { wa_from: string; direction: string; content: string; created_at: string };

/** Mock mínimo do client do Supabase só com o que antiLoop.server usa. */
function fakeDb(msgs: Msg[]) {
  return {
    from() {
      const filtros: Array<(m: Msg) => boolean> = [];
      let head = false;
      let limite = Infinity;
      const q: any = {
        select(_c: string, opts?: { head?: boolean }) {
          head = !!opts?.head;
          return q;
        },
        eq(col: keyof Msg, v: string) {
          filtros.push((m) => m[col] === v);
          return q;
        },
        gte(col: keyof Msg, v: string) {
          filtros.push((m) => m[col] >= v);
          return q;
        },
        order() {
          return q;
        },
        limit(n: number) {
          limite = n;
          return q;
        },
        then(resolve: (r: unknown) => void) {
          const res = msgs
            .filter((m) => filtros.every((f) => f(m)))
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .slice(0, limite);
          resolve(head ? { count: res.length, error: null } : { data: res, error: null });
        },
      };
      return q;
    },
  };
}

const TEL = "5511999999999";
function recebidas(n: number, texto: (i: number) => string, intervaloS = 15): Msg[] {
  return Array.from({ length: n }, (_, i) => ({
    wa_from: TEL,
    direction: "inbound",
    content: texto(i),
    created_at: new Date(Date.now() - i * intervaloS * 1000).toISOString(),
  }));
}

describe("anti-loop do WhatsApp", () => {
  it("responde a uma conversa normal", async () => {
    expect(await podeResponder(fakeDb(recebidas(3, (i) => `msg ${i}`, 60)), TEL, "t")).toBe(true);
  });

  it("silencia quem passa do limite em 10 minutos", async () => {
    const db = fakeDb(recebidas(LIMITE_10MIN + 1, (i) => `msg ${i}`));
    expect(await podeResponder(db, TEL, "t")).toBe(false);
  });

  it("silencia texto idêntico repetido (resposta automática)", async () => {
    const db = fakeDb(recebidas(REPETICOES_MAX, () => "Estou ausente no momento."));
    expect(await podeResponder(db, TEL, "t")).toBe(false);
  });

  it("envia aviso de recusa só na primeira mensagem do dia", async () => {
    expect(await podeEnviarAviso(fakeDb(recebidas(1, () => "oi")), TEL, "t")).toBe(true);
    expect(await podeEnviarAviso(fakeDb(recebidas(2, () => "oi")), TEL, "t")).toBe(false);
  });
});
