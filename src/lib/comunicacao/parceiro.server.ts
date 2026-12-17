import {
  GRAPH_HOST,
  VERSAO_PADRAO,
  ConfiguracaoError,
  MetaApiError,
  carregarConexao,
  cifrar,
  graph,
  lerDadosNumero,
  type ConexaoComSegredos,
} from "./meta.server";

/**
 * Conexão da clínica pelo CADASTRO INTEGRADO da Meta (Embedded Signup), usando
 * o App do MediCopilot como Tech Provider (modo = 'parceiro').
 *
 * - A clínica não cria App, não gera token e não configura webhook: confirma o
 *   número na janela da Meta aberta dentro do MediCopilot.
 * - O token gravado é o token de negócio da clínica, trocado aqui a partir do
 *   `code` do cadastro. Os envios continuam direto na Graph API.
 * - Os webhooks de todas as clínicas chegam em /api/public/webhooks/whatsapp-parceiro,
 *   validados pelo App Secret do MediCopilot.
 * - Com META_PARCEIRO_SOLUTION_ID (solução conjunta com um Solution Partner), a
 *   linha de crédito do parceiro paga as mensagens e a clínica não cadastra cartão.
 *
 * Variáveis de ambiente (servidor):
 *   META_PARCEIRO_APP_ID        App do MediCopilot (Tech Provider)
 *   META_PARCEIRO_APP_SECRET    App Secret desse App (troca do code + assinatura do webhook)
 *   META_PARCEIRO_CONFIG_ID     configuração do "Login do Facebook para Empresas" do cadastro
 *   META_PARCEIRO_VERIFY_TOKEN  verify token do webhook único
 *   META_PARCEIRO_SOLUTION_ID   (opcional) ID da solução conjunta com o Solution Partner
 *   META_PARCEIRO_GRAPH_VERSION (opcional) versão da Graph API, padrão VERSAO_PADRAO
 *
 * Campos do webhook a assinar no App do MediCopilot: messages,
 * message_template_status_update, phone_number_quality_update, account_update
 * e, para a coexistência com o app do celular, smb_message_echoes,
 * smb_app_state_sync e history.
 *
 * Sem App ID, App Secret ou Config ID o cadastro integrado fica indisponível
 * (a tela mostra só o modo manual) e o webhook único recusa tudo.
 */

// deno-lint-ignore no-explicit-any
type Db = any;

export type ConfigParceiro = {
  appId: string;
  appSecret: string;
  configId: string;
  verifyToken: string | null;
  solutionId: string | null;
  graphVersion: string;
};

const soDigitos = (v: unknown) => (typeof v === "string" ? v.replace(/\D/g, "") : "");

export function configParceiro(): ConfigParceiro | null {
  const appId = soDigitos(process.env.META_PARCEIRO_APP_ID);
  const appSecret = (process.env.META_PARCEIRO_APP_SECRET || "").trim();
  const configId = soDigitos(process.env.META_PARCEIRO_CONFIG_ID);
  if (!appId || !appSecret || !configId) return null;
  const versao = (process.env.META_PARCEIRO_GRAPH_VERSION || "").trim();
  return {
    appId,
    appSecret,
    configId,
    verifyToken: (process.env.META_PARCEIRO_VERIFY_TOKEN || "").trim() || null,
    solutionId: soDigitos(process.env.META_PARCEIRO_SOLUTION_ID) || null,
    graphVersion: /^v\d{2}\.\d$/.test(versao) ? versao : VERSAO_PADRAO,
  };
}

/** Dados públicos que o navegador precisa para abrir a janela do cadastro. */
export function configPublica() {
  const cfg = configParceiro();
  if (!cfg) return { disponivel: false as const };
  return {
    disponivel: true as const,
    app_id: cfg.appId,
    config_id: cfg.configId,
    solution_id: cfg.solutionId,
    graph_api_version: cfg.graphVersion,
    // Sem solução conjunta a Meta cobra a clínica direto (ela teria de cadastrar cartão).
    pagamento_centralizado: !!cfg.solutionId,
  };
}

