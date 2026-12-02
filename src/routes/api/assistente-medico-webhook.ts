import { createFileRoute } from "@tanstack/react-router";

/**
 * Webhook do WhatsApp para o canal Médico ↔ assistente_ai.
 *
 * Diferente de whatsapp-webhook.ts (que atende PACIENTES escrevendo para o
 * número da CLÍNICA, um número por médico via medico_whatsapp_config), esta
 * rota atende o número ÚNICO do próprio app — o mesmo para todos os médicos —
 * usado para conversar com o assistente com permissão completa (gerar
 * receita, exame, atestado, consultar/editar agenda etc. — canal "interno").
 *
 * Identificação: o médico é encontrado comparando o telefone de quem mandou
 * a mensagem com o campo "telefone" salvo no user_metadata de cada usuário
 * (tela Configurações > Minha equipe > Meu usuário). Essa rota NÃO usa
 * medico_whatsapp_config — essa tabela é exclusiva do canal paciente/clínica.
 *
 * Controle de acesso: além de achar o telefone, confere user_metadata.tipo_user
 * (gravado no cadastro, veja medicopilot.html) — só libera acesso completo
 * (gerar receita, exame, atestado, mexer na agenda) para tipo_user "medico".
 * Qualquer outro cargo cadastrado com esse telefone é recusado explicitamente.
 *
 * Segunda camada de segurança (palavra-chave + desafio de blocos): ver
 * src/lib/whatsapp/segurancaGate.server.ts e segurancaDesafio.ts. Protege
 * contra perda/furto do aparelho — o telefone sozinho deixa de ser
 * suficiente. Configurável em Minhas IAs > Copiloto > Copiloto pelo
 * WhatsApp, via a rota /api/whatsapp/seguranca.
 *
 * Idempotência e mensagens antigas: a Meta reentrega (retry) um webhook
 * que não confirma rápido o suficiente, inclusive horas/dias depois —
 * cada tentativa com um wa_message_id diferente às vezes, o que a
 * checagem de duplicata sozinha não pega. Por isso, duas camadas:
 *  1) Idade da mensagem (msg.timestamp, o horário ORIGINAL de envio):
 *     mensagens processadas muito tempo depois de enviadas são
 *     silenciosamente ignoradas — nem respondidas, nem usadas para
 *     atualizar sessão/paciente. Sem isso, uma mensagem de dias atrás
 *     ("gere receita de dipirona pro Michael Jackson", um teste antigo)
 *     finalmente entregue com sucesso "carimbava" o paciente ativo com o
 *     horário de agora, contaminando a conversa real seguinte.
 *  2) wa_message_id só é processado uma vez (índice único em
 *     whatsapp_messages) — cobre reentregas do MESMO id dentro da janela
 *     de idade aceitável.
 *
 * Para continuar a mesma conversa a cada nova mensagem (em vez de criar uma
 * conversa nova em ia_assist_conversas, com título gerado, toda hora), o
 * mapeamento telefone -> conversa fica em medico_assistente_sessoes_whatsapp.
 *
 * Encerrar/trocar de assunto: duas formas de zerar o contexto acumulado,
 * pra evitar que um assunto antigo "vaze" pra pergunta seguinte —
 *  1) Comando explícito (FRASES_NOVO_ASSUNTO) — ex.: "outro assunto",
 *     "mudando de assunto". Zera na hora, sem chamar a IA.
 *  2) Expiração automática (INATIVIDADE_MS) — se a última mensagem foi há
 *     mais de 30min, a próxima já começa um assunto novo sozinha.
 * Uma trava leve (bloqueio_processamento_em) serializa mensagens da mesma
 * conversa que cheguem quase juntas, pra essas duas regras não perderem
 * efeito por uma corrida entre requisições paralelas.
 *
 * Paciente ativo: reintroduzido, mas de forma bem diferente da primeira
 * tentativa. Antes, o paciente identificado era só um LEMBRETE no prompt —
 * a IA podia (e às vezes fazia) ignorá-lo/sobrepô-lo, causando documento
 * saindo pra paciente errado. Agora, resolverIdentidadePaciente
 * (assistente-ia.ts) aplica isso à força: gerar_receita/atestado/exame
 * SEMPRE usam o paciente_id/paciente_nome resolvido por uma busca
 * verificada — nunca o que a IA "diga" — e são BLOQUEADOS se nenhuma busca
 * ainda tiver resolvido um paciente nesta janela. O vínculo em si (qual
 * paciente foi resolvido) usa uma janela própria e curta (PACIENTE_TTL_MS,
 * 10min — mais curta que os 30min do assunto geral), pra não sobreviver
 * muito tempo dentro de um assunto que ficou "vivo" sem reset.
 *
 * Requer as MESMAS variáveis de ambiente globais do outro webhook:
 *   WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN, WHATSAPP_VERIFY_TOKEN
 *   (e opcionalmente WHATSAPP_APP_SECRET)
 *
 * IMPORTANTE: no painel do Meta, a "URL de retorno de chamada" configurada
 * para o número do assistente_ai deve apontar para ESTA rota
 * (/api/assistente-medico-webhook) — não para /api/whatsapp-webhook, que é
 * do número da clínica.
 */

