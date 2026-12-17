import { AsaasApiError, asaasFetch, type ContaAsaas } from "@/lib/asaas/client.server";
import { ConfiguracaoError } from "@/lib/comunicacao/meta.server";

import {
  carregarConta,
  credenciaisDaClinica,
  RecebimentoError,
  type LinhaConta,
} from "./conta.server";
import {
  STATUS_DO_EVENTO,
  STATUS_ENCERRADO,
  STATUS_PAGO,
  celularParaAsaas,
  dataVencimento,
  documentoValido,
  formatarReais,
  meioDePagamento,
  type Momento,
} from "./regras";

/**
 * Cobranças de PACIENTES na conta Asaas da clínica (Recebimento online, Fase 2).
 *
 * Cada cobrança nasce de um lançamento de receita do Faturamento
 * (lancamentos_financeiros, o livro único): o valor é sempre o do lançamento,
 * nunca o que o navegador manda. O Asaas devolve o link da fatura (o
 * paciente escolhe PIX, cartão ou boleto) e o QR Code PIX; o webhook da
 * clínica dá a baixa no lançamento (processarEventoCobranca).
 *
 * Endpoints do Asaas usados (na conta da clínica):
 *   GET    /customers?cpfCnpj=        reaproveita o cliente já cadastrado
 *   POST   /customers                 cadastra o paciente (nome + CPF)
 *   POST   /payments                  cria a cobrança (billingType UNDEFINED)
 *   GET    /payments/{id}/pixQrCode   QR Code e PIX copia e cola
 *   DELETE /payments/{id}             substitui a cobrança quando o valor muda
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

export type LinhaCobranca = {
  id: string;
  clinica_id: string;
  lancamento_id: string | null;
  paciente_id: string | null;
  agendamento_id: string | null;
  ambiente: "sandbox" | "production";
  asaas_payment_id: string;
  asaas_customer_id: string;
  valor: number | string;
  vencimento: string;
  status: string;
  forma_pagamento: string | null;
  invoice_url: string;
  pix_copia_cola: string | null;
  pago_em: string | null;
  momento: Momento;
  enviado_whatsapp_em: string | null;
  created_at: string;
};

type Lancamento = {
  id: string;
  user_id: string;
  valor: number | string;
  pago: boolean;
  descricao: string | null;
  paciente_id: string | null;
  paciente_nome: string | null;
  agendamento_id: string | null;
};

type Pix = { imagem: string; copia_cola: string } | null;

const COLS_LANC = "id,user_id,valor,pago,descricao,paciente_id,paciente_nome,agendamento_id";

function hojeBrasilia() {
  return dataVencimento(0);
}

function erroAsaas(e: unknown): RecebimentoError {
  if (e instanceof RecebimentoError) return e;
  if (e instanceof AsaasApiError) {
    if (e.status === 401)
      return new RecebimentoError(
        "chave_invalida",
        "O Asaas recusou a chave da clínica. O titular precisa reconectar a conta em Configurações › Serviços e pagamentos.",
        409,
      );
    return new RecebimentoError("erro_asaas", `Asaas: ${e.message}`, 502);
  }
  console.error("[recebimento/cobranca]", e instanceof Error ? e.message : e);
  return new RecebimentoError(
    "erro_asaas",
    "Não foi possível falar com o Asaas agora. Tente de novo em instantes.",
    502,
  );
}

// ---------------------------------------------------------------------------
// Lançamento que a cobrança vai receber
// ---------------------------------------------------------------------------

async function lancamentoPorId(db: Db, clinicaId: string, id: string): Promise<Lancamento> {
  const { data, error } = await db
    .from("lancamentos_financeiros")
    .select(COLS_LANC)
    .eq("id", id)
    .eq("user_id", clinicaId)
    .eq("tipo", "Receita")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new RecebimentoError("sem_lancamento", "Cobrança não encontrada.", 404);
  return data as Lancamento;
}

/**
 * Ao agendar ainda não há card: usa o lançamento do card (se já existir), o
 * lançamento já criado para este agendamento, ou lança o produto padrão
 * ligado ao agendamento (o card que nascer depois reaproveita esse lançamento,
 * trigger atendimento_fluxo_cobranca_padrao).
 */
