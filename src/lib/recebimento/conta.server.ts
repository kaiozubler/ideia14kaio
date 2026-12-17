import {
  AsaasApiError,
  AsaasNaoConfiguradoError,
  asaasFetch,
  type ContaAsaas,
} from "@/lib/asaas/client.server";
import { decryptVerifier, encryptVerifier } from "@/lib/signature/PKCEService";

import {
  EVENTOS_WEBHOOK,
  finalDaChave,
  gerarTokenWebhook,
  mascararDocumento,
  tokensIguais,
  type AmbienteAsaas,
} from "./regras";

/**
 * Conta Asaas da CLÍNICA (Recebimento online). Diferente de
 * src/lib/asaas/client.server.ts usado sem credenciais (conta do Zubler,
 * assinaturas do app), aqui cada clínica usa a PRÓPRIA chave, gravada cifrada
 * em recebimento_asaas_contas. Nada deste arquivo deve ler ASAAS_API_KEY.
 *
 * Endpoints do Asaas usados (na conta da clínica):
 *   GET    /myAccount/commercialInfo/   valida a chave e lê nome/CPF-CNPJ
 *   GET    /wallets/                    walletId (split, Fase 4)
 *   POST   /webhooks                    cadastra o webhook com authToken próprio
 *   DELETE /webhooks/{id}               remove ao desconectar/reconectar
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

export type LinhaConta = {
  clinica_id: string;
  ambiente: AmbienteAsaas;
  api_key_cifrada: string | null;
  api_key_final: string | null;
  conta_nome: string | null;
  conta_cpf_cnpj: string | null;
  conta_email: string | null;
  conta_status: string | null;
  wallet_id: string | null;
  webhook_chave: string;
  webhook_token_cifrado: string | null;
  asaas_webhook_id: string | null;
  status: "conectado" | "erro" | "desconectado";
  ultimo_erro: string | null;
  conectado_em: string | null;
  ultimo_evento_em: string | null;
  auto_agendamento?: boolean;
  auto_chegada?: boolean;
  auto_finalizacao?: boolean;
  vencimento_dias?: number;
};

/** Quando o link de pagamento sai sozinho para o paciente (Fase 2). */
export type PreferenciasEnvio = {
  auto_agendamento: boolean;
  auto_chegada: boolean;
  auto_finalizacao: boolean;
  vencimento_dias: number;
};

export function preferenciasDaConta(c: LinhaConta | null): PreferenciasEnvio {
  return {
    auto_agendamento: !!c?.auto_agendamento,
    auto_chegada: !!c?.auto_chegada,
    auto_finalizacao: !!c?.auto_finalizacao,
    vencimento_dias: c?.vencimento_dias ?? 3,
  };
}

/** Grava as preferências de envio (só o titular chama; a conta precisa existir). */
export async function salvarPreferencias(db: Db, clinicaId: string, p: PreferenciasEnvio) {
  const { data, error } = await db
    .from("recebimento_asaas_contas")
    .update(p)
    .eq("clinica_id", clinicaId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data)
    throw new RecebimentoError(
      "sem_conta",
      "Conecte a conta Asaas antes de configurar o envio.",
      409,
    );
  return data as LinhaConta;
}

export class RecebimentoError extends Error {
  constructor(
    public codigo: string,
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "RecebimentoError";
  }
}

function chaveCifragem(): string {
  const key = process.env.SIGNATURE_ENCRYPTION_KEY;
  if (!key || key.length < 16) {
    throw new Error("SIGNATURE_ENCRYPTION_KEY não configurado (mínimo 16 caracteres).");
  }
  return key;
}

async function cifrar(valor: string): Promise<string> {
  return encryptVerifier(valor, chaveCifragem());
}

async function decifrar(valor: string | null | undefined): Promise<string | null> {
  if (!valor) return null;
  try {
    return await decryptVerifier(valor, chaveCifragem());
  } catch (e) {
    console.error(
      "[recebimento] Falha ao decifrar segredo da conta:",
      e instanceof Error ? e.message : e,
    );
    return null;
  }
}

export async function carregarConta(db: Db, clinicaId: string): Promise<LinhaConta | null> {
  const { data, error } = await db
    .from("recebimento_asaas_contas")
    .select("*")
    .eq("clinica_id", clinicaId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as LinhaConta | null) ?? null;
}