const GRAPH_BASE = "https://graph.facebook.com/v21.0";
const MAX_HISTORICO = 20; // mensagens mantidas por conversa, para não crescer sem limite

// Depois de quanto tempo sem mensagem uma conversa é considerada "encerrada"
// sozinha — a próxima mensagem começa um assunto novo automaticamente, sem
// precisar de comando. 30 minutos é o valor inicial; ajuste aqui se precisar.
const INATIVIDADE_MS = 30 * 60 * 1000;

// Janela própria (mais curta que INATIVIDADE_MS) para reaproveitar o
// paciente já identificado nesta conversa sem perguntar o nome de novo.
// Deliberadamente mais curta que os 30min do assunto geral: reduz o risco
// de reaproveitar uma identificação antiga dentro de um assunto que ficou
// "vivo" por muito tempo sem reset explícito. Seguro mesmo se algo aqui
// falhar, porque gerar_receita/atestado/exame (assistente-ia.ts,
// resolverIdentidadePaciente) SEMPRE usam este valor à força quando
// presente e BLOQUEIAM quando ausente — nunca confiam em paciente_id que a
// IA tenha inventado por conta própria.
const PACIENTE_TTL_MS = 10 * 60 * 1000;

// Frases/padrões que, quando o médico manda, encerram o assunto atual na
// hora — sem gastar uma chamada de IA para isso. Duas camadas:
//  1) Padrão (regex): um verbo de troca/encerramento + "assunto"/"tópico"/
//     "tema" em qualquer ordem próxima — cobre "mude de assunto", "novo
//     assunto", "trocar de assunto", "encerra esse assunto" etc. sem
//     precisar prever cada variação exata de antemão.
//  2) Frases fixas sem a palavra "assunto" (ex.: despedida).
// Comparação é por texto já normalizado (sem acento, minúsculas), então
// variações de pontuação ou maiúsculas não importam.
const PADRAO_NOVO_ASSUNTO =
  /\b(mud\w*|troc\w*|outr\w*|nov\w*|encerr\w*|finaliz\w*|termin\w*|acab\w*)\b[\s\w]{0,20}\b(assunto|topico|tema)\b|\b(assunto|topico|tema)\b[\s\w]{0,20}\b(mud\w*|troc\w*|outr\w*|nov\w*|encerr\w*|finaliz\w*|termin\w*|acab\w*)\b/;
const FRASES_NOVO_ASSUNTO_FIXAS = ["e so isso, obrigado", "e so isso obrigado", "e so isso, obrigada", "e so isso obrigada"];

function normalizarTexto(v: string) {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function pedeNovoAssunto(texto: string) {
  const normalizado = normalizarTexto(texto);
  return PADRAO_NOVO_ASSUNTO.test(normalizado) || FRASES_NOVO_ASSUNTO_FIXAS.some((frase) => normalizado.includes(frase));
}

function onlyDigits(v?: string | null) {
  return (v || "").replace(/\D/g, "");
}

// Normaliza um telefone brasileiro para um formato canônico: DDD (2
// dígitos) + os 8 dígitos do número em si — removendo o DDI (55), quando
// presente, e o "9º dígito" dos celulares (a Meta às vezes entrega o
// "from" da mensagem com ou sem esse dígito extra, mesmo o número tendo
// sido cadastrado do outro jeito). Devolve null se o formato não for
// reconhecido (não arrisca comparar números fora do padrão esperado).
//
// IMPORTANTE: mantém o DDD na comparação — uma versão anterior comparava
// só os últimos 8 dígitos (sem DDD), o que causou um vazamento real entre
// contas de médicos diferentes cujos números só coincidiam nesses 8
// dígitos finais, mas tinham DDD diferente.
function normalizarTelefoneBR(v?: string | null): string | null {
  let d = onlyDigits(v);
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11) d = d.slice(0, 2) + d.slice(3); // remove o 9º dígito, logo após o DDD
  if (d.length !== 10) return null;
  return d;
}

function telefonesEquivalentes(a?: string | null, b?: string | null) {
  const na = normalizarTelefoneBR(a);
  const nb = normalizarTelefoneBR(b);
  if (!na || !nb) return false;
  return na === nb;
}

// As tabelas de sessão foram adicionadas depois da última geração dos tipos.
type Db = any;

