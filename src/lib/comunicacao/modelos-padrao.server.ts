/**
 * Modelos de mensagem padrão do MediCopilot — um por ação do sistema que
 * fala com o paciente fora da janela de 24h. Na primeira vez que a clínica
 * conecta um número, eles são criados em comunicacao_whatsapp_modelos
 * (origem = 'padrao') e submetidos à análise da Meta; depois a clínica
 * edita, duplica ou cria os próprios pela tela de Modelos.
 *
 * O construtor de modelos em public/comunicacao-whatsapp.js (SUGESTOES)
 * oferece os mesmos textos — se mudar aqui, replique lá.
 */
import {
  criarModeloNaMeta,
  gerarHandleExemplo,
  listarModelosDaMeta,
  validarModelo,
  type Botao,
  type Cabecalho,
  type ConexaoComSegredos,
  type Modelo,
} from "./meta.server";

// deno-lint-ignore no-explicit-any
type Db = any;

/** Valores de exemplo exigidos pela Meta para cada campo do app (mesmos da tela). */
const EXEMPLOS: Record<string, string> = {
  "paciente.nome": "Maria da Silva",
  "paciente.primeiro_nome": "Maria",
  "consulta.data": "15/10/2026",
  "consulta.hora": "14:30",
  "consulta.dia_semana": "quinta-feira",
  "consulta.modalidade": "presencial",
  "consulta.link_video": "https://app.medicopilot.com.br/consulta/exemplo",
  "consulta.profissional": "Dra. Ana Souza",
  "clinica.nome": "Clínica Bem Viver",
  "clinica.telefone": "(47) 3333-0000",
  "clinica.endereco": "Rua XV, 100 - Centro - Blumenau/SC",
  "medico.nome": "Dr. João Lima",
  "documento.tipo": "receita",
  "cobranca.valor": "R$ 250,00",
  "cobranca.link": "https://www.asaas.com/i/exemplo",
  "cobranca.vencimento": "18/10/2026",
};

type ModeloPadrao = {
  /** Ação do sistema que usa o modelo (vira a "finalidade"). */
  finalidade: string;
  nome: string;
  cabecalho: Cabecalho;
  corpo: string;
  /** {{n}} → campo do app (FONTES_VARIAVEIS). */
  variaveis: Record<string, string>;
  rodape?: string;
  botoes?: Botao[];
  /** Coluna de comunicacao_whatsapp_automacoes que o modelo pré-seleciona. */
  automacao?: "confirmacao_modelo_id" | "lembrete_modelo_id" | "documento_modelo_id";
};