async function lancamentoDoAgendamento(
  db: Db,
  clinicaId: string,
  agendamentoId: string,
): Promise<Lancamento> {
  const { data: ag, error } = await db
    .from("agendamentos")
    .select("id,paciente_id,paciente_nome,medico_nome,especialidade,status")
    .eq("id", agendamentoId)
    .eq("id_medico", clinicaId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!ag) throw new RecebimentoError("sem_agendamento", "Agendamento não encontrado.", 404);
  if (["cancelado", "cancelada", "faltou", "reagendado"].includes(String(ag.status || "")))
    throw new RecebimentoError("agendamento_inativo", "Este agendamento não está ativo.", 409);

  const { data: fluxo } = await db
    .from("atendimento_fluxo")
    .select("lancamento_id")
    .eq("agendamento_id", agendamentoId)
    .eq("id_medico", clinicaId)
    .maybeSingle();
  if (fluxo?.lancamento_id) return lancamentoPorId(db, clinicaId, fluxo.lancamento_id);

  const { data: existente } = await db
    .from("lancamentos_financeiros")
    .select(COLS_LANC)
    .eq("agendamento_id", agendamentoId)
    .eq("user_id", clinicaId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existente) return existente as Lancamento;

  const { data: produto } = await db
    .from("servicos_produtos")
    .select("id,nome,valor")
    .eq("user_id", clinicaId)
    .eq("padrao", true)
    .eq("ativo", true)
    .maybeSingle();
  if (!produto)
    throw new RecebimentoError(
      "sem_valor",
      "Defina um produto padrão em Configurações › Serviços e pagamentos para cobrar no agendamento, ou lance a cobrança pelo atendimento.",
      409,
    );
  const hoje = hojeBrasilia();
  const { data: novo, error: insErr } = await db
    .from("lancamentos_financeiros")
    .insert({
      user_id: clinicaId,
      tipo: "Receita",
      origem: "consulta",
      natureza: "Consulta",
      descricao: `${produto.nome} — ${ag.paciente_nome || "Paciente"}`,
      paciente_id: ag.paciente_id,
      paciente_nome: ag.paciente_nome,
      medico: ag.medico_nome || null,
      especialidade: ag.especialidade || null,
      data: hoje,
      vencimento: hoje,
      valor: produto.valor,
      valor_bruto: produto.valor,
      desconto: 0,
      produto_id: produto.id,
      pago: false,
      status: "A receber",
      etiqueta: "A receber",
      agendamento_id: agendamentoId,
    })
    .select(COLS_LANC)
    .single();
  if (insErr) throw new Error(insErr.message);
  return novo as Lancamento;
}

// ---------------------------------------------------------------------------
// Cliente do Asaas (paciente)
// ---------------------------------------------------------------------------

async function clienteDoPaciente(
  db: Db,
  conta: ContaAsaas,
  linhaConta: LinhaConta,
  pacienteId: string,
): Promise<string> {
  const chave = {
    clinica_id: linhaConta.clinica_id,
    ambiente: conta.ambiente,
    conta_cpf_cnpj: linhaConta.conta_cpf_cnpj || "",
    paciente_id: pacienteId,
  };
  const { data: salvo } = await db
    .from("recebimento_asaas_clientes")
    .select("asaas_customer_id")
    .match(chave)
    .maybeSingle();
  if (salvo?.asaas_customer_id) return salvo.asaas_customer_id;

  const { data: pac, error } = await db
    .from("pacientes")
    .select("paciente_id,name,cpf,email,telefone")
    .eq("paciente_id", pacienteId)
    .eq("user_id", linhaConta.clinica_id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!pac) throw new RecebimentoError("sem_paciente", "Paciente não encontrado.", 404);
  const cpf = documentoValido(pac.cpf);
  if (!cpf)
    throw new RecebimentoError(
      "sem_cpf",
      `Cadastre um CPF válido para ${pac.name || "o paciente"}: o Asaas exige CPF para gerar a cobrança.`,
      422,
    );

  let customerId: string | null = null;
  try {
    const achados = await asaasFetch<{ data?: { id?: string; deleted?: boolean }[] }>(
      `/customers?cpfCnpj=${cpf}&limit=1`,
      undefined,
      conta,
    );
    customerId = achados?.data?.find((c) => c.id && !c.deleted)?.id ?? null;
    if (!customerId) {
      const email =
        typeof pac.email === "string" && /\S+@\S+\.\S+/.test(pac.email)
          ? pac.email.trim()
          : undefined;
      const criado = await asaasFetch<{ id?: string }>(
        "/customers",
        {
          method: "POST",
          body: JSON.stringify({
            name: String(pac.name || "Paciente").slice(0, 100),
            cpfCnpj: cpf,
            email,
            mobilePhone: celularParaAsaas(pac.telefone) ?? undefined,
            externalReference: pacienteId,
            // A clínica avisa pelo WhatsApp do MediCopilot; o Asaas não manda e-mail/SMS.
            notificationDisabled: true,
          }),
        },
        conta,
      );
      customerId = criado?.id ?? null;
    }
  } catch (e) {
    throw erroAsaas(e);
  }
  if (!customerId) throw new RecebimentoError("erro_asaas", "O Asaas não devolveu o cliente.", 502);
  await db
    .from("recebimento_asaas_clientes")
    .upsert(
      { ...chave, asaas_customer_id: customerId },
      { onConflict: "clinica_id,ambiente,conta_cpf_cnpj,paciente_id" },
    );
  return customerId;
}