// Confirma que a chamada realmente veio da Meta (HMAC-SHA256 do corpo com o App Secret).
// Mesma lógica de whatsapp-webhook.ts.
async function verifySignature(req: Request, rawBody: string): Promise<boolean> {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) return true; // segredo não configurado — mantém comportamento anterior
  const signature = req.headers.get("x-hub-signature-256");
  if (!signature) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected =
    "sha256=" +
    Array.from(new Uint8Array(mac))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  if (signature.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= signature.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function enviarWhatsApp(para: string, texto: string) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.error(
      "[assistente-medico-webhook] WHATSAPP_ACCESS_TOKEN ou WHATSAPP_PHONE_NUMBER_ID ausente — resposta não enviada.",
    );
    return;
  }
  try {
    const res = await fetch(`${GRAPH_BASE}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: para,
        type: "text",
        text: { body: texto.slice(0, 4096) },
      }),
    });
    if (!res.ok) console.error("[assistente-medico-webhook] Falha ao enviar mensagem:", res.status, await res.text());
  } catch (e) {
    console.error("[assistente-medico-webhook] Erro de rede ao enviar mensagem:", e);
  }
}

/**
 * Envia um arquivo (PDF de receita/atestado/exame) como mensagem de
 * documento no WhatsApp. A Cloud API não aceita bytes direto na mensagem —
 * é preciso primeiro subir o arquivo pro endpoint de mídia (que devolve um
 * media id) e só depois mandar a mensagem referenciando esse id. Diferente
 * de mandar um `link` público, isso funciona mesmo com o bucket de
 * armazenamento sendo privado (não depende de nada além do access token).
 */
async function enviarDocumentoWhatsApp(
  para: string,
  bytes: Uint8Array,
  filename: string,
  caption?: string,
): Promise<boolean> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.error(
      "[assistente-medico-webhook] WHATSAPP_ACCESS_TOKEN ou WHATSAPP_PHONE_NUMBER_ID ausente — arquivo não enviado.",
    );
    return false;
  }
  try {
    const form = new FormData();
    form.append("messaging_product", "whatsapp");
    form.append("type", "application/pdf");
    const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    form.append("file", new Blob([arrayBuffer], { type: "application/pdf" }), filename);
    const uploadRes = await fetch(`${GRAPH_BASE}/${phoneNumberId}/media`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!uploadRes.ok) {
      console.error(
        "[assistente-medico-webhook] Falha ao subir mídia pro WhatsApp:",
        uploadRes.status,
        await uploadRes.text(),
      );
      return false;
    }
    const { id: mediaId } = (await uploadRes.json()) as { id?: string };
    if (!mediaId) {
      console.error("[assistente-medico-webhook] Upload de mídia não devolveu id.");
      return false;
    }
    const sendRes = await fetch(`${GRAPH_BASE}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: para,
        type: "document",
        document: { id: mediaId, filename, ...(caption ? { caption } : {}) },
      }),
    });
    if (!sendRes.ok) {
      console.error(
        "[assistente-medico-webhook] Falha ao enviar mensagem de documento:",
        sendRes.status,
        await sendRes.text(),
      );
      return false;
    }
    return true;
  } catch (e) {
    console.error("[assistente-medico-webhook] Erro de rede ao enviar documento:", e);
    return false;
  }
}

// Mesmo critério usado na tela "Minha equipe" (public/equipe.js: isDoctor) —
// mantém consistência com o resto do app sobre o que conta como "médico".
function isMedico(tipoUser: unknown) {
  return String(tipoUser || "")
    .toLowerCase()
    .includes("medic");
}

// Percorre os usuários do Supabase Auth procurando aquele cujo telefone
// cadastrado (Configurações > Minha equipe > Meu usuário, user_metadata.telefone)
// bate com quem mandou a mensagem. Não existe hoje uma tabela pública indexada
// por telefone de médico — se a base crescer muito, vale criar uma (atualizada
// no momento em que o médico salva o campo) para não paginar todos os
// usuários a cada mensagem recebida.
//
// Também confere o cargo (user_metadata.tipo_user, gravado no cadastro —
// veja medicopilot.html, signUp). Esse canal dá acesso completo (gerar
// receita, exame, atestado, mexer na agenda), então só libera para quem tem
// tipo_user "medico" — mesmo que o telefone bata com um usuário cadastrado
// de outro cargo (ex.: secretária, quando esse tipo de conta existir).
//
// FALHA SEGURA EM CASO DE AMBIGUIDADE: se MAIS DE UM usuário bater com o
// mesmo telefone (ex.: dois médicos cadastraram o mesmo número por engano),
// NÃO escolhe um deles às cegas — devolve { ambiguo: true } e o chamador
// recusa atender. Num sistema com dados médicos, "o primeiro que bater"
// nunca é um critério aceitável: foi exatamente isso que fez os pacientes
// de uma médica aparecerem numa conversa iniciada por outro número.
async function resolverMedicoPorTelefone(
  db: Db,
  telefoneRemetente: string,
): Promise<{ id: string; isMedico: boolean } | { ambiguo: true } | null> {
  const PER_PAGE = 200;
  const MAX_PAGINAS = 25; // cobre até 5.000 usuários
  const encontrados: { id: string; isMedico: boolean }[] = [];
  for (let page = 1; page <= MAX_PAGINAS; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (error || !data?.users?.length) break;
    for (const user of data.users) {
      const meta = (user.user_metadata || {}) as Record<string, unknown>;
      const telefoneCadastrado = (meta.telefone as string) || (meta.phone as string) || "";
      if (telefonesEquivalentes(telefoneCadastrado, telefoneRemetente)) {
        encontrados.push({ id: user.id, isMedico: isMedico(meta.tipo_user) });
      }
    }
    if (data.users.length < PER_PAGE) break; // última página
  }
  if (encontrados.length === 0) return null;
  if (encontrados.length > 1) return { ambiguo: true };
  return encontrados[0];
}