export const MODELOS_PADRAO: ModeloPadrao[] = [
  {
    finalidade: "confirmacao_agendamento",
    nome: "confirmacao_agendamento",
    cabecalho: null,
    corpo:
      "Olá, {{1}}! Sua consulta na {{2}} foi agendada para {{3}} às {{4}} ({{5}}).\n\nSe precisar remarcar, é só responder esta mensagem.",
    variaveis: {
      "1": "paciente.primeiro_nome",
      "2": "clinica.nome",
      "3": "consulta.data",
      "4": "consulta.hora",
      "5": "consulta.modalidade",
    },
    rodape: "Mensagem automática",
    botoes: [
      { tipo: "QUICK_REPLY", texto: "Confirmar presença" },
      { tipo: "QUICK_REPLY", texto: "Preciso remarcar" },
    ],
    automacao: "confirmacao_modelo_id",
  },
  {
    finalidade: "lembrete_consulta",
    nome: "lembrete_consulta",
    cabecalho: { tipo: "TEXT", texto: "Lembrete de consulta", exemplo: "" },
    corpo:
      "Olá, {{1}}! Passando para lembrar da sua consulta com {{2}} em {{3}} às {{4}}.\n\nEndereço: {{5}}\n\nPodemos confirmar sua presença?",
    variaveis: {
      "1": "paciente.primeiro_nome",
      "2": "consulta.profissional",
      "3": "consulta.data",
      "4": "consulta.hora",
      "5": "clinica.endereco",
    },
    botoes: [
      { tipo: "QUICK_REPLY", texto: "Confirmo" },
      { tipo: "QUICK_REPLY", texto: "Não poderei ir" },
    ],
    automacao: "lembrete_modelo_id",
  },
  {
    finalidade: "envio_documento",
    nome: "envio_documento",
    cabecalho: { tipo: "DOCUMENT", handle: null },
    corpo:
      "Olá, {{1}}! Segue a sua {{2}} emitida pela {{3}}.\n\nGuarde este arquivo e, em caso de dúvidas, responda esta mensagem.",
    variaveis: { "1": "paciente.primeiro_nome", "2": "documento.tipo", "3": "clinica.nome" },
    automacao: "documento_modelo_id",
  },
  {
    finalidade: "chamada",
    nome: "contato_clinica",
    cabecalho: null,
    corpo:
      "Olá, {{1}}! Aqui é da {{2}}. Precisamos falar com você sobre o seu atendimento. Pode nos responder por aqui?",
    variaveis: { "1": "paciente.primeiro_nome", "2": "clinica.nome" },
    botoes: [{ tipo: "QUICK_REPLY", texto: "Pode falar" }],
  },
  {
    finalidade: "teleconsulta",
    nome: "link_teleconsulta",
    cabecalho: null,
    corpo:
      "Olá, {{1}}! Sua teleconsulta de {{2}} às {{3}} será por vídeo. Acesse a sala pelo link: {{4}}\n\nRecomendamos entrar 5 minutos antes.",
    variaveis: {
      "1": "paciente.primeiro_nome",
      "2": "consulta.data",
      "3": "consulta.hora",
      "4": "consulta.link_video",
    },
  },
  {
    finalidade: "retorno",
    nome: "lembrete_retorno",
    cabecalho: null,
    corpo:
      "Olá, {{1}}! Está chegando a data do seu retorno com {{2}}. Quer que a gente agende um horário para você?",
    variaveis: { "1": "paciente.primeiro_nome", "2": "medico.nome" },
    botoes: [{ tipo: "QUICK_REPLY", texto: "Quero agendar" }],
  },
  {
    finalidade: "cobranca",
    nome: "link_pagamento",
    cabecalho: null,
    corpo:
      "Olá, {{1}}! Segue o link para pagamento do seu atendimento na {{2}}, no valor de {{3}} (vencimento {{4}}):\n{{5}}\n\nVocê pode pagar por PIX, cartão ou boleto.",
    variaveis: {
      "1": "paciente.primeiro_nome",
      "2": "clinica.nome",
      "3": "cobranca.valor",
      "4": "cobranca.vencimento",
      "5": "cobranca.link",
    },
  },
];