// ---------------------------------------------------------------------------
// Cobrança
// ---------------------------------------------------------------------------

async function pixDaCobranca(conta: ContaAsaas, paymentId: string): Promise<Pix> {
  try {
    const r = await asaasFetch<{ encodedImage?: string; payload?: string }>(
      `/payments/${encodeURIComponent(paymentId)}/pixQrCode`,
      undefined,
      conta,
    );
    if (!r?.encodedImage || !r.payload) return null;
    return { imagem: `data:image/png;base64,${r.encodedImage}`, copia_cola: r.payload };
  } catch (e) {
    // Conta sem chave PIX cadastrada no Asaas: o link da fatura continua valendo.
    console.warn("[recebimento/cobranca] sem QR Code PIX:", e instanceof Error ? e.message : e);
    return null;
  }
}

async function cobrancaViva(db: Db, lancamentoId: string): Promise<LinhaCobranca | null> {
  const { data, error } = await db
    .from("recebimento_cobrancas")
    .select("*")
    .eq("lancamento_id", lancamentoId)
    .not("status", "in", `(${STATUS_ENCERRADO.join(",")})`)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as LinhaCobranca | null) ?? null;
}

async function darBaixa(
  db: Db,
  clinicaId: string,
  lancamentoId: string,
  dataPagamento: string | null,
  meio: string | null,
) {
  await db
    .from("lancamentos_financeiros")
    .update({
      pago: true,
      status: "Recebido",
      etiqueta: "Recebido",
      data_pagamento: dataPagamento || hojeBrasilia(),
      meio_pagamento: meio,
    })
    .eq("id", lancamentoId)
    .eq("user_id", clinicaId)
    .eq("pago", false);
}

export type CobrancaTela = {
  id: string;
  valor: number;
  vencimento: string;
  status: string;
  pago: boolean;
  link: string;
  pix: Pix;
  ambiente: "sandbox" | "production";
  enviado_whatsapp_em: string | null;
  paciente_id: string | null;
};

function paraTela(c: LinhaCobranca, pix: Pix): CobrancaTela {
  return {
    id: c.id,
    valor: Number(c.valor),
    vencimento: c.vencimento,
    status: c.status,
    pago: STATUS_PAGO.includes(c.status),
    link: c.invoice_url,
    pix: pix ?? (c.pix_copia_cola ? { imagem: "", copia_cola: c.pix_copia_cola } : null),
    ambiente: c.ambiente,
    enviado_whatsapp_em: c.enviado_whatsapp_em,
    paciente_id: c.paciente_id,
  };
}

/**
 * Gera (ou reaproveita) a cobrança do lançamento no Asaas da clínica.
 * Reaproveita enquanto o valor for o mesmo; se o valor do lançamento mudou
 * (desconto, outro produto), cancela a anterior no Asaas e cria outra.
 */