/** O que a tela pode ver: nunca a chave nem o token, só o final da chave. */
export function contaParaTela(c: LinhaConta | null) {
  if (!c || c.status === "desconectado")
    return {
      conectado: false as const,
      status: c?.status ?? "desconectado",
      ...preferenciasDaConta(c),
    };
  return {
    ...preferenciasDaConta(c),
    conectado: c.status === "conectado",
    status: c.status,
    ambiente: c.ambiente,
    api_key_final: c.api_key_final,
    conta_nome: c.conta_nome,
    conta_documento: mascararDocumento(c.conta_cpf_cnpj),
    conta_status: c.conta_status,
    ultimo_erro: c.ultimo_erro,
    conectado_em: c.conectado_em,
    ultimo_evento_em: c.ultimo_evento_em,
  };
}

/** Credenciais prontas para cobrar (Fase 2). Lança RecebimentoError se a clínica não conectou. */
export async function credenciaisDaClinica(db: Db, clinicaId: string): Promise<ContaAsaas> {
  const c = await carregarConta(db, clinicaId);
  const apiKey = c?.status === "conectado" ? await decifrar(c.api_key_cifrada) : null;
  if (!c || !apiKey) {
    throw new RecebimentoError(
      "sem_conta",
      "Recebimento online não configurado. Acesse Configurações › Serviços e pagamentos.",
      409,
    );
  }
  return { apiKey, ambiente: c.ambiente };
}

type InfoComercial = {
  name?: string | null;
  companyName?: string | null;
  tradingName?: string | null;
  cpfCnpj?: string | null;
  email?: string | null;
  status?: string | null;
};

function mensagemErroAsaas(e: unknown): RecebimentoError {
  if (e instanceof RecebimentoError) return e;
  if (e instanceof AsaasApiError) {
    if (e.status === 401)
      return new RecebimentoError(
        "chave_invalida",
        "O Asaas recusou a chave de API. Confira a chave e o ambiente (Sandbox/Produção).",
      );
    if (e.status === 403)
      return new RecebimentoError(
        "sem_permissao",
        "A chave não tem permissão para esta operação no Asaas. Gere uma chave com acesso completo.",
      );
    return new RecebimentoError("erro_asaas", `Asaas: ${e.message}`, 502);
  }
  if (e instanceof AsaasNaoConfiguradoError)
    return new RecebimentoError("chave_invalida", "Informe a chave de API do Asaas.");
  if (e instanceof SyntaxError)
    return new RecebimentoError(
      "erro_asaas",
      "Resposta inesperada do Asaas. Confira o ambiente escolhido.",
      502,
    );
  return new RecebimentoError(
    "erro_asaas",
    "Não foi possível falar com o Asaas agora. Tente de novo em instantes.",
    502,
  );
}

async function removerWebhook(conta: ContaAsaas, webhookId: string | null) {
  if (!webhookId) return;
  try {
    await asaasFetch(`/webhooks/${encodeURIComponent(webhookId)}`, { method: "DELETE" }, conta);
  } catch (e) {
    // 404 = já removido no painel; qualquer outra falha não impede desconectar.
    if (!(e instanceof AsaasApiError && e.status === 404))
      console.warn(
        "[recebimento] falha ao remover webhook no Asaas:",
        e instanceof Error ? e.message : e,
      );
  }
}

/**
 * Valida a chave no Asaas, cadastra um webhook novo (URL com chave nova e
 * token novo) e só então grava. Se algo falhar, a conexão anterior fica como
 * estava. Ao trocar de chave/conta, o webhook antigo é removido.
 */