/** Troca o `code` do cadastro integrado pelo token de negócio da clínica. */
async function trocarCodigo(cfg: ConfigParceiro, code: string): Promise<string> {
  const url = new URL(`${GRAPH_HOST}/${cfg.graphVersion}/oauth/access_token`);
  url.searchParams.set("client_id", cfg.appId);
  url.searchParams.set("client_secret", cfg.appSecret);
  url.searchParams.set("code", code);
  let res: Response;
  try {
    res = await fetch(url, { method: "GET" });
  } catch (e) {
    throw new MetaApiError(
      "Falha de rede ao falar com a Meta.",
      502,
      undefined,
      undefined,
      String(e),
    );
  }
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || json?.error || !json?.access_token) {
    const err = json?.error || {};
    throw new MetaApiError(
      "A Meta não aceitou a autorização. Abra a janela de conexão de novo e conclua todas as etapas.",
      res.status >= 400 ? res.status : 502,
      err.code,
      err.error_subcode,
      err.message,
    );
  }
  return String(json.access_token);
}

function pinAleatorio(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 1_000_000).padStart(6, "0");
}

export type PedidoConexao = {
  code: string;
  waba_id: string;
  phone_number_id: string;
  business_id?: string | null;
  /** Número que continua no app WhatsApp Business do celular (coexistência): não se registra. */
  coexistencia?: boolean;
};

/**
 * Conclui o cadastro integrado: troca o code, confere que o número pertence à
 * WABA autorizada, assina o App do MediCopilot na WABA, registra o número e
 * grava a conexão como 'conectado'. Devolve avisos que não impedem o uso.
 */
export async function concluirCadastro(db: Db, idMedico: string, p: PedidoConexao) {
  const cfg = configParceiro();
  if (!cfg) {
    throw new ConfiguracaoError(
      "parceiro_indisponivel",
      "A conexão pelo MediCopilot ainda não está habilitada. Use a conexão manual.",
    );
  }
  const wabaId = soDigitos(p.waba_id);
  const phoneId = soDigitos(p.phone_number_id);
  const code = typeof p.code === "string" ? p.code.trim() : "";
  if (!code || !wabaId || !phoneId) {
    throw new ConfiguracaoError(
      "cadastro_incompleto",
      "A janela da Meta não devolveu a conta e o número. Conclua todas as etapas e tente de novo.",
    );
  }

  const token = await trocarCodigo(cfg, code);
  const atual = await carregarConexao(db, idMedico);
  const c: ConexaoComSegredos = {
    ...(atual ?? ({} as ConexaoComSegredos)),
    id_medico: idMedico,
    waba_id: wabaId,
    phone_number_id: phoneId,
    graph_api_version: cfg.graphVersion,
    accessToken: token,
    appSecret: null,
  };

  // waba_id e phone_number_id vêm do navegador: só valem se o token recém-gerado
  // enxerga a WABA e o número é dela.
  const numeros = await graph<{ data?: { id: string }[] }>(c, `${wabaId}/phone_numbers?fields=id`);
  if (!(numeros?.data || []).some((n) => n.id === phoneId)) {
    throw new ConfiguracaoError(
      "numero_fora_da_conta",
      "O número escolhido não pertence à conta do WhatsApp autorizada.",
    );
  }

  const { data: dono } = await db
    .from("comunicacao_whatsapp_conexoes")
    .select("id_medico")
    .eq("phone_number_id", phoneId)
    .neq("id_medico", idMedico)
    .maybeSingle();
  if (dono) {
    throw new ConfiguracaoError(
      "numero_em_uso",
      "Este número já está conectado a outra conta do MediCopilot.",
    );
  }

  const avisos: string[] = [];
  await graph(c, `${wabaId}/subscribed_apps`, { method: "POST" });

  let pinCifrado: string | null = atual?.pin_registro_cifrado ?? null;
  if (!p.coexistencia) {
    const pin = pinAleatorio();
    try {
      await graph(c, `${phoneId}/register`, {
        method: "POST",
        body: { messaging_product: "whatsapp", pin },
      });
      pinCifrado = await cifrar(pin);
    } catch (e) {
      // Número que já tem PIN de duas etapas definido recusa outro PIN.
      avisos.push(
        "O número não foi registrado automaticamente" +
          (e instanceof Error ? `: ${e.message}` : ".") +
          ' Se o envio falhar, use "Registrar número (PIN)".',
      );
    }
  }

  const dados = await lerDadosNumero(c);
  const agora = new Date().toISOString();
  const linha = {
    id_medico: idMedico,
    modo: "parceiro",
    meta_app_id: cfg.appId,
    meta_business_id: soDigitos(p.business_id) || null,
    waba_id: wabaId,
    phone_number_id: phoneId,
    graph_api_version: cfg.graphVersion,
    access_token_cifrado: await cifrar(token),
    app_secret_cifrado: null,
    pin_registro_cifrado: pinCifrado,
    numero_exibicao: dados.numero_exibicao,
    nome_verificado: dados.nome_verificado,
    nome_waba: dados.nome_waba,
    quality_rating: dados.quality_rating,
    messaging_limit_tier: dados.messaging_limit_tier,
    status: "conectado",
    ultimo_erro: null,
    testado_em: agora,
    webhook_assinado_em: agora,
    // O webhook único é verificado uma vez no App do MediCopilot, não por clínica.
    webhook_verificado_em: agora,
    coexistencia: !!p.coexistencia,
    coexistencia_conectada_em: p.coexistencia ? agora : null,
    historico_status: p.coexistencia ? "pendente" : null,
    historico_progresso: null,
    historico_erro: null,
    contatos_sincronizados_em: null,
  };
  const { error } = await db
    .from("comunicacao_whatsapp_conexoes")
    .upsert(linha, { onConflict: "id_medico" });
  if (error) throw new Error(error.message);

  if (p.coexistencia) {
    const r = await solicitarSincronizacaoCelular(db, { ...c, coexistencia_conectada_em: agora });
    if (r.erro) avisos.push(r.erro);
  }

  // Primeiro número da clínica: submete os modelos padrão para aprovação.
  const { enviarModelosPadraoNaPrimeiraConexao, avisoModelosPadrao } =
    await import("./modelos-padrao.server");
  const padrao = await enviarModelosPadraoNaPrimeiraConexao(db, {
    ...c,
    meta_app_id: cfg.appId,
    status: "conectado",
  }).catch((e) => {
    console.error("[comunicacao/parceiro] modelos padrão:", e);
    return null;
  });
  const aviso = avisoModelosPadrao(padrao);
  if (aviso) avisos.push(aviso);
  return { ...dados, avisos, modelos_padrao: padrao };
}