export async function gerarCobranca(
  db: Db,
  args: {
    clinicaId: string;
    usuarioId: string;
    lancamentoId?: string | null;
    agendamentoId?: string | null;
    momento: Momento;
  },
): Promise<{ cobranca: CobrancaTela; linha: LinhaCobranca; lancamento: Lancamento }> {
  const conta = await credenciaisDaClinica(db, args.clinicaId);
  const linhaConta = (await carregarConta(db, args.clinicaId)) as LinhaConta;

  const lanc = args.lancamentoId
    ? await lancamentoPorId(db, args.clinicaId, args.lancamentoId)
    : args.agendamentoId
      ? await lancamentoDoAgendamento(db, args.clinicaId, args.agendamentoId)
      : null;
  if (!lanc) throw new RecebimentoError("validacao", "Informe a cobrança ou o agendamento.");
  if (lanc.pago) throw new RecebimentoError("ja_pago", "Esta cobrança já está paga.", 409);
  const valor = Math.round(Number(lanc.valor) * 100) / 100;
  if (!(valor > 0))
    throw new RecebimentoError(
      "sem_valor",
      "Lance o valor da cobrança antes de gerar o link.",
      409,
    );
  if (!lanc.paciente_id)
    throw new RecebimentoError(
      "sem_paciente",
      "Vincule o paciente ao atendimento para gerar o link de pagamento.",
      409,
    );

  const viva = await cobrancaViva(db, lanc.id);
  if (viva) {
    if (STATUS_PAGO.includes(viva.status)) {
      await darBaixa(db, args.clinicaId, lanc.id, null, viva.forma_pagamento);
      return { cobranca: paraTela(viva, null), linha: viva, lancamento: lanc };
    }
    const mesmaConta = viva.ambiente === conta.ambiente;
    if (mesmaConta && Number(viva.valor) === valor) {
      const pix = await pixDaCobranca(conta, viva.asaas_payment_id);
      return { cobranca: paraTela(viva, pix), linha: viva, lancamento: lanc };
    }
    // Valor mudou (ou a clínica trocou de conta): a antiga deixa de valer.
    if (mesmaConta) {
      try {
        await asaasFetch(
          `/payments/${encodeURIComponent(viva.asaas_payment_id)}`,
          { method: "DELETE" },
          conta,
        );
      } catch (e) {
        if (!(e instanceof AsaasApiError && e.status === 404)) throw erroAsaas(e);
      }
    }
    await db.from("recebimento_cobrancas").update({ status: "DELETED" }).eq("id", viva.id);
  }

  const customerId = await clienteDoPaciente(db, conta, linhaConta, lanc.paciente_id);
  const vencimento = dataVencimento(linhaConta.vencimento_dias ?? 3);
  let pagamento: { id?: string; invoiceUrl?: string; status?: string };
  try {
    pagamento = await asaasFetch(
      "/payments",
      {
        method: "POST",
        body: JSON.stringify({
          customer: customerId,
          billingType: "UNDEFINED",
          value: valor,
          dueDate: vencimento,
          description: String(lanc.descricao || "Atendimento").slice(0, 500),
          externalReference: lanc.id,
        }),
      },
      conta,
    );
  } catch (e) {
    throw erroAsaas(e);
  }
  if (!pagamento?.id || !pagamento.invoiceUrl)
    throw new RecebimentoError("erro_asaas", "O Asaas não devolveu a cobrança criada.", 502);

  const pix = await pixDaCobranca(conta, pagamento.id);
  const { data: linha, error } = await db
    .from("recebimento_cobrancas")
    .insert({
      clinica_id: args.clinicaId,
      lancamento_id: lanc.id,
      paciente_id: lanc.paciente_id,
      agendamento_id: args.agendamentoId || lanc.agendamento_id || null,
      ambiente: conta.ambiente,
      asaas_payment_id: pagamento.id,
      asaas_customer_id: customerId,
      valor,
      vencimento,
      status: pagamento.status || "PENDING",
      invoice_url: pagamento.invoiceUrl,
      pix_copia_cola: pix?.copia_cola ?? null,
      momento: args.momento,
      criado_por: args.usuarioId,
    })
    .select("*")
    .single();
  if (error) {
    // Outro computador gerou a mesma cobrança ao mesmo tempo: fica a dele.
    await asaasFetch(
      `/payments/${encodeURIComponent(pagamento.id)}`,
      { method: "DELETE" },
      conta,
    ).catch(() => {});
    const outra = error.code === "23505" ? await cobrancaViva(db, lanc.id) : null;
    if (!outra) throw new Error(error.message);
    const pixOutra = await pixDaCobranca(conta, outra.asaas_payment_id);
    return { cobranca: paraTela(outra, pixOutra), linha: outra, lancamento: lanc };
  }
  return {
    cobranca: paraTela(linha as LinhaCobranca, pix),
    linha: linha as LinhaCobranca,
    lancamento: lanc,
  };
}

// ---------------------------------------------------------------------------
// Webhook: baixa, reabertura e estorno
// ---------------------------------------------------------------------------

type PaymentWebhook = {
  id?: unknown;
  status?: unknown;
  billingType?: unknown;
  paymentDate?: unknown;
  clientPaymentDate?: unknown;
  confirmedDate?: unknown;
};

const texto = (v: unknown) => (typeof v === "string" && v ? v : null);

/**
 * Aplica um aviso do Asaas à cobrança e ao lançamento. Idempotente (o Asaas
 * entrega "pelo menos uma vez"). Devolve false quando o pagamento não foi
 * gerado pelo app (cobrança criada direto no painel do Asaas).
 */
