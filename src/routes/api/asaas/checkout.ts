import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import {
  ambienteAsaas,
  asaasFetch,
  AsaasApiError,
  AsaasNaoConfiguradoError,
} from "@/lib/asaas/client.server";
import { avaliarCupom, type ContratacaoParaCupom } from "@/lib/cupons/contratacao.server";
import {
  primeiraCobrancaEm,
  semCobranca,
  textoDoCupom,
  valorDaCobrancaComCupom,
  type CupomAplicado,
} from "@/lib/cupons/regras";
import {
  PERSONALIZADO,
  PLANOS_BASE,
  erroDaConfiguracao,
  precoMensalNoServidor,
  valorDaCobranca,
} from "@/lib/plans/config";

// Cria um Checkout Asaas (assinatura recorrente no cartão) a partir de uma
// linha já existente em `contratacoes` (ver /api/contratacao). Devolve a URL
// hospedada pelo Asaas pra onde o navegador deve redirecionar o pagador.
//
// A confirmação de pagamento de verdade NUNCA vem daqui — vem do Webhook em
// /api/asaas/webhook (evento CHECKOUT_PAID). O retorno desta rota só serve
// pra montar o link; ver https://docs.asaas.com/docs/checkout-asaas.

const BodySchema = z.object({ contratacaoId: z.string().max(200) });

function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

