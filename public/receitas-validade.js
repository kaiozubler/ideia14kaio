/* Validade das receitas emitidas (linhas de documentos_paciente com tipo = 'receita').

   Cada receita gravada a partir de agora traz em `conteudo`:
     modo          — COMUM | CE | RET_ATM | RET_GLP1 | NOTIF_* (receituario-controlado.js)
     validade_dias — validade impressa/considerada na emissão
     uso_continuo  — true só quando o médico marcou "Receita de uso contínuo" e a
                     receita é COMUM (somente medicamentos comuns): validade de 6 meses.

   Receitas antigas, sem esses campos, têm o tipo deduzido pelo título do documento.

   Sem dependências; exposto como window.ReceitasValidade (e via globalThis nos testes). */
(function (global) {
  'use strict';

  /* Receita comum não tem prazo fixo na Portaria 344; o app considera 30 dias,
     o mesmo prazo da Receita de Controle Especial. */
  const VALIDADE_COMUM_DIAS = 30;
  /* Receita de uso contínuo (só medicamentos comuns, marcada pelo médico). */
  const USO_CONTINUO_MESES = 6;

  /* Validade por tipo de documento — espelha Receituario.TIPOS[*].validadeDias,
     usada só quando a receita não gravou `validade_dias` (emitidas antes). */
  const VALIDADE_POR_MODO = {
    COMUM: VALIDADE_COMUM_DIAS,
    CE: 30,
    RET_ATM: 10,
    RET_GLP1: 90,
    NOTIF_A: 30,
    NOTIF_B: 30,
    NOTIF_B2: 30,
    NOTIF_RETINOIDE: 30,
    NOTIF_TALIDOMIDA: 20,
  };

  /* Título gravado em conteudo.documento → modo (receitas antigas). */
  const MODO_POR_TITULO = [
    [/controle especial/i, 'CE'],
    [/antimicrobiano/i, 'RET_ATM'],
    [/glp-?1/i, 'RET_GLP1'],
    [/talidomida/i, 'NOTIF_TALIDOMIDA'],
    [/retinoide/i, 'NOTIF_RETINOIDE'],
    [/"B2"|\bB2\b/, 'NOTIF_B2'],
    [/"B"/, 'NOTIF_B'],
    [/"A"/, 'NOTIF_A'],
  ];

  const ROTULO_MODO = {
    COMUM: 'Receita comum',
    CE: 'Controle especial',
    RET_ATM: 'Antimicrobiano',
    RET_GLP1: 'GLP-1',
    NOTIF_A: 'Notificação A',
    NOTIF_B: 'Notificação B',
    NOTIF_B2: 'Notificação B2',
    NOTIF_RETINOIDE: 'Notificação retinoide',
    NOTIF_TALIDOMIDA: 'Notificação talidomida',
  };

  /* REGRA — aviso ao paciente antes do vencimento da receita de uso contínuo.
     Com 10 e com 2 dias de antecedência o paciente deve receber uma mensagem
     lembrando de voltar à consulta para renovar a receita.
     PENDENTE: ainda não há disparo por WhatsApp para este aviso. Quando houver,
     o job de automações da comunicação (comunicacao_whatsapp_envios_automaticos,
     com reserva por documento + dias de antecedência para não repetir) deve
     chamar `avisosDoDia(receitas, hoje)` no servidor e enviar o modelo aprovado.
     Por enquanto a regra só é calculada e mostrada no Histórico de receitas. */
  const AVISO_USO_CONTINUO_DIAS_ANTES = [10, 2];

  const DIA_MS = 86400000;
  function pad(n) { return String(n).padStart(2, '0'); }

  function hojeISO(agora) {
    const d = agora || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /* created_at (timestamp) → dia local AAAA-MM-DD; aceita também AAAA-MM-DD. */
  function diaLocal(valor) {
    if (!valor) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(valor))) return String(valor);
    const d = new Date(valor);
    return isNaN(d.getTime()) ? null : hojeISO(d);
  }

  function isoParaUTC(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  }
  function utcParaISO(t) {
    const d = new Date(t);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function somarDias(iso, dias) { return utcParaISO(isoParaUTC(iso) + dias * DIA_MS); }
  /* Soma meses mantendo o dia; 31/08 + 6 meses = 28/02 (último dia do mês). */
  function somarMeses(iso, meses) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return null;
    const alvo = new Date(Date.UTC(+m[1], +m[2] - 1 + meses, 1));
    const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
    alvo.setUTCDate(Math.min(+m[3], ultimo));
    return utcParaISO(alvo.getTime());
  }
  function diasEntre(a, b) { return Math.round((isoParaUTC(b) - isoParaUTC(a)) / DIA_MS); }
  function isoParaBR(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }

  function modoDaReceita(doc) {
    const c = (doc && doc.conteudo) || {};
    if (c.modo && VALIDADE_POR_MODO[c.modo] != null) return c.modo;
    const titulo = String(c.documento || '');
    for (const [re, modo] of MODO_POR_TITULO) if (re.test(titulo)) return modo;
    return 'COMUM';
  }

  /* Uso contínuo só vale para a receita comum. */
  function ehUsoContinuo(doc) {
    const c = (doc && doc.conteudo) || {};
    return c.uso_continuo === true && modoDaReceita(doc) === 'COMUM';
  }

  /* { modo, rotulo, usoContinuo, emissao, vencimento, validadeTexto } */
  function validade(doc) {
    const modo = modoDaReceita(doc);
    const usoContinuo = ehUsoContinuo(doc);
    const emissao = diaLocal(doc && doc.created_at);
    const c = (doc && doc.conteudo) || {};
    let vencimento = null, validadeTexto;
    if (usoContinuo) {
      vencimento = emissao ? somarMeses(emissao, USO_CONTINUO_MESES) : null;
      validadeTexto = USO_CONTINUO_MESES + ' meses (uso contínuo)';
    } else {
      const dias = Number(c.validade_dias) > 0 ? Number(c.validade_dias) : VALIDADE_POR_MODO[modo];
      vencimento = emissao ? somarDias(emissao, dias) : null;
      validadeTexto = dias + ' dias';
    }
    return { modo, rotulo: ROTULO_MODO[modo] || 'Receita', usoContinuo, emissao, vencimento, validadeTexto };
  }

  /* Vale até o dia do vencimento (inclusive); vencida a partir do dia seguinte. */
  function situacao(doc, hoje) {
    hoje = hoje || hojeISO();
    const v = validade(doc);
    const diasRestantes = v.vencimento ? diasEntre(hoje, v.vencimento) : null;
    return Object.assign(v, {
      vencida: diasRestantes != null && diasRestantes < 0,
      diasRestantes,
    });
  }

  /* Datas dos avisos ao paciente (só receita de uso contínuo). */
  function avisosUsoContinuo(doc) {
    const v = validade(doc);
    if (!v.usoContinuo || !v.vencimento) return [];
    return AVISO_USO_CONTINUO_DIAS_ANTES.map(d => ({ diasAntes: d, data: somarDias(v.vencimento, -d) }));
  }

  /* Receitas cujo aviso cai hoje — ponto de entrada do futuro disparo
     por WhatsApp (ver REGRA acima). Ainda não é chamado por nenhum envio. */
  function avisosDoDia(docs, hoje) {
    hoje = hoje || hojeISO();
    const out = [];
    for (const doc of docs || []) {
      for (const a of avisosUsoContinuo(doc)) {
        if (a.data === hoje) out.push({ doc, diasAntes: a.diasAntes, vencimento: validade(doc).vencimento });
      }
    }
    return out;
  }

  const api = {
    VALIDADE_COMUM_DIAS, USO_CONTINUO_MESES, AVISO_USO_CONTINUO_DIAS_ANTES,
    hojeISO, isoParaBR, somarMeses, modoDaReceita, ehUsoContinuo, validade, situacao,
    avisosUsoContinuo, avisosDoDia,
  };
  global.ReceitasValidade = api;
})(typeof window !== 'undefined' ? window : globalThis);