export async function processarEventoCobranca(
  db: Db,
  clinicaId: string,
  evento: string,
  payment: PaymentWebhook | null | undefined,
): Promise<boolean> {
  const paymentId = texto(payment?.id);
  if (!paymentId) return false;
  const { data: cob, error } = await db
    .from("recebimento_cobrancas")
    .select("*")
    .eq("clinica_id", clinicaId)
    .eq("asaas_payment_id", paymentId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!cob) return false;
  const atual = cob as LinhaCobranca;

  const status = texto(payment?.status) || STATUS_DO_EVENTO[evento] || atual.status;
  const meio = meioDePagamento(texto(payment?.billingType)) ?? atual.forma_pagamento;
  const pago = STATUS_PAGO.includes(status);
  const estavaPago = STATUS_PAGO.includes(atual.status);
  const dataPagamento =
    texto(payment?.paymentDate) ||
    texto(payment?.clientPaymentDate) ||
    texto(payment?.confirmedDate);

  const { error: upErr } = await db
    .from("recebimento_cobrancas")
    .update({
      status,
      forma_pagamento: meio,
      pago_em: pago ? atual.pago_em || new Date().toISOString() : null,
    })
    .eq("id", atual.id);
  if (upErr) throw new Error(upErr.message);

  if (atual.lancamento_id) {
    if (pago) {
      await darBaixa(db, clinicaId, atual.lancamento_id, dataPagamento, meio);
    } else if (estavaPago) {
      // Estorno, chargeback ou "recebido em dinheiro" desfeito: volta a receber.
      await db
        .from("lancamentos_financeiros")
        .update({
          pago: false,
          status: "A receber",
          etiqueta: "A receber",
          data_pagamento: null,
          meio_pagamento: null,
        })
        .eq("id", atual.lancamento_id)
        .eq("user_id", clinicaId);
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Envio pelo WhatsApp da clínica
// ---------------------------------------------------------------------------

function dataBr(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/**
 * Manda o link ao paciente pelo WhatsApp da clínica: mensagem livre se a
 * janela de 24h estiver aberta; senão o modelo aprovado de finalidade
 * "cobranca" (variáveis cobranca.valor / cobranca.link / cobranca.vencimento).
 */
export async function enviarCobrancaWhatsApp(
  db: Db,
  args: { clinicaId: string; usuarioId: string; linha: LinhaCobranca; pacienteNome: string | null },
) {
  const { enviarParaPaciente } = await import("@/lib/comunicacao/envio.server");
  const c = args.linha;
  if (!c.paciente_id)
    throw new RecebimentoError("sem_paciente", "Cobrança sem paciente vinculado.", 409);
  const valor = formatarReais(Number(c.valor));
  const fontes: Record<string, string> = {
    "cobranca.valor": valor,
    "cobranca.link": c.invoice_url,
    "cobranca.vencimento": dataBr(c.vencimento),
  };
  const primeiro = String(args.pacienteNome || "")
    .trim()
    .split(/\s+/)[0];
  const textoLivre =
    `Olá${primeiro ? `, ${primeiro}` : ""}! Segue o link para pagamento do seu atendimento, no valor de ${valor} ` +
    `(vencimento ${fontes["cobranca.vencimento"]}):\n${c.invoice_url}\n\nVocê pode pagar por PIX, cartão ou boleto.`;
  const base = {
    idMedico: args.clinicaId,
    usuarioId: args.usuarioId,
    destino: { pacienteId: c.paciente_id },
    agendamentoId: c.agendamento_id,
  };

  let usouModelo = false;
  try {
    await enviarParaPaciente(db, { ...base, tipo: "texto", texto: textoLivre });
  } catch (e) {
    if (!(e instanceof ConfiguracaoError && e.codigo === "janela_fechada")) throw e;
    const { data: modelo } = await db
      .from("comunicacao_whatsapp_modelos")
      .select("id,variaveis")
      .eq("id_medico", args.clinicaId)
      .eq("finalidade", "cobranca")
      .eq("status", "APPROVED")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!modelo)
      throw new ConfiguracaoError(
        "sem_modelo_cobranca",
        'O paciente não conversa com a clínica há mais de 24h. Para enviar o link, aprove um modelo de finalidade "Cobrança" em Configurações › WhatsApp dos pacientes › Modelos — ou copie o link e envie manualmente.',
      );
    const valores: Record<string, string> = {};
    for (const [n, fonte] of Object.entries((modelo.variaveis || {}) as Record<string, string>))
      if (fontes[fonte]) valores[n] = fontes[fonte];
    await enviarParaPaciente(db, { ...base, tipo: "modelo", modeloId: modelo.id, valores });
    usouModelo = true;
  }
  const agora = new Date().toISOString();
  await db.from("recebimento_cobrancas").update({ enviado_whatsapp_em: agora }).eq("id", c.id);
  return { enviado_em: agora, usou_modelo: usouModelo };
}
