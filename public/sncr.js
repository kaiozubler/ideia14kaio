/* ============================================================
   SNCR — numeração de receitas pela API da Anvisa
   (Manual da API SNCR, 3ª edição, set/2026)

   Fluxo (não há client_id/secret; a Anvisa não credencia plataformas):
   1. O médico escolhe tipo e quantidade; o pedido fica em localStorage.
   2. Abre-se uma aba com {BASE}auth/login?client_url=<origem>/sncr-retorno.html
      (o domínio de retorno precisa terminar em .br; localhost é aceito).
   3. O médico entra com gov.br; o SNCR volta para sncr-retorno.html?session_id=…
   4. A página de retorno troca o session_id (uso único, 30 s, preso ao
      mesmo Origin) pelo access_token (vale 30 s, sem refresh) e, na mesma
      hora, faz o POST de numeração. Por isso as duas chamadas saem do
      navegador, na origem do app, e um login vale para um único pedido.
   5. O resultado volta para esta aba (postMessage + localStorage) e é
      gravado em sncr_numeracoes por sncr_registrar_numeracoes.

   Números do ambiente 'hmg' (treinamento) não têm valor e nunca podem ir
   para um documento real. Trocar AMBIENTE para 'prd' só depois de validar
   o fluxo no treinamento e confirmar a URL de produção no portal do SNCR.

   Exposto em window.SNCR.
   ============================================================ */