export const Route = createFileRoute("/api/asaas/checkout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const json = await request.json().catch(() => null);
        const body = BodySchema.safeParse(json);
        if (!body.success) return Response.json({ error: "payload inválido" }, { status: 400 });

        // Só quem criou a contratação tem a referência assinada.
        const { idDaReferencia } = await import("@/lib/contratacao/ref.server");
        const contratacaoId = idDaReferencia(body.data.contratacaoId);
        if (!contratacaoId) return Response.json({ error: "contratação não encontrada" }, { status: 404 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: contratacao, error: erroBusca } = await supabaseAdmin
          .from("contratacoes")
          .select("*")
          .eq("id", contratacaoId)
          .single();

        if (erroBusca || !contratacao) {
          return Response.json({ error: "contratação não encontrada" }, { status: 404 });
        }

        const camposObrigatorios = [
          "nome_clinica",
          "documento",
          "cep",
          "logradouro",
          "numero",
          "bairro",
          "cidade",
          "estado",
          "responsavel_nome",
          "responsavel_email",
          "responsavel_telefone",
        ] as const;
        const faltando = camposObrigatorios.filter((c) => !contratacao[c]);
        if (faltando.length > 0) {
          return Response.json(
            {
              error: `faltam dados da contratação antes de gerar o pagamento: ${faltando.join(", ")}`,
            },
            { status: 400 },
          );
        }

        // Preço sempre recalculado aqui a partir do plano e da configuração gravados
        // (nunca o valor que o navegador possa ter mandado em contratações antigas).
        const ancora = PLANOS_BASE.find((p) => p.id === contratacao.plano);
        if (!ancora) return Response.json({ error: "plano inválido" }, { status: 400 });
        const configContratada = {
          medicos: contratacao.medicos,
          secretarias: contratacao.secretarias,
          copiloto: contratacao.copiloto,
          whatsapp: contratacao.whatsapp,
          video: contratacao.video,
          copilotoAtivo: contratacao.copiloto_ativo,
        };
        const erroConfig = erroDaConfiguracao(ancora, configContratada);
        if (erroConfig) return Response.json({ error: erroConfig }, { status: 400 });
        const valorMensal = precoMensalNoServidor(ancora, configContratada);
        if (valorMensal === null) {
          return Response.json(
            { error: "plano com item sob consulta — fale com nosso time para fechar o valor" },
            { status: 409 },
          );
        }
        const ciclo = contratacao.ciclo === "anual" ? "anual" : "mensal";
        const hoje = new Date().toISOString().slice(0, 10);

        // Cupom: conferido de novo aqui (plano/ciclo podem ter mudado depois de
        // aplicado) e gravado como foto em cupom_aplicado para o webhook.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const db = supabaseAdmin as any;
        let cupom: CupomAplicado | null = null;
        // cupom_id ainda não está no types.ts gerado.
        if ((contratacao as { cupom_id?: string | null }).cupom_id) {
          const av = await avaliarCupom(db, contratacao as unknown as ContratacaoParaCupom);
          if (!av.ok) {
            return Response.json(
              {
                error: `O cupom não vale para esta contratação: ${av.motivo} Remova o cupom para continuar.`,
                cupomInvalido: true,
              },
              { status: 409 },
            );
          }
          cupom = av.cupom;
        }

        // 100% vitalício: não há o que cobrar. Fica como paga e o time ativa pelo CRM.
        if (semCobranca(cupom)) {
          const { error } = await db
            .from("contratacoes")
            .update({
              status: "confirmada",
              pagamento_confirmado_em: new Date().toISOString(),
              preco_mensal_calculado: valorMensal,
              cupom_aplicado: cupom,
            })
            .eq("id", contratacao.id);
          if (error) {
            console.error("[asaas:checkout] erro ao confirmar bonificação:", error.message);
            return Response.json(
              { error: "não foi possível concluir a contratação" },
              { status: 500 },
            );
          }
          return Response.json({ semCobranca: true });
        }

        // Ciclo anual: o Asaas cobra `value` uma vez por ano, então vão os 12 meses
        // com o desconto anual. Com cupom, é o valor da primeira cobrança; o webhook
        // acerta as seguintes (ex.: fim do desconto por N meses).
        const valorCobranca = cupom
          ? valorDaCobrancaComCupom(cupom, valorMensal, ciclo, 0)
          : valorDaCobranca(valorMensal, ciclo);
        const origin = new URL(request.url).origin;

        const nomeItens: Record<string, string> = {
          basic: "Basic",
          pro: "Pro",
          enterprise: "Enterprise",
        };
        const descricaoFranquias = [
          contratacao.copiloto === PERSONALIZADO
            ? "Copiloto personalizado"
            : `Copiloto ${contratacao.copiloto} consultas`,
          ...(contratacao.copiloto_ativo ? ["Copiloto ativo"] : []),
          contratacao.whatsapp === PERSONALIZADO
            ? "WhatsApp personalizado"
            : `WhatsApp ${contratacao.whatsapp} conversas`,
          contratacao.video === PERSONALIZADO
            ? "Vídeo personalizado"
            : contratacao.video
              ? `Vídeo ${contratacao.video} min`
              : "sem vídeo",
        ].join(" · ");

        try {
          const checkout = await asaasFetch<{ id: string }>("/checkouts", {
            method: "POST",
            body: JSON.stringify({
              billingTypes: ["CREDIT_CARD"],
              chargeTypes: ["RECURRENT"],
              minutesToExpire: 60,
              callback: {
                successUrl: `${origin}/contratacao/conclusao`,
                cancelUrl: `${origin}/contratacao/pagamento?asaas=cancelado`,
                expiredUrl: `${origin}/contratacao/pagamento?asaas=expirado`,
              },
              items: [
                {
                  name: `MediCopilot — plano ${nomeItens[contratacao.plano] ?? contratacao.plano}`,
                  description: `${contratacao.medicos} médico(s), ${contratacao.secretarias} usuário(s) de gestão · ${descricaoFranquias}${cupom ? ` · cupom ${cupom.codigo}: ${textoDoCupom(cupom)}` : ""}`,
                  quantity: 1,
                  value: valorCobranca,
                },
              ],
              subscription: {
                cycle: contratacao.ciclo === "anual" ? "YEARLY" : "MONTHLY",
                // Primeira cobrança agora — como já avisamos no passo "Confirme seu
                // plano" —, ou depois do teste grátis / meses bonificados do cupom.
                // As próximas seguem o `cycle` a partir daqui.
                nextDueDate: primeiraCobrancaEm(cupom, hoje),
              },
              customerData: {
                name: String(contratacao.nome_clinica),
                cpfCnpj: somenteDigitos(String(contratacao.documento)),
                email: String(contratacao.responsavel_email),
                phone: somenteDigitos(String(contratacao.responsavel_telefone)),
                address: String(contratacao.logradouro),
                addressNumber: String(contratacao.numero),
                complement: contratacao.complemento || undefined,
                postalCode: somenteDigitos(String(contratacao.cep)),
                province: String(contratacao.bairro),
                // Código IBGE do município (não o nome) — ver cidade_ibge, capturado
                // via ViaCEP no passo "Meus dados". Sem ele o Asaas pode rejeitar ou
                // temos que cair para outro identificador de cidade.
                city: contratacao.cidade_ibge ? Number(contratacao.cidade_ibge) : undefined,
              },
            }),
          });

          await supabaseAdmin
            .from("contratacoes")
            .update({
              asaas_checkout_id: checkout.id,
              preco_mensal_calculado: valorMensal,
              cupom_aplicado: cupom,
            } as never)
            .eq("id", contratacao.id);

          const dominioCheckout =
            ambienteAsaas() === "production"
              ? "https://www.asaas.com"
              : "https://sandbox.asaas.com";
          return Response.json({
            checkoutUrl: `${dominioCheckout}/checkoutSession/show?id=${checkout.id}`,
          });
        } catch (err) {
          if (err instanceof AsaasNaoConfiguradoError) {
            return Response.json({ error: err.message, naoConfigurado: true }, { status: 501 });
          }
          if (err instanceof AsaasApiError) {
            console.error("[asaas:checkout] erro da API Asaas:", err.message);
            return Response.json({ error: err.message }, { status: 502 });
          }
          console.error("[asaas:checkout] erro inesperado:", err);
          return Response.json({ error: "erro inesperado ao gerar o pagamento" }, { status: 500 });
        }
      },
    },
  },
});