/** Prazo da Meta para pedir contatos e histórico depois da conexão em coexistência. */
export const PRAZO_SINCRONIZACAO_MS = 24 * 60 * 60 * 1000;

/**
 * Coexistência: pede à Meta os contatos do app WhatsApp Business do celular
 * (smb_app_state_sync) e o histórico de conversas (history). Os dados chegam
 * depois, por partes, no webhook do parceiro. A Meta só aceita o pedido nas
 * primeiras 24h após a conexão e uma vez por tipo; um tipo já pedido não
 * impede o outro.
 */
export async function solicitarSincronizacaoCelular(
  db: Db,
  c: ConexaoComSegredos,
): Promise<{ erro: string | null }> {
  const inicio = c.coexistencia_conectada_em ? Date.parse(c.coexistencia_conectada_em) : NaN;
  if (!Number.isFinite(inicio) || Date.now() - inicio > PRAZO_SINCRONIZACAO_MS) {
    return {
      erro:
        "O prazo de 24 horas da Meta para importar contatos e conversas do celular já passou. " +
        "As mensagens novas continuam chegando normalmente.",
    };
  }
  const falhas: string[] = [];
  for (const tipo of ["smb_app_state_sync", "history"] as const) {
    try {
      await graph(c, `${c.phone_number_id}/smb_app_data`, {
        method: "POST",
        body: { messaging_product: "whatsapp", sync_type: tipo },
      });
    } catch (e) {
      falhas.push(
        (tipo === "history" ? "conversas" : "contatos") +
          (e instanceof Error ? `: ${e.message}` : ""),
      );
    }
  }
  const historicoFalhou = falhas.some((f) => f.startsWith("conversas"));
  await db
    .from("comunicacao_whatsapp_conexoes")
    .update({
      historico_status: historicoFalhou ? "erro" : "em_andamento",
      historico_erro: falhas.length ? falhas.join(" · ") : null,
    })
    .eq("id_medico", c.id_medico);
  return {
    erro: falhas.length
      ? "Não foi possível pedir a importação do celular (" +
        falhas.join("; ") +
        '). Tente de novo em "Importar do celular" nas próximas 24 horas.'
      : null,
  };
}

/** Clínicas em modo parceiro ligadas a uma WABA (entry.id do webhook). */
export async function conexoesDaWaba(db: Db, wabaId: string): Promise<ConexaoComSegredos[]> {
  const { data, error } = await db
    .from("comunicacao_whatsapp_conexoes")
    .select("id_medico")
    .eq("modo", "parceiro")
    .eq("waba_id", wabaId);
  if (error) throw new Error(error.message);
  const lista: ConexaoComSegredos[] = [];
  for (const r of data || []) {
    const c = await carregarConexao(db, r.id_medico);
    if (c) lista.push(c);
  }
  return lista;
}