export async function conectarConta(
  db: Db,
  args: {
    clinicaId: string;
    apiKey: string;
    ambiente: AmbienteAsaas;
    baseUrl: string;
    emailFallback: string | null;
  },
) {
  const conta: ContaAsaas = { apiKey: args.apiKey, ambiente: args.ambiente };
  const anterior = await carregarConta(db, args.clinicaId);

  let info: InfoComercial;
  let walletId: string | null = null;
  try {
    info = await asaasFetch<InfoComercial>("/myAccount/commercialInfo/", undefined, conta);
    const wallets = await asaasFetch<{ data?: { id?: string }[] }>("/wallets/", undefined, conta);
    walletId = wallets?.data?.[0]?.id ?? null;
  } catch (e) {
    throw mensagemErroAsaas(e);
  }

  const email = (info.email || args.emailFallback || "").trim();
  if (!email)
    throw new RecebimentoError(
      "sem_email",
      "A conta Asaas não tem e-mail cadastrado; complete o cadastro no Asaas.",
    );

  const webhookChave = crypto.randomUUID();
  const token = gerarTokenWebhook();
  let webhookId: string;
  try {
    const criado = await asaasFetch<{ id?: string }>(
      "/webhooks",
      {
        method: "POST",
        body: JSON.stringify({
          name: "MediCopilot - Recebimento online",
          url: `${args.baseUrl}/api/public/webhooks/asaas-clinica/${webhookChave}`,
          email,
          enabled: true,
          interrupted: false,
          apiVersion: 3,
          authToken: token,
          sendType: "SEQUENTIALLY",
          events: EVENTOS_WEBHOOK,
        }),
      },
      conta,
    );
    if (!criado?.id)
      throw new RecebimentoError("erro_asaas", "O Asaas não devolveu o webhook criado.", 502);
    webhookId = criado.id;
  } catch (e) {
    throw mensagemErroAsaas(e);
  }

  const linha = {
    clinica_id: args.clinicaId,
    ambiente: args.ambiente,
    api_key_cifrada: await cifrar(args.apiKey),
    api_key_final: finalDaChave(args.apiKey),
    conta_nome: info.companyName || info.tradingName || info.name || null,
    conta_cpf_cnpj: info.cpfCnpj || null,
    conta_email: email,
    conta_status: info.status || null,
    wallet_id: walletId,
    webhook_chave: webhookChave,
    webhook_token_cifrado: await cifrar(token),
    asaas_webhook_id: webhookId,
    status: "conectado",
    ultimo_erro: null,
    conectado_em: new Date().toISOString(),
    ultimo_evento_em: null,
  };
  const { error } = await db
    .from("recebimento_asaas_contas")
    .upsert(linha, { onConflict: "clinica_id" });
  if (error) {
    await removerWebhook(conta, webhookId);
    throw new Error(error.message);
  }

  // Webhook da conexão anterior (mesma conta ou outra): sai depois que a nova está salva.
  if (anterior?.asaas_webhook_id) {
    const chaveAntiga = await decifrar(anterior.api_key_cifrada);
    if (chaveAntiga)
      await removerWebhook(
        { apiKey: chaveAntiga, ambiente: anterior.ambiente },
        anterior.asaas_webhook_id,
      );
  }

  return carregarConta(db, args.clinicaId);
}

/** Remove o webhook no Asaas (melhor esforço) e apaga a chave. */
export async function desconectarConta(db: Db, clinicaId: string) {
  const c = await carregarConta(db, clinicaId);
  if (!c) return null;
  const apiKey = await decifrar(c.api_key_cifrada);
  if (apiKey) await removerWebhook({ apiKey, ambiente: c.ambiente }, c.asaas_webhook_id);
  const { error } = await db
    .from("recebimento_asaas_contas")
    .update({
      api_key_cifrada: null,
      api_key_final: null,
      webhook_token_cifrado: null,
      asaas_webhook_id: null,
      wallet_id: null,
      status: "desconectado",
      ultimo_erro: null,
      conectado_em: null,
    })
    .eq("clinica_id", clinicaId);
  if (error) throw new Error(error.message);
  return carregarConta(db, clinicaId);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Clínica dona do webhook, se a chave da URL existe, está conectada e o
 * header asaas-access-token confere com o token dela. Falha fechada: sem
 * token salvo, nada é aceito.
 */
export async function contaDoWebhook(
  db: Db,
  chave: string,
  tokenRecebido: string | null,
): Promise<LinhaConta | null> {
  if (!UUID.test(chave) || !tokenRecebido) return null;
  const { data, error } = await db
    .from("recebimento_asaas_contas")
    .select("*")
    .eq("webhook_chave", chave)
    .maybeSingle();
  if (error || !data) return null;
  const c = data as LinhaConta;
  if (c.status !== "conectado") return null;
  const esperado = await decifrar(c.webhook_token_cifrado);
  return tokensIguais(esperado, tokenRecebido) ? c : null;
}