// Trava leve para serializar mensagens da mesma conversa que chegam quase ao
// mesmo tempo (ex.: médico manda "Outro assunto" e, um segundo depois, já
// manda o próximo pedido). Sem isso, duas requisições em paralelo podem ler
// o estado da sessão antes uma da outra terminar de gravar, e um reset de
// assunto pode "não pegar" para a mensagem seguinte.
//
// Não é um lock distribuído de verdade (não há transação/sessão de conexão
// persistente disponível aqui) — é uma reivindicação otimista via UPDATE
// condicional. Suficiente para o caso comum (mensagens do mesmo médico
// segundos depois uma da outra); não protege contra todo cenário
// concorrente possível.
const TRAVA_TIMEOUT_MS = 15_000; // trava considerada "expirada" (processo anterior travou/caiu)
const TRAVA_TENTATIVAS = 6;
const TRAVA_INTERVALO_MS = 400;

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Garante que a linha da sessão já existe, para a trava ter o que reivindicar mesmo na primeira mensagem. */
async function garantirSessaoExiste(db: Db, idMedico: string, telefone: string) {
  const { error } = await db
    .from("medico_assistente_sessoes_whatsapp")
    .upsert(
      { id_medico: idMedico, telefone, conversa_id: null } as never,
      { onConflict: "id_medico,telefone", ignoreDuplicates: true },
    );
  if (error) {
    console.error(
      "[assistente-medico-webhook] falha ao garantir linha de sessão (provável problema de schema):",
      error.message,
    );
  }
}

/** Tenta reivindicar a trava; espera e tenta de novo por alguns ciclos antes de desistir (segue liberado, best-effort). */
async function reivindicarTrava(db: Db, idMedico: string, telefone: string): Promise<boolean> {
  await garantirSessaoExiste(db, idMedico, telefone);
  const agora = new Date();
  const cortIso = new Date(agora.getTime() - TRAVA_TIMEOUT_MS).toISOString();

  for (let tentativa = 0; tentativa < TRAVA_TENTATIVAS; tentativa++) {
    const { data } = await db
      .from("medico_assistente_sessoes_whatsapp")
      .update({ bloqueio_processamento_em: agora.toISOString() } as never)
      .eq("id_medico", idMedico)
      .eq("telefone", telefone)
      .or(`bloqueio_processamento_em.is.null,bloqueio_processamento_em.lt.${cortIso}`)
      .select("id");
    if (data && data.length > 0) return true; // conseguiu a trava
    await esperar(TRAVA_INTERVALO_MS);
  }
  console.warn(
    "[assistente-medico-webhook] não foi possível reivindicar a trava a tempo, seguindo mesmo assim:",
    telefone,
  );
  return false;
}

async function liberarTrava(db: Db, idMedico: string, telefone: string) {
  await db
    .from("medico_assistente_sessoes_whatsapp")
    .update({ bloqueio_processamento_em: null } as never)
    .eq("id_medico", idMedico)
    .eq("telefone", telefone);
}

/**
 * IMPORTANTE: distingue "sem sessão ainda" (data null, error null — primeira
 * mensagem deste médico, segue normalmente com contexto vazio) de "não deu
 * pra saber se existe sessão" (error preenchido — problema de infra, ex.:
 * tabela ausente por uma migration que não rodou em produção). Essas duas
 * situações já foram tratadas como a mesma coisa aqui (erro silenciado,
 * "sessao = null"), e isso fez TODA mensagem virar uma conversa nova sem
 * nenhum histórico, sempre — inclusive respostas de confirmação ("Sim") que
 * chegavam pra IA sem absolutamente nenhum contexto do que estava sendo
 * confirmado, e ela então tomava uma ação desconexa em vez de recusar.
 * Por isso o chamador precisa saber quando é erro de verdade, pra recusar
 * em vez de seguir com um contexto que parece vazio mas na verdade é
 * desconhecido.
 */
async function carregarSessao(
  db: Db,
  idMedico: string,
  telefone: string,
): Promise<{ ok: true; sessao: Record<string, unknown> | null } | { ok: false; erro: string }> {
  const { data, error } = await db
    .from("medico_assistente_sessoes_whatsapp")
    .select("id,conversa_id,ultima_interacao,paciente_ativo")
    .eq("id_medico", idMedico)
    .eq("telefone", telefone)
    .maybeSingle();
  if (error) {
    console.error(
      "[assistente-medico-webhook] FALHA AO CARREGAR SESSÃO — provável problema de schema " +
        "(ex.: migration de medico_assistente_sessoes_whatsapp não aplicada em produção). " +
        "Recusando a mensagem em vez de seguir sem contexto:",
      error.message,
    );
    return { ok: false, erro: error.message };
  }
  return { ok: true, sessao: data ?? null };
}