/** PDF mínimo de uma página usado como exemplo do cabeçalho de documento. */
function pdfExemplo(): Uint8Array {
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    null, // conteúdo, montado abaixo
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const texto = "BT /F1 18 Tf 72 760 Td (Receita - exemplo) Tj ET";
  objs[3] = `<< /Length ${texto.length} >>\nstream\n${texto}\nendstream`;
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

function linhaDoPadrao(p: ModeloPadrao, idMedico: string) {
  const numeros = Object.keys(p.variaveis).sort((a, b) => Number(a) - Number(b));
  return {
    id_medico: idMedico,
    origem: "padrao",
    nome: p.nome,
    idioma: "pt_BR",
    categoria: "UTILITY" as const,
    finalidade: p.finalidade,
    parameter_format: "POSITIONAL" as const,
    cabecalho: p.cabecalho ? { ...p.cabecalho } : null,
    corpo: p.corpo,
    corpo_exemplos: numeros.map((n) => EXEMPLOS[p.variaveis[n]] || "exemplo"),
    rodape: p.rodape ?? null,
    botoes: p.botoes ?? [],
    variaveis: p.variaveis,
  };
}

export type ResultadoModelosPadrao = {
  enviados: number;
  ignorados: number;
  falhas: string[];
};

/**
 * Cria e submete os modelos padrão na primeira conexão de número da clínica.
 * A reserva em comunicacao_whatsapp_conexoes.modelos_padrao_enviados_em
 * garante uma única execução (reconectar ou trocar de número não reenvia).
 * Modelos com o mesmo nome já existentes na WABA ou no app são mantidos
 * como estão. Nunca lança: falhas voltam em `falhas` para virar aviso.
 */
export async function enviarModelosPadraoNaPrimeiraConexao(
  db: Db,
  c: ConexaoComSegredos,
): Promise<ResultadoModelosPadrao | null> {
  const { data: reserva, error: reservaErr } = await db
    .from("comunicacao_whatsapp_conexoes")
    .update({ modelos_padrao_enviados_em: new Date().toISOString() })
    .eq("id_medico", c.id_medico)
    .is("modelos_padrao_enviados_em", null)
    .select("id_medico");
  if (reservaErr || !reserva?.length) return null;

  const r: ResultadoModelosPadrao = { enviados: 0, ignorados: 0, falhas: [] };
  const idMedico = c.id_medico;

  const remotos = new Set<string>();
  try {
    for (const t of await listarModelosDaMeta(c)) remotos.add(`${t.name}|${t.language}`);
  } catch (e) {
    // Libera a reserva: o próximo "Testar conexão"/reconexão tenta de novo.
    await db
      .from("comunicacao_whatsapp_conexoes")
      .update({ modelos_padrao_enviados_em: null })
      .eq("id_medico", idMedico);
    r.falhas.push(
      "não foi possível ler os modelos já existentes na Meta" +
        (e instanceof Error ? ` (${e.message})` : ""),
    );
    return r;
  }
  const { data: locais } = await db
    .from("comunicacao_whatsapp_modelos")
    .select("id,nome,idioma,finalidade")
    .eq("id_medico", idMedico);
  const locaisPorChave = new Map<string, any>(
    (locais || []).map((l: any) => [`${l.nome}|${l.idioma}`, l]),
  );

  const escolhidos: Partial<Record<NonNullable<ModeloPadrao["automacao"]>, string>> = {};

  for (const p of MODELOS_PADRAO) {
    const linha = linhaDoPadrao(p, idMedico);
    const chave = `${linha.nome}|${linha.idioma}`;
    const local = locaisPorChave.get(chave);
    if (local || remotos.has(chave)) {
      // A clínica já tem um modelo com esse nome: respeita o dela.
      r.ignorados++;
      if (local && p.automacao && local.finalidade === p.finalidade)
        escolhidos[p.automacao] = local.id;
      continue;
    }
    const erros = validarModelo(linha as any);
    if (erros.length) {
      r.falhas.push(`${p.nome}: ${erros.join(" ")}`);
      continue;
    }
    const { data: salvo, error } = await db
      .from("comunicacao_whatsapp_modelos")
      .insert(linha)
      .select("*")
      .single();
    if (error || !salvo) {
      r.falhas.push(`${p.nome}: ${error?.message || "não foi possível salvar"}`);
      continue;
    }
    if (p.automacao) escolhidos[p.automacao] = salvo.id;
    try {
      const modelo = salvo as Modelo;
      if (modelo.cabecalho?.tipo === "DOCUMENT") {
        const handle = await gerarHandleExemplo(
          c,
          pdfExemplo(),
          "application/pdf",
          "receita_exemplo.pdf",
        );
        modelo.cabecalho = { tipo: "DOCUMENT", handle };
        await db
          .from("comunicacao_whatsapp_modelos")
          .update({ cabecalho: modelo.cabecalho })
          .eq("id", salvo.id);
      }
      const criado = await criarModeloNaMeta(c, modelo);
      await db
        .from("comunicacao_whatsapp_modelos")
        .update({
          meta_template_id: String(criado.id),
          status: criado.status || "PENDING",
          categoria: criado.category || modelo.categoria,
          motivo_rejeicao: null,
          sincronizado_em: new Date().toISOString(),
        })
        .eq("id", salvo.id);
      r.enviados++;
    } catch (e) {
      // Fica como rascunho para a clínica revisar e reenviar pela tela.
      r.falhas.push(`${p.nome}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // Pré-seleciona os modelos nas automações sem ligá-las nem trocar escolhas já feitas.
  if (Object.keys(escolhidos).length) {
    const { data: auto } = await db
      .from("comunicacao_whatsapp_automacoes")
      .select("*")
      .eq("id_medico", idMedico)
      .maybeSingle();
    const upd: Record<string, string> = {};
    for (const [col, id] of Object.entries(escolhidos)) if (!auto?.[col] && id) upd[col] = id;
    if (Object.keys(upd).length) {
      if (auto)
        await db.from("comunicacao_whatsapp_automacoes").update(upd).eq("id_medico", idMedico);
      else await db.from("comunicacao_whatsapp_automacoes").insert({ id_medico: idMedico, ...upd });
    }
  }
  return r;
}

/** Frase curta para os avisos da tela de conexão. */
export function avisoModelosPadrao(r: ResultadoModelosPadrao | null): string | null {
  if (!r) return null;
  const partes: string[] = [];
  if (r.enviados)
    partes.push(
      `${r.enviados} modelo${r.enviados > 1 ? "s" : ""} de mensagem padrão ${r.enviados > 1 ? "foram enviados" : "foi enviado"} para aprovação da Meta (aba Modelos).`,
    );
  if (r.falhas.length)
    partes.push(
      `Alguns modelos padrão não foram enviados (${r.falhas.join("; ")}) — revise-os na aba Modelos.`,
    );
  return partes.join(" ") || null;
}