(function () {
  'use strict';

  const AMBIENTE = (window.SNCR_AMBIENTE === 'prd') ? 'prd' : 'hmg';
  const BASES = {
    hmg: 'https://api-gateway.hmg.apps.anvisa.gov.br/api-sncr/api/v1/',
    prd: 'https://api-gateway.prd.apps.anvisa.gov.br/api-sncr/api/v1/',
  };
  // CNPJ da empresa dona da plataforma de prescrição (vai no payload RCE/RET).
  const CNPJ_PLATAFORMA = '70190679000104';

  const PEDIDO_KEY = 'sncr.pedido';
  const RESULTADO_KEY = 'sncr.resultado';
  const MESSAGE_TYPE = 'sncr_resultado';
  const PEDIDO_VALIDADE_MS = 10 * 60 * 1000;

  const TIPOS = {
    NRA:  { rotulo: 'Notificação de Receita "A" (amarela)', notificacao: true },
    NRB:  { rotulo: 'Notificação de Receita "B" (azul)', notificacao: true },
    NRB2: { rotulo: 'Notificação de Receita "B2" (azul)', notificacao: true },
    NRR:  { rotulo: 'Notificação de Receita Especial — retinoides', notificacao: true },
    NRT:  { rotulo: 'Notificação de Receita de Talidomida', notificacao: true },
    RCE:  { rotulo: 'Receita de Controle Especial', notificacao: false },
    RET:  { rotulo: 'Receita sujeita a retenção (antimicrobiano/GLP-1)', notificacao: false },
  };
  // Categoria do Receituario (receituario-controlado.js) → tipo do SNCR.
  const DE_CATEGORIA = {
    NOTIF_A: 'NRA', NOTIF_B: 'NRB', NOTIF_B2: 'NRB2', NOTIF_RETINOIDE: 'NRR',
    NOTIF_TALIDOMIDA: 'NRT', CE: 'RCE', RET_ATM: 'RET', RET_GLP1: 'RET',
  };
  const CONSELHOS = ['CRM', 'CRO', 'CRMV'];
  const UFS = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');

  const sb = () => window.sb || window.__sb;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (msg, tipo) => { if (typeof window.showToast === 'function') window.showToast(msg, tipo); };
  const lerJSON = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
  const gravarJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sem storage */ } };
  const apagar = (k) => { try { localStorage.removeItem(k); } catch (_) { /* sem storage */ } };

  function urlRetorno() {
    return location.origin + '/sncr-retorno.html';
  }

  function origemAceita() {
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || /\.br$/i.test(h);
  }

  /* ---------- saldo ---------- */
  async function saldo(ambiente) {
    const cli = sb();
    if (!cli) return {};
    const amb = ambiente || AMBIENTE;
    const out = {};
    await Promise.all(Object.keys(TIPOS).map(async (tipo) => {
      const { count } = await cli.from('sncr_numeracoes')
        .select('id', { count: 'exact', head: true })
        .eq('ambiente', amb).eq('tipo', tipo).eq('status', 'disponivel');
      out[tipo] = count || 0;
    }));
    return out;
  }

  /* ---------- uso em documentos (fase seguinte) ---------- */
  async function reservar(tipo, ambiente) {
    const { data, error } = await sb().rpc('sncr_reservar_numero', { p_ambiente: ambiente || AMBIENTE, p_tipo: tipo });
    if (error) throw error;
    return (data && data[0]) || null;
  }
  async function concluir(id, status, uso) {
    const { error } = await sb().rpc('sncr_concluir_numero', { p_id: id, p_status: status, p_uso: uso || null });
    if (error) throw error;
  }

  /* ---------- pedido ---------- */
  function montarPedido({ tipo, quantidade, conselho, uf, documento }) {
    const t = String(tipo || '').toUpperCase();
    if (!TIPOS[t]) throw new Error('Tipo de receita inválido.');
    const c = String(conselho || '').toUpperCase();
    if (!CONSELHOS.includes(c)) throw new Error('Conselho inválido.');
    const u = String(uf || '').toUpperCase();
    if (!UFS.includes(u)) throw new Error('UF do conselho inválida.');
    const doc = String(documento || '').replace(/\D/g, '');
    if (!doc) throw new Error('Informe o número de inscrição no conselho.');

    let endpoint, corpo;
    if (TIPOS[t].notificacao) {
      const q = parseInt(quantidade, 10);
      if (!(q >= 10 && q <= 50)) throw new Error('A quantidade deve estar entre 10 e 50.');
      endpoint = 'numeracoes/notificacao-receita';
      corpo = { receita: t, conselho: c, uf: u, documento: doc, quantidade: q };
    } else {
      endpoint = 'numeracoes/receita-especial-retencao';
      corpo = { conselho: c, tipo: t, documento: doc, uf: u, cnpj: CNPJ_PLATAFORMA };
    }
    const id = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random().toString(16).slice(2);
    return { id, ambiente: AMBIENTE, base: BASES[AMBIENTE], endpoint, corpo, tipo: t, conselho: c, uf: u, documento: doc, criado: Date.now() };
  }

  let aguardando = null; // { pedidoId, resolve, timer }

  function solicitar(dados) {
    if (!origemAceita()) {
      return Promise.reject(new Error('O login do SNCR só volta para domínios .br (ou localhost). Abra o app por app.medicopilot.com.br.'));
    }
    const pedido = montarPedido(dados);
    gravarJSON(PEDIDO_KEY, pedido);
    apagar(RESULTADO_KEY);
    const url = pedido.base + 'auth/login?client_url=' + encodeURIComponent(urlRetorno());
    // Sem "noopener": a aba de retorno avisa esta pelo window.opener.
    const aba = window.open(url, '_blank');
    if (!aba) {
      apagar(PEDIDO_KEY);
      return Promise.reject(new Error('O navegador bloqueou a nova aba. Permita pop-ups para este site e tente de novo.'));
    }
    if (aguardando) clearInterval(aguardando.timer);
    return new Promise((resolve) => {
      // Reforço ao postMessage: confere o localStorage periodicamente.
      const timer = setInterval(() => { verificarResultado(); }, 1500);
      aguardando = { pedidoId: pedido.id, resolve, timer, ate: Date.now() + PEDIDO_VALIDADE_MS };
    });
  }

  let gravando = false;
  async function verificarResultado() {
    if (aguardando && Date.now() > aguardando.ate) {
      clearInterval(aguardando.timer);
      aguardando.resolve({ ok: false, erro: 'Tempo esgotado aguardando o login gov.br.' });
      aguardando = null;
    }
    const r = lerJSON(RESULTADO_KEY);
    if (!r || gravando) return;
    const cli = sb();
    if (!cli) return;
    const { data: sess } = await cli.auth.getSession();
    if (!sess || !sess.session) return;
    gravando = true;
    let final;
    try {
      if (!r.ok) {
        final = r;
      } else {
        const args = {
          p_ambiente: r.ambiente, p_tipo: r.tipo, p_conselho: r.conselho, p_uf: r.uf, p_documento: r.documento,
          p_numeros: r.numeros && r.numeros.length ? r.numeros : null,
          p_inicio: r.inicio || null, p_fim: r.fim || null,
        };
        const { data, error } = await cli.rpc('sncr_registrar_numeracoes', args);
        if (error) {
          // Mantém o resultado guardado para tentar de novo: os números já
          // foram consumidos no SNCR e contam no limite diário/mensal.
          final = { ok: false, erro: 'Números recebidos do SNCR, mas não foi possível salvá-los: ' + error.message + '. Tente abrir o painel novamente.', pendente: true };
        } else {
          final = Object.assign({}, r, { gravados: data });
        }
      }
      if (!final.pendente) apagar(RESULTADO_KEY);
    } finally {
      gravando = false;
    }
    if (aguardando && (!r.pedidoId || r.pedidoId === aguardando.pedidoId)) {
      clearInterval(aguardando.timer);
      aguardando.resolve(final);
      aguardando = null;
    } else if (final.ok) {
      toast(`SNCR: ${final.gravados} número(s) de ${final.tipo} salvos.`, 'success');
    }
    return final;
  }

  window.addEventListener('message', (ev) => {
    if (ev.origin !== location.origin || !ev.data || ev.data.type !== MESSAGE_TYPE) return;
    verificarResultado();
  });
  window.addEventListener('storage', (ev) => { if (ev.key === RESULTADO_KEY && ev.newValue) verificarResultado(); });
  // Resultado que ficou para trás (aba fechada antes de gravar).
  setTimeout(() => { if (lerJSON(RESULTADO_KEY)) verificarResultado(); }, 4000);

  /* ---------- painel ---------- */
  async function dadosDoMedico() {
    try {
      const { data } = await sb().auth.getUser();
      const m = (data && data.user && data.user.user_metadata) || {};
      let num = String(m.crm_numero || '').trim(), uf = String(m.crm_uf || '').trim().toUpperCase();
      if (!num && m.crm) {
        const mm = String(m.crm).match(/(\d+)\D*([A-Za-z]{2})?/);
        if (mm) { num = mm[1]; uf = uf || (mm[2] || '').toUpperCase(); }
      }
      return { conselho: String(m.conselho || 'CRM').toUpperCase(), documento: num, uf };
    } catch (_) { return { conselho: 'CRM', documento: '', uf: '' }; }
  }

  async function abrirPainel(opts) {
    opts = opts || {};
    const med = await dadosDoMedico();
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px';
    const inp = 'width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:12.5px;box-sizing:border-box';
    const lab = 'display:block;font-size:11px;font-weight:700;color:#334155;margin:0 0 4px';
    const tipoIni = TIPOS[opts.tipo] ? opts.tipo : 'NRB';
    ov.innerHTML = `
      <div style="background:#fff;border-radius:14px;max-width:560px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:20px 22px;box-shadow:0 20px 60px rgba(0,0,0,.25)">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <i class="ti ti-numbers" style="font-size:20px;color:#0E6E5D"></i>
          <h3 style="font-size:15px;font-weight:700;color:#0f172a;margin:0;flex:1">Numeração SNCR (Anvisa)</h3>
          <button data-k="fechar" style="border:none;background:none;font-size:18px;color:#64748b;cursor:pointer"><i class="ti ti-x"></i></button>
        </div>
        ${AMBIENTE === 'hmg' ? `<div style="font-size:11.5px;color:#854d0e;background:#fefce8;border:1px solid #fde68a;border-radius:8px;padding:7px 10px;margin-bottom:10px">
          <strong>Ambiente de treinamento.</strong> Os números obtidos aqui servem só para testar a integração e não têm validade para dispensação.</div>` : ''}
        <div data-k="saldo" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin-bottom:14px;font-size:12px;color:#64748b">Carregando saldo…</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div style="grid-column:1/-1">
            <label style="${lab}">Tipo de receita</label>
            <select data-k="tipo" style="${inp}">
              ${Object.keys(TIPOS).map(t => `<option value="${t}" ${t === tipoIni ? 'selected' : ''}>${t} — ${esc(TIPOS[t].rotulo)}</option>`).join('')}
            </select>
          </div>
          <div data-k="qtd-box">
            <label style="${lab}">Quantidade (10 a 50)</label>
            <input data-k="qtd" type="number" min="10" max="50" value="10" style="${inp}" />
          </div>
          <div>
            <label style="${lab}">Conselho</label>
            <select data-k="conselho" style="${inp}">${CONSELHOS.map(c => `<option ${c === med.conselho ? 'selected' : ''}>${c}</option>`).join('')}</select>
          </div>
          <div>
            <label style="${lab}">Nº de inscrição</label>
            <input data-k="documento" type="text" inputmode="numeric" value="${esc(med.documento)}" style="${inp}" />
          </div>
          <div>
            <label style="${lab}">UF do conselho</label>
            <select data-k="uf" style="${inp}"><option value="">—</option>${UFS.map(u => `<option ${u === med.uf ? 'selected' : ''}>${u}</option>`).join('')}</select>
          </div>
        </div>
        <div data-k="regra" style="font-size:11.5px;line-height:1.5;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;margin:12px 0 0"></div>
        <div data-k="msg" style="display:none;font-size:12px;border-radius:8px;padding:8px 10px;margin-top:10px"></div>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px">
          <button data-k="cancelar" style="padding:9px 16px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#475569;font-size:13px;cursor:pointer">Fechar</button>
          <button data-k="solicitar" style="padding:9px 16px;border-radius:8px;border:none;background:#0E6E5D;color:#fff;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:6px">
            <i class="ti ti-login"></i> Entrar com gov.br e solicitar</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const q = (s) => ov.querySelector(`[data-k="${s}"]`);
    const fechar = () => ov.remove();
    q('fechar').onclick = fechar;
    q('cancelar').onclick = fechar;

    const msg = (texto, tipo) => {
      const el = q('msg');
      const cores = { erro: ['#fef2f2', '#fecaca', '#b91c1c'], ok: ['#f0fdf4', '#bbf7d0', '#166534'], info: ['#eff6ff', '#bfdbfe', '#1e40af'] }[tipo || 'info'];
      el.style.cssText += `;display:block;background:${cores[0]};border:1px solid ${cores[1]};color:${cores[2]}`;
      el.innerHTML = texto;
    };

    const atualizarRegra = () => {
      const t = q('tipo').value;
      const notif = TIPOS[t].notificacao;
      q('qtd-box').style.display = notif ? '' : 'none';
      q('regra').innerHTML = notif
        ? `Notificações: <strong>no máximo 50 números por tipo, por dia</strong>, e só dos números já autorizados ao seu CPF pela Vigilância Sanitária. Peça apenas o necessário — números pedidos ficam presos a esta plataforma e deixam de estar disponíveis em outras.`
        : `Receita de Controle Especial / retenção: cada pedido gera um <strong>bloco de 1.000 números</strong>, com limite de <strong>3 pedidos (3.000 números) por mês</strong> por tipo. Peça um novo bloco só quando o atual estiver acabando.`;
    };
    q('tipo').onchange = atualizarRegra;
    atualizarRegra();

    const carregarSaldo = async () => {
      try {
        const s = await saldo();
        q('saldo').innerHTML = Object.keys(TIPOS).map(t => `
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:6px 9px">
            <div style="font-size:10.5px;color:#64748b;font-weight:600">${t}</div>
            <div style="font-size:15px;font-weight:700;color:${s[t] ? '#0f172a' : '#94a3b8'}">${(s[t] || 0).toLocaleString('pt-BR')}</div>
            <div style="font-size:10px;color:#94a3b8">disponíveis</div>
          </div>`).join('');
      } catch (_) {
        q('saldo').textContent = 'Não foi possível carregar o saldo.';
      }
    };
    carregarSaldo();
    if (lerJSON(RESULTADO_KEY)) verificarResultado().then(carregarSaldo);

    q('solicitar').onclick = async () => {
      const btn = q('solicitar');
      let p;
      try {
        p = solicitar({
          tipo: q('tipo').value, quantidade: q('qtd').value,
          conselho: q('conselho').value, uf: q('uf').value, documento: q('documento').value,
        });
      } catch (e) {
        msg(esc(e.message), 'erro');
        return;
      }
      btn.disabled = true; btn.style.opacity = '.6';
      msg('Conclua o login gov.br na nova aba. Esta janela atualiza sozinha quando terminar.', 'info');
      try {
        const r = await p;
        if (r.ok) {
          const det = r.inicio ? `${esc(r.inicio)} a ${esc(r.fim)}` : `${(r.numeros || []).length} número(s)`;
          msg(`<strong>${r.gravados} número(s) de ${esc(r.tipo)} salvos</strong> (${det}).${r.mensagem ? '<br>' + esc(r.mensagem) : ''}${r.saldo != null ? `<br>Saldo no SNCR para este tipo: ${esc(r.saldo)}.` : ''}`, 'ok');
          carregarSaldo();
        } else {
          msg(esc(r.erro || 'O SNCR recusou o pedido.'), 'erro');
        }
      } catch (e) {
        msg(esc(e.message || String(e)), 'erro');
      } finally {
        btn.disabled = false; btn.style.opacity = '';
      }
    };
  }

  window.SNCR = {
    AMBIENTE, TIPOS, DE_CATEGORIA, CNPJ_PLATAFORMA,
    saldo, reservar, concluir, solicitar, abrirPainel, montarPedido,
    tipoDaCategoria: (cat) => DE_CATEGORIA[cat] || null,
  };
})();