async function carregarHistoricoConversa(db: Db, idMedico: string, conversaId: string | null) {
  if (!conversaId) return [] as { role: string; content: string }[];
  // Confere id_medico também — não só por segurança, mas porque se o
  // conversa_id guardado na sessão não pertencer (mais) a este médico
  // (ex.: registro antigo de teste, conversa apagada/reatribuída), é
  // melhor começar do zero silenciosamente do que arriscar carregar o
  // histórico de uma conversa errada e confundir a IA com um assunto que
  // não tem nada a ver com a mensagem atual.
  const { data } = await db
    .from("ia_assist_conversas")
    .select("mensagens")
    .eq("id", conversaId)
    .eq("id_medico", idMedico)
    .maybeSingle();
  const bruto: unknown[] = Array.isArray(data?.mensagens) ? data.mensagens : [];
  return bruto
    .filter((m: unknown): m is Record<string, unknown> => !!m && typeof m === "object" && !Array.isArray(m))
    .map((m: Record<string, unknown>) => ({ role: String(m.role || "user"), content: String(m.content || "") }))
    .filter((m: { role: string; content: string }) => m.role === "user" || m.role === "assistant")
    .slice(-MAX_HISTORICO);
}

type PacienteAtivo = { paciente_id: string | null; nome: string } | null;

async function salvarSessao(
  db: Db,
  sessaoId: string | null,
  idMedico: string,
  telefone: string,
  conversaId: string | null,
  pacienteAtivo?: PacienteAtivo,
) {
  if (sessaoId) {
    const update: Record<string, unknown> = { conversa_id: conversaId, ultima_interacao: new Date().toISOString() };
    if (pacienteAtivo !== undefined) update.paciente_ativo = pacienteAtivo;
    const { error } = await db.from("medico_assistente_sessoes_whatsapp").update(update as never).eq("id", sessaoId);
    if (error) {
      console.error(
        "[assistente-medico-webhook] falha ao salvar sessão (provável problema de schema) — a próxima " +
          "mensagem pode não continuar este assunto/paciente corretamente:",
        error.message,
      );
    }
    return;
  }
  const { error } = await db.from("medico_assistente_sessoes_whatsapp").insert({
    id_medico: idMedico,
    telefone,
    conversa_id: conversaId,
    paciente_ativo: pacienteAtivo ?? null,
  } as never);
  if (error) {
    console.error(
      "[assistente-medico-webhook] falha ao criar sessão (provável problema de schema) — a próxima " +
        "mensagem pode não continuar este assunto/paciente corretamente:",
      error.message,
    );
  }
}

export const Route = createFileRoute("/api/assistente-medico-webhook")({
  server: {
    handlers: {
      // Verificação do webhook (handshake exigido pela Meta Cloud API ao cadastrar a URL).
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const mode = url.searchParams.get("hub.mode");
        const token = url.searchParams.get("hub.verify_token");
        const challenge = url.searchParams.get("hub.challenge");
        if (mode === "subscribe" && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
          return new Response(challenge || "", { status: 200 });
        }
        return new Response("Forbidden", { status: 403 });
      },

      POST: async ({ request }) => {
        const rawBody = await request.text();

        const isValid = await verifySignature(request, rawBody);
        if (!isValid) {
          return new Response("Invalid signature", { status: 401 });
        }

        let body: any;
        try {
          body = JSON.parse(rawBody);
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }

        const value = body?.entry?.[0]?.changes?.[0]?.value;
        const msg = value?.messages?.[0];
        const phoneNumberId: string | undefined = value?.metadata?.phone_number_id;
        const messageType: string = msg?.type || "text";
        const textoRecebido: string =
          messageType === "text" ? (msg?.text?.body || "") : `[mensagem do tipo ${messageType}]`;
        const telefoneRemetente = onlyDigits(msg?.from);

        // Eventos que não são mensagem de texto (status de entrega, etc.) — apenas confirma recebimento.
        if (!msg || !telefoneRemetente) {
          return Response.json({ ok: true });
        }

        // Idade da mensagem: a Meta manda o horário ORIGINAL de envio em
        // msg.timestamp (epoch, segundos) — não quando estamos processando
        // agora. Uma mensagem reentregue (retry) várias vezes ao longo de
        // horas continua com o timestamp de quando o médico realmente
        // mandou. Se essa mensagem só está sendo processada com sucesso
        // MUITO depois de enviada, é sinal de reentrega tardia (ex.: de um
        // bug já corrigido) — responder agora, "carimbando" o paciente/
        // assunto com o horário atual, é o que estava causando uma
        // mensagem de dias atrás ("gere receita de dipirona pro Michael
        // Jackson") contaminar uma conversa nova e sem relação. Mensagens
        // assim são silenciosamente ignoradas (nem respondidas, nem usadas
        // para atualizar paciente/sessão) em vez de processadas como se
        // fossem atuais.
        const IDADE_MAXIMA_MS = 5 * 60 * 1000; // 5 minutos
        const timestampMsg = Number(msg.timestamp); // epoch em segundos
        if (Number.isFinite(timestampMsg)) {
          const idadeMs = Date.now() - timestampMsg * 1000;
          if (idadeMs > IDADE_MAXIMA_MS) {
            console.warn(
              "[assistente-medico-webhook] Mensagem antiga (reentrega tardia da Meta), ignorando sem responder:",
              "idade_minutos:",
              Math.round(idadeMs / 60000),
              "wa_message_id:",
              msg.id,
            );
            return Response.json({ ok: true });
          }
        }

        // Guarda de segurança: se por engano essa rota receber tráfego de outro
        // número (ex.: webhook configurado errado no painel do Meta), não
        // processa — evita misturar com o fluxo de paciente.
        const numeroEsperado = process.env.WHATSAPP_PHONE_NUMBER_ID;
        if (numeroEsperado && phoneNumberId && phoneNumberId !== numeroEsperado) {
          console.warn(
            "[assistente-medico-webhook] phone_number_id inesperado, ignorando:",
            phoneNumberId,
          );
          return Response.json({ ok: true });
        }

        const apiKey = process.env.LOVABLE_API_KEY;
        if (!apiKey) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Idempotência: a API do WhatsApp reentrega (retry) uma mensagem de
        // webhook se não receber confirmação rápida o suficiente, e pode
        // tentar de novo por horas — inclusive depois de o problema que
        // causou a demora/erro já ter sido corrigido, processando uma
        // mensagem BEM antiga como se fosse nova (é exatamente o padrão
        // "sempre os mesmos dados de um teste antigo" relatado). O upsert
        // abaixo usa o índice único whatsapp_messages_wa_message_id_uidx
        // (ver migration — precisa ser um índice completo, não parcial,
        // para casar com este ON CONFLICT simples) como trava: só a
        // PRIMEIRA vez que este wa_message_id é visto o registro é criado;
        // nas seguintes, essa linha simplesmente não é inserida, e
        // detectamos isso pelo "data" vir vazio.
        if (msg.id) {
          try {
            const { data: logInserido, error: logErro } = await supabaseAdmin
              .from("whatsapp_messages")
              .upsert(
                {
                  wa_from: telefoneRemetente,
                  direction: "inbound",
                  message_type: messageType,
                  content: textoRecebido,
                  wa_message_id: msg.id,
                } as never,
                { onConflict: "wa_message_id", ignoreDuplicates: true },
              )
              .select("id");
            if (logErro) throw logErro;
            if (!logInserido || logInserido.length === 0) {
              console.warn(
                "[assistente-medico-webhook] Mensagem duplicada/reentregue pela Meta, ignorando:",
                msg.id,
              );
              return Response.json({ ok: true });
            }
          } catch (e) {
            // Nunca deixa um problema NESTA checagem travar o webhook inteiro
            // (foi exatamente isso que aconteceu quando o índice único da
            // primeira versão desta migration não batia com este upsert) —
            // loga e segue processando a mensagem normalmente.
            // O upsert falhou (ex.: índice único ausente no banco — o que fez
            // as mensagens recebidas pararem de ser gravadas a partir de
            // 25/09/2026 sem ninguém perceber). Grava com insert simples,
            // porque a trava anti-loop conta essas linhas: sem elas, nada
            // impede um loop de respostas.
            console.error("[assistente-medico-webhook] Falha no upsert de idempotência, gravando com insert:", e);
            const { error: insErro } = await supabaseAdmin.from("whatsapp_messages").insert({
              wa_from: telefoneRemetente,
              direction: "inbound",
              message_type: messageType,
              content: textoRecebido,
              wa_message_id: msg.id,
            } as never);
            if (insErro) {
              if ((insErro as { code?: string }).code === "23505") {
                console.warn("[assistente-medico-webhook] Mensagem duplicada/reentregue pela Meta, ignorando:", msg.id);
                return Response.json({ ok: true });
              }
              console.error("[assistente-medico-webhook] Falha ao gravar mensagem recebida — sem responder:", insErro.message);
              return Response.json({ ok: true });
            }
          }
        } else {
          // Sem wa_message_id (não deveria acontecer em mensagens reais) —
          // não dá pra checar idempotência, mas ainda registra o recebido.
          await supabaseAdmin.from("whatsapp_messages").insert({
            wa_from: telefoneRemetente,
            direction: "inbound",
            message_type: messageType,
            content: textoRecebido,
            wa_message_id: null,
          });
        }

        // Anti-loop: outro robô/resposta automática do outro lado faria os
        // dois lados se responderem sem fim (ver src/lib/whatsapp/antiLoop.server.ts).
        const { podeResponder, podeEnviarAviso } = await import("@/lib/whatsapp/antiLoop.server");
        if (!(await podeResponder(supabaseAdmin, telefoneRemetente, "assistente-medico-webhook"))) {
          return Response.json({ ok: true });
        }

        const medico = await resolverMedicoPorTelefone(supabaseAdmin, telefoneRemetente);
        if (medico && ("ambiguo" in medico || !medico.isMedico)) {
          if (!(await podeEnviarAviso(supabaseAdmin, telefoneRemetente, "assistente-medico-webhook"))) {
            return Response.json({ ok: true });
          }
        }
        if (!medico && !(await podeEnviarAviso(supabaseAdmin, telefoneRemetente, "assistente-medico-webhook"))) {
          console.warn(
            "[assistente-medico-webhook] Nenhum médico encontrado para o telefone remetente (já avisado, sem resposta)",
            telefoneRemetente,
          );
          return Response.json({ ok: true });
        }
        if (medico && "ambiguo" in medico) {
          const aviso =
            "Olá! Este número está associado a mais de um cadastro no sistema, então não consigo " +
            "identificar com segurança de quem é. Por precaução, não vou acessar nenhum dado. " +
            "Ajuste o telefone em Configurações > Minha equipe > Meu usuário para que cada número " +
            "pertença a um único cadastro.";
          await enviarWhatsApp(telefoneRemetente, aviso);
          await supabaseAdmin.from("whatsapp_messages").insert({
            wa_from: telefoneRemetente,
            direction: "outbound",
            message_type: "text",
            content: aviso,
          });
          console.error(
            "[assistente-medico-webhook] Telefone AMBÍGUO — corresponde a mais de um usuário, acesso recusado por segurança:",
            telefoneRemetente,
          );
          return Response.json({ ok: true });
        }
        if (!medico) {
          const aviso =
            "Olá! Não encontrei nenhum médico cadastrado com este número. " +
            "Confirme se o telefone está salvo em Configurações > Minha equipe > Meu usuário e tente novamente.";
          await enviarWhatsApp(telefoneRemetente, aviso);
          await supabaseAdmin.from("whatsapp_messages").insert({
            wa_from: telefoneRemetente,
            direction: "outbound",
            message_type: "text",
            content: aviso,
          });
          console.warn(
            "[assistente-medico-webhook] Nenhum médico encontrado para o telefone remetente",
            telefoneRemetente,
          );
          return Response.json({ ok: true });
        }

        if (!medico.isMedico) {
          const aviso =
            "Olá! Este número está cadastrado no sistema, mas não com permissão de médico — " +
            "este canal é exclusivo para médicos gerarem receita, atestado, exame ou mexer na agenda. " +
            "Se isso não deveria estar assim, fale com o responsável da clínica.";
          await enviarWhatsApp(telefoneRemetente, aviso);
          await supabaseAdmin.from("whatsapp_messages").insert({
            wa_from: telefoneRemetente,
            direction: "outbound",
            message_type: "text",
            content: aviso,
          });
          console.warn(
            "[assistente-medico-webhook] Telefone pertence a usuário sem cargo de médico (tipo_user), acesso negado:",
            telefoneRemetente,
            "user_id:",
            medico.id,
          );
          return Response.json({ ok: true });
        }

        // Segunda camada de segurança: palavra-chave + desafio de blocos
        // (ver src/lib/whatsapp/segurancaGate.server.ts). Roda antes de
        // qualquer outra coisa — inclusive antes do comando "novo assunto" —
        // porque enquanto a autenticação não é resolvida, nenhuma mensagem
        // deve seguir para o assistente.
        const { conferirSegurancaWhatsapp } = await import("@/lib/whatsapp/segurancaGate.server");
        const resultadoSeguranca = await conferirSegurancaWhatsapp(supabaseAdmin, medico.id, textoRecebido);
        if (!resultadoSeguranca.liberado) {
          await enviarWhatsApp(telefoneRemetente, resultadoSeguranca.resposta);
          await supabaseAdmin.from("whatsapp_messages").insert({
            wa_from: telefoneRemetente,
            direction: "outbound",
            message_type: "text",
            content: resultadoSeguranca.resposta,
          });
          return Response.json({ ok: true });
        }

        // Trava leve: garante que, se duas mensagens do mesmo médico chegarem
        // quase juntas, a segunda espere a primeira terminar antes de ler a
        // sessão — evita que um reset de assunto "não pegue" pra mensagem
        // seguinte por causa de uma corrida entre as duas requisições.
        await reivindicarTrava(supabaseAdmin, medico.id, telefoneRemetente);
        try {
          const sessaoResult = await carregarSessao(supabaseAdmin, medico.id, telefoneRemetente);
          if (!sessaoResult.ok) {
            // Não segue: sem saber se há sessão/conversa em andamento, mandar
            // a mensagem pro assistente equivale a fingir "conversa nova",
            // o que já causou a IA tomar uma ação desconexa (ex.: criar um
            // cadastro do zero) ao responder uma simples confirmação ("Sim")
            // sem nenhum contexto real por trás. Melhor recusar e avisar.
            await enviarWhatsApp(
              telefoneRemetente,
              "Desculpe, estou com um problema técnico para acessar sua conversa agora. Tente novamente em instantes.",
            );
            return Response.json({ ok: true });
          }
          const sessao = sessaoResult.sessao as
            | { id?: string; conversa_id?: string | null; ultima_interacao?: string; paciente_ativo?: unknown }
            | null;

          // Comando explícito para encerrar o assunto atual — não gasta chamada
          // de IA, só zera o vínculo com a conversa anterior e confirma.
          if (pedeNovoAssunto(textoRecebido)) {
            await salvarSessao(supabaseAdmin, sessao?.id || null, medico.id, telefoneRemetente, null, null);
            const confirmacao = "Prontinho, encerrei o assunto anterior! Em que posso ajudar agora?";
            await enviarWhatsApp(telefoneRemetente, confirmacao);
            await supabaseAdmin.from("whatsapp_messages").insert({
              wa_from: telefoneRemetente,
              direction: "outbound",
              message_type: "text",
              content: confirmacao,
            });
            return Response.json({ ok: true });
          }

          // Expiração automática: se a última mensagem foi há muito tempo,
          // trata como assunto novo sozinho (sem precisar de comando), pra não
          // herdar contexto de uma conversa que na prática já tinha terminado.
          const inativa =
            !!sessao?.ultima_interacao && Date.now() - new Date(sessao.ultima_interacao).getTime() > INATIVIDADE_MS;
          const conversaIdParaContinuar = inativa ? null : sessao?.conversa_id || null;
          if (inativa) {
            console.log(
              "[assistente-medico-webhook] Sessão inativa há mais de",
              INATIVIDADE_MS / 60000,
              "min, iniciando assunto novo para",
              telefoneRemetente,
            );
          }

          const historico = await carregarHistoricoConversa(supabaseAdmin, medico.id, conversaIdParaContinuar);
          const novoHistorico = [...historico, { role: "user", content: textoRecebido }];

          // Vínculo de paciente entre mensagens, dentro do mesmo assunto —
          // agora seguro para reintroduzir porque deixou de ser um "lembrete"
          // de texto (que a IA podia ignorar/sobrepor) e passou a ser
          // aplicado à força pelo CÓDIGO em assistente-ia.ts
          // (resolverIdentidadePaciente): gerar_receita/atestado/exame agora
          // SEMPRE usam esse valor quando presente, nunca o que a IA "disser"
          // — e são BLOQUEADOS se nenhum paciente tiver sido resolvido por
          // busca ainda. Mesmo assim, uso uma janela própria bem mais curta
          // que os 30min de inatividade do assunto geral (PACIENTE_TTL_MS),
          // pra reduzir o risco de reaproveitar uma identificação antiga
          // dentro de um assunto que ficou "vivo" por muito tempo sem reset.
          const pacienteAindaValido =
            !inativa &&
            !!sessao?.ultima_interacao &&
            Date.now() - new Date(sessao.ultima_interacao).getTime() < PACIENTE_TTL_MS;
          const pacienteAtivoParaContinuar = pacienteAindaValido
            ? ((sessao?.paciente_ativo as PacienteAtivo | null) ?? null)
            : null;

          try {
            const { handleAssistente } = await import("./assistente-ia");
            const res = await handleAssistente({
              canal: "interno",
              messages: novoHistorico,
              user_id: medico.id,
              conversa_id: conversaIdParaContinuar,
              paciente_id: pacienteAtivoParaContinuar?.paciente_id ?? null,
              paciente_nome: pacienteAtivoParaContinuar?.nome || null,
            });
            const data = (await res.json()) as {
              reply?: string;
              conversa_id?: string | null;
              paciente_ativo?: PacienteAtivo;
              action?: {
                type?: string;
                arquivo_path?: string | null;
                arquivo_nome?: string | null;
              } | null;
            };
            const reply = (data.reply || "Desculpe, não consegui responder agora. Tente novamente em instantes.").trim();

            await salvarSessao(
              supabaseAdmin,
              sessao?.id || null,
              medico.id,
              telefoneRemetente,
              data.conversa_id || conversaIdParaContinuar,
              data.paciente_ativo !== undefined ? data.paciente_ativo : pacienteAtivoParaContinuar,
            );
            await enviarWhatsApp(telefoneRemetente, reply);
            await supabaseAdmin.from("whatsapp_messages").insert({
              wa_from: telefoneRemetente,
              direction: "outbound",
              message_type: "text",
              content: reply,
            });

            // Se a ação gerou um PDF (receita/atestado/solicitação de exame),
            // manda o arquivo de verdade em seguida — não basta dizer no texto
            // que "foi gerado", o médico precisa poder abrir o documento aqui
            // mesmo, sem precisar entrar no app.
            const tiposComArquivo = new Set(["gerar_receita", "gerar_atestado", "gerar_solicitacao_exame"]);
            const acao = data.action;
            if (acao?.type && tiposComArquivo.has(acao.type) && acao.arquivo_path) {
              const { data: arquivoBaixado, error: erroDownload } = await supabaseAdmin.storage
                .from("documentos-arquivos")
                .download(acao.arquivo_path);
              if (erroDownload || !arquivoBaixado) {
                console.error(
                  "[assistente-medico-webhook] falha ao baixar PDF para anexar no WhatsApp:",
                  erroDownload?.message,
                );
              } else {
                const bytes = new Uint8Array(await arquivoBaixado.arrayBuffer());
                const enviado = await enviarDocumentoWhatsApp(
                  telefoneRemetente,
                  bytes,
                  acao.arquivo_nome || "documento.pdf",
                );
                if (!enviado) {
                  await enviarWhatsApp(
                    telefoneRemetente,
                    "Não consegui anexar o arquivo aqui no WhatsApp agora, mas ele já está salvo no seu histórico de documentos no MediCopilot.",
                  );
                }
              }
            }
          } catch (e) {
            console.error("[assistente-medico-webhook] Falha ao processar mensagem:", e);
            await enviarWhatsApp(
              telefoneRemetente,
              "Desculpe, tive um problema para responder agora. Tente novamente em instantes.",
            );
          }

          return Response.json({ ok: true });
        } finally {
          await liberarTrava(supabaseAdmin, medico.id, telefoneRemetente);
        }
      },
    },
  },
});
