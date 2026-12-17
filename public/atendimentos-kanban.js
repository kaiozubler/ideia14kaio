/* ============================================================
   ATENDIMENTOS — kanban da tela inicial (fluxo do paciente na clínica)
   Etapas configuráveis em atendimento_etapas; cada card é uma linha de
   atendimento_fluxo (criada no primeiro movimento de uma consulta da agenda
   ou num encaixe). O "tipo" da etapa dá a semântica:
     agendado    consultas da agenda que ainda não chegaram (atraso)
     espera      paciente na clínica aguardando (tempo de espera)
     triagem     enfermagem: sinais vitais + classificação de risco
     consultorio com o médico
     concluido   destino do "Finalizar atendimento" do prontuário
   Migração: supabase/migrations/20261008120000_atendimentos_kanban_triagem.sql
   ============================================================ */
(function () {
  const TIPOS = {
    agendado: { label: "Agendados (entrada da agenda)", icon: "ti-calendar-time" },
    espera: { label: "Sala de espera", icon: "ti-armchair" },
    triagem: { label: "Triagem", icon: "ti-heart-rate-monitor" },
    consultorio: { label: "Consultório", icon: "ti-stethoscope" },
    concluido: { label: "Concluído", icon: "ti-circle-check" },
    personalizada: { label: "Personalizada", icon: "ti-layout-kanban" },
  };
  const ACOES = {
    chegada: { label: "Registrar chegada", icon: "ti-door-enter" },
    entrada: { label: "Dar entrada", icon: "ti-login" },
    triagem: { label: "Fazer triagem", icon: "ti-heart-rate-monitor" },
    atender: { label: "Chamar para o consultório", icon: "ti-stethoscope" },
    finalizar: { label: "Finalizar atendimento", icon: "ti-circle-check" },
    cobrar: { label: "Cobrar", icon: "ti-cash" },
    confirmar: { label: "Enviar confirmação", icon: "ti-brand-whatsapp" },
    reagendar: { label: "Reagendar", icon: "ti-calendar-event" },
    prontuario: { label: "Abrir prontuário", icon: "ti-file-text" },
  };
  const RISCOS = {
    vermelho: { label: "Emergência", cor: "#dc2626", alvo: 0, ordem: 0 },
    laranja: { label: "Muito urgente", cor: "#ea580c", alvo: 10, ordem: 1 },
    amarelo: { label: "Urgente", cor: "#ca8a04", alvo: 60, ordem: 2 },
    verde: { label: "Pouco urgente", cor: "#16a34a", alvo: 120, ordem: 3 },
    azul: { label: "Não urgente", cor: "#2563eb", alvo: 240, ordem: 4 },
  };
  const MEIOS = ["PIX", "Dinheiro", "Cartão de débito", "Cartão de crédito", "Transferência", "Boleto"];
  const CONVENIOS = ["Particular", "SUS", "Unimed", "Bradesco", "Amil", "SulAmérica", "Hapvida"];
  const AG_OCULTOS = ["cancelado", "cancelada", "reagendado", "faltou"];

  const S = {
    etapas: [],
    fluxo: [],
    lanc: {},
    produtos: [],
    filtro: "hoje",
    carregado: false,
    recarga: null,
    pendente: false,
    offset: 0,
    canal: null,
    movidosAqui: {},
    arrastando: null,
    atendendo: null,
    modal: null,
  };

  /* ---------- utilidades ---------- */
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const agora = () => Date.now() + S.offset;
  const agoraIso = () => new Date(agora()).toISOString();
  const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—");
  const ddmm = (iso) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const hojeIso = () => {
    const d = new Date(agora());
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  const minutosDesde = (iso) => (iso ? Math.max(0, Math.floor((agora() - new Date(iso).getTime()) / 60000)) : 0);
  const dur = (min) => (min < 60 ? min + " min" : Math.floor(min / 60) + "h" + String(min % 60).padStart(2, "0"));
  const dinheiro = (v) => "R$ " + (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const toast = (m, t) => (typeof showToast === "function" ? showToast(m, t) : console.log(m));
  const db = () => window.sb;
  const listaPacientes = () => (typeof patients !== "undefined" && Array.isArray(patients) ? patients : []);
  const listaAgendamentos = () => (typeof AGENDAMENTOS !== "undefined" && Array.isArray(AGENDAMENTOS) ? AGENDAMENTOS : []);
  const usuarioAtual = () => (typeof currentUser !== "undefined" ? currentUser : null);
  function nomeUsuario() {
    const u = usuarioAtual();
    return (u && ((u.user_metadata && u.user_metadata.full_name) || u.email)) || "";
  }
  function lsGet(k) {
    try {
      return JSON.parse(localStorage.getItem(k) || "null");
    } catch (e) {
      return null;
    }
  }
  function lsSet(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }

  /* ---------- papel e triagem ---------- */
  // Papel vem de minha_clinica (medicopilot.html). O banco já barra o que
  // cada papel não pode ler/gravar; aqui só não oferecemos a ação.
  const ACOES_POR_PAPEL = {
    secretaria: ["chegada", "entrada", "atender", "finalizar", "cobrar", "confirmar", "reagendar"],
    enfermeiro: ["chegada", "triagem", "atender"],
  };
  const papel = () => (window.CLINICA && window.CLINICA.papel) || "medico";
  const ehMedico = () => papel() === "medico";
  const triagemAtiva = () => !window.CLINICA || window.CLINICA.triagem_ativa !== false;
  function acaoPermitida(a) {
    if (ehMedico()) return true;
    return (ACOES_POR_PAPEL[papel()] || []).includes(a);
  }

  /* ---------- etapas ---------- */
  // S.todasEtapas inclui a triagem mesmo com a chave desligada: cards e
  // encaminhamentos que apontam para ela seguem para a etapa seguinte.
  const etapaOculta = (e) => e && e.tipo === "triagem" && !triagemAtiva();
  function etapaVisivel(id) {
    let e = (S.todasEtapas || []).find((x) => x.id === id) || null;
    for (let i = 0; e && etapaOculta(e) && i < 5; i++) {
      e = e.encaminhar_para ? (S.todasEtapas || []).find((x) => x.id === e.encaminhar_para) || null : null;
    }
    return e && !etapaOculta(e) ? S.etapas.find((x) => x.id === e.id) || null : null;
  }
  const etapa = (id) => etapaVisivel(id);
  const etapaTipo = (tipo) => S.etapas.find((e) => e.tipo === tipo) || null;
  function etapaSeguinte(e) {
    const i = S.etapas.indexOf(e);
    return i >= 0 && i < S.etapas.length - 1 ? S.etapas[i + 1] : null;
  }
  function podeMover(de, para) {
    if (!de || !para || de.id === para.id) return false;
    return !de.destinos_permitidos || !de.destinos_permitidos.length || de.destinos_permitidos.includes(para.id);
  }
  // Para onde o card vai depois que uma ação termina: o encaminhamento da
  // etapa vale para o atalho dela; chamar e finalizar têm destino próprio.
  function destinoApos(acao, e) {
    if (e && e.atalho === acao && e.encaminhar_para && etapa(e.encaminhar_para)) return etapa(e.encaminhar_para);
    if (acao === "atender" && (!e || e.tipo !== "consultorio")) return etapaTipo("consultorio");
    if (acao === "finalizar" && (!e || e.tipo !== "concluido")) return etapaTipo("concluido");
    if (acao === "chegada" && e && e.tipo === "agendado") return etapaSeguinte(e);
    return null;
  }

  /* ---------- período ---------- */
  function intervalo() {
    const now = new Date(agora());
    const ini = new Date(now);
    ini.setHours(0, 0, 0, 0);
    const fim = new Date(now);
    fim.setHours(23, 59, 59, 999);
    const dia = ini.getDay();
    const seg = dia === 0 ? -6 : 1 - dia;
    const semana = (desloc) => {
      const s = new Date(ini);
      s.setDate(s.getDate() + seg + desloc);
      const e = new Date(s);
      e.setDate(e.getDate() + 6);
      e.setHours(23, 59, 59, 999);
      return [s, e];
    };
    if (S.filtro === "semana") return semana(0);
    if (S.filtro === "proxsemana") return semana(7);
    if (S.filtro === "anterior") return semana(-7);
    if (S.filtro === "mes") return [new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)];
    if (S.filtro === "custom") {
      const f = $("atd-custom-from") && $("atd-custom-from").value;
      const t = $("atd-custom-to") && $("atd-custom-to").value;
      return [f ? new Date(f + "T00:00:00") : new Date(0), t ? new Date(t + "T23:59:59") : new Date(8640000000000000)];
    }
    return [ini, fim];
  }

  /* ---------- carga ---------- */
  async function carregar() {
    const sb = db();
    if (!sb || !usuarioAtual()) return;
    const { data: etapas, error: eErr } = await sb.rpc("atendimento_etapas_garantir");
    if (eErr) {
      console.error("[kanban] etapas", eErr);
      toast("Não foi possível carregar as etapas do kanban", "error");
      return;
    }
    S.todasEtapas = etapas || [];
    S.etapas = S.todasEtapas.filter((e) => !etapaOculta(e));
    const [ini, fim] = intervalo();
    const [{ data: fluxo, error: fErr }] = await Promise.all([
      sb
        .from("atendimento_fluxo")
        .select("*")
        .gte("agendado_para", ini.toISOString())
        .lte("agendado_para", fim.toISOString())
        .order("agendado_para", { ascending: true }),
      typeof loadAgendamentos === "function" ? loadAgendamentos() : Promise.resolve(),
    ]);
    if (fErr) console.error("[kanban] fluxo", fErr);
    S.fluxo = fluxo || [];
    S.lanc = {};
    await Promise.all([carregarCobrancas(S.fluxo.map((f) => f.lancamento_id).filter(Boolean)), carregarProdutos()]);
    S.carregado = true;
    render();
    ligarTempoReal();
  }
  // Situação das cobranças dos cards pela RPC, porque a enfermagem não lê
  // lancamentos_financeiros e também precisa ver o cifrão e a trava.
  async function carregarCobrancas(ids) {
    if (!ids.length) return;
    const { data, error } = await db().rpc("atendimento_cobrancas", { p_ids: ids });
    if (error) {
      console.error("[kanban] cobranças", error);
      return;
    }
    (data || []).forEach((r) => (S.lanc[r.id] = r));
  }
  async function carregarProdutos() {
    const { data, error } = await db().from("servicos_produtos").select("id,nome,descricao,valor,desconto_max,desconto_max_tipo,padrao").eq("ativo", true).order("nome");
    if (error) {
      if (error.code !== "42P01") console.error("[kanban] produtos", error);
      S.produtos = [];
      return;
    }
    S.produtos = data || [];
  }
  const produtoPadrao = () => S.produtos.find((p) => p.padrao) || null;

  // Agrupa recargas disparadas em sequência (tempo real + ação local).
  function recarregar() {
    if (S.recarga) {
      S.pendente = true;
      return S.recarga;
    }
    S.recarga = carregar()
      .catch((e) => console.error("[kanban]", e))
      .finally(() => {
        S.recarga = null;
        if (S.pendente) {
          S.pendente = false;
          recarregar();
        }
      });
    return S.recarga;
  }

  function ligarTempoReal() {
    const sb = db();
    if (S.canal || !sb || !sb.channel) return;
    let t = null;
    const agendar = () => {
      clearTimeout(t);
      t = setTimeout(recarregar, 400);
    };
    S.canal = sb
      .channel("atendimentos-kanban")
      .on("postgres_changes", { event: "*", schema: "public", table: "atendimento_fluxo" }, (p) => {
        avisarEntrada(p.new);
        agendar();
        const pac = typeof currentPatient !== "undefined" && currentPatient;
        if (pac && p.new && p.new.paciente_id === pac.id && ehMedico()) triagemBanner(pac.id);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "agendamentos" }, agendar)
      .on("postgres_changes", { event: "*", schema: "public", table: "lancamentos_financeiros" }, (p) => {
        const id = (p.new && p.new.id) || (p.old && p.old.id);
        if (id && S.fluxo.some((f) => f.lancamento_id === id)) agendar();
      })
      .subscribe();
  }

  // Gatilho "Notificar a equipe": a mesma conta aberta na recepção, na
  // enfermagem e no consultório recebe o aviso quando o card entra na etapa.
  function avisarEntrada(novo) {
    if (!novo || !novo.id) return;
    const antes = S.fluxo.find((f) => f.id === novo.id);
    if (antes && antes.etapa_id === novo.etapa_id) return;
    if (S.movidosAqui[novo.id] && Date.now() - S.movidosAqui[novo.id] < 8000) return;
    const e = etapa(novo.etapa_id);
    if (!e || !e.gatilho_notificar) return;
    const msg = (novo.paciente_nome || "Paciente") + " entrou em " + e.nome;
    toast(msg, "success");
    try {
      if (window.Notification && Notification.permission === "granted") new Notification("Atendimentos", { body: msg });
    } catch (e2) {}
  }

  /* ---------- cards ---------- */
  function montarCards() {
    const [ini, fim] = intervalo();
    const ags = listaAgendamentos();
    const agPorId = {};
    ags.forEach((a) => (agPorId[a.id] = a));
    const pacPorId = {};
    listaPacientes().forEach((p) => (pacPorId[p.id] = p));
    const primeira = S.etapas.find((e) => e.tipo !== "agendado") || S.etapas[0];
    const cards = [];
    const comFluxo = new Set();
    S.fluxo.forEach((f) => {
      const ag = f.agendamento_id ? agPorId[f.agendamento_id] : null;
      if (f.agendamento_id) comFluxo.add(f.agendamento_id);
      if (f.faltou_em) return;
      if (ag && AG_OCULTOS.includes(String(ag.status || "").toLowerCase()) && !f.chegada_em) return;
      let e = etapa(f.etapa_id);
      if (!e) e = f.finalizado_em ? etapaTipo("concluido") : primeira;
      if (!e) return;
      cards.push(montarCard(f, ag, e, pacPorId));
    });
    const eAg = etapaTipo("agendado");
    if (eAg) {
      ags.forEach((a) => {
        if (comFluxo.has(a.id)) return;
        if (AG_OCULTOS.includes(String(a.status || "agendado").toLowerCase())) return;
        if (["atendido", "compareceu"].includes(String(a.status || "").toLowerCase())) return;
        const d = new Date(a.data_hora);
        if (d < ini || d > fim) return;
        cards.push(montarCard(null, a, eAg, pacPorId));
      });
    }
    return cards;
  }
  function montarCard(f, ag, e, pacPorId) {
    const pid = (f && f.paciente_id) || (ag && ag.paciente_id) || null;
    const p = pid ? pacPorId[pid] : null;
    const nome = (p && p.name) || (f && f.paciente_nome) || (ag && ag.paciente_nome) || "Paciente";
    return {
      key: f ? f.id : "ag:" + ag.id,
      f,
      ag,
      etapa: e,
      pacienteId: pid,
      nome,
      init: (p && p.init) || nome.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase(),
      horario: (f && f.agendado_para) || (ag && ag.data_hora),
      medico: (f && f.medico) || (ag && ag.medico_nome) || "",
      motivo: (f && (f.motivo || f.especialidade)) || (ag && (ag.motivo || ag.especialidade)) || "",
      modalidade: (f && f.modalidade) || (ag && ag.modalidade) || "presencial",
      desde: f ? f.etapa_desde : null,
      risco: f && f.risco,
      lanc: f && f.lancamento_id ? S.lanc[f.lancamento_id] : null,
    };
  }
  const cardPorKey = (k) => montarCards().find((c) => c.key === k) || null;

  // Cobrança que vale para o card: o lançamento ligado a ele ou, num agendado
  // ainda sem card, a prevista pelo produto padrão (o banco a cria quando o
  // card nasce).
  function cobranca(c) {
    if (c.lanc) return c.lanc;
    const p = !c.f && produtoPadrao();
    return p ? { valor: p.valor, pago: false, prevista: true, produto_id: p.id } : null;
  }
  // A etapa atual exige pagamento e o destino fica adiante dela.
  function travadoPorPagamento(c, destino) {
    const e = c.etapa;
    if (!e || !e.exige_pagamento || !destino) return false;
    const de = (S.todasEtapas || S.etapas).find((x) => x.id === e.id);
    const para = (S.todasEtapas || S.etapas).find((x) => x.id === destino.id);
    if (de && para && para.ordem <= de.ordem) return false;
    const cb = cobranca(c);
    return !(cb && cb.pago && !cb.prevista);
  }
  function avisarPagamentoPendente(c) {
    toast('Pagamento pendente: "' + c.etapa.nome + '" só libera ' + c.nome.split(" ")[0] + " após o pagamento", "error");
    if (S.semModalPagamento) return;
    const cb = cobranca(c);
    if (cb && !cb.prevista && acaoPermitida("cobrar")) abrirCobrar(c, true);
    else if (acaoPermitida("cobrar")) abrirAdicionarCobranca(c);
  }
  function mensagemErro(e) {
    const m = String((e && e.message) || e || "");
    if (m.includes("pagamento_pendente")) return "Pagamento pendente: esta etapa só libera o paciente após o pagamento";
    if (m.includes("desconto_acima_do_maximo")) return "Desconto acima do máximo permitido" + (e.details ? " (" + dinheiro(e.details) + ")" : "");
    if (m.includes("desconto_invalido")) return "Desconto inválido";
    if (m.includes("produto_invalido")) return "Produto não encontrado";
    return m;
  }

  function atrasoMin(c) {
    if (c.etapa.tipo !== "agendado" || (c.f && c.f.chegada_em)) return 0;
    const tol = c.etapa.limite_minutos || 10;
    const m = Math.floor((agora() - new Date(c.horario).getTime()) / 60000);
    return m > tol ? m : 0;
  }
  function nivelTempo(min, lim) {
    if (!lim) return "neutral";
    if (min >= lim) return "bad";
    if (min >= lim * 0.6) return "warn";
    return "ok";
  }
  function ordenar(lista, e) {
    if (e.tipo === "agendado") return lista.sort((a, b) => new Date(a.horario) - new Date(b.horario));
    if (e.tipo === "concluido")
      return lista.sort((a, b) => new Date((b.f && b.f.finalizado_em) || b.desde || 0) - new Date((a.f && a.f.finalizado_em) || a.desde || 0));
    const ordemRisco = (c) => (c.risco ? RISCOS[c.risco].ordem : 9);
    return lista.sort((a, b) => ordemRisco(a) - ordemRisco(b) || new Date(a.desde || a.horario) - new Date(b.desde || b.horario));
  }

  /* ---------- render ---------- */
  function render() {
    const board = $("ak-board");
    if (!board) return;
    if (!S.carregado) {
      board.innerHTML = '<div class="ak-loading"><i class="ti ti-loader-2"></i> Carregando atendimentos…</div>';
      return;
    }
    const q = (($("atd-search-input") && $("atd-search-input").value) || "").trim().toLowerCase();
    const todos = montarCards();
    const cards = q ? todos.filter((c) => c.nome.toLowerCase().includes(q)) : todos;
    renderResumo(todos);
    board.innerHTML =
      S.etapas
        .map((e) => {
          const lista = ordenar(cards.filter((c) => c.etapa.id === e.id), e);
          const tipo = TIPOS[e.tipo] || TIPOS.personalizada;
          return (
            '<div class="ak-col" data-etapa="' + e.id + '" style="--ak-cor:' + esc(e.cor) + '">' +
            '<div class="ak-col-hd"><span class="ak-col-dot"></span>' +
            '<span class="ak-col-title" title="' + esc(tipo.label) + '">' + esc(e.nome) + "</span>" +
            (e.exige_pagamento ? '<span class="ak-col-lock" title="Não avança sem pagamento realizado"><i class="ti ti-lock-dollar"></i></span>' : "") +
            '<span class="ak-col-ct">' + lista.length + "</span>" +
            (ehMedico() ? '<button class="ak-col-cfg" title="Configurar etapa" onclick="AK.configurar(\'' + e.id + '\')"><i class="ti ti-adjustments-horizontal"></i></button>' : "") + "</div>" +
            '<div class="ak-col-body">' +
            (lista.length ? lista.map(cardHtml).join("") : '<div class="ak-empty"><i class="ti ' + tipo.icon + '"></i>Nenhum paciente</div>') +
            "</div></div>"
          );
        })
        .join("") +
      (ehMedico() ? '<button class="ak-col-new" onclick="AK.configurar(null)"><i class="ti ti-plus"></i><span>Nova etapa</span></button>' : "");
    ligarArrastar();
  }

  function renderResumo(cards) {
    const el = $("ak-resumo");
    if (!el) return;
    const [ini, fim] = intervalo();
    const atrasados = cards.filter((c) => atrasoMin(c) > 0);
    const aguardando = cards.filter((c) => ["espera", "triagem", "personalizada"].includes(c.etapa.tipo));
    const maior = aguardando.slice().sort((a, b) => new Date(a.desde) - new Date(b.desde))[0];
    const consultorio = cards.filter((c) => c.etapa.tipo === "consultorio");
    const atendidos = cards.filter((c) => c.etapa.tipo === "concluido");
    const esperas = atendidos
      .filter((c) => c.f && c.f.chegada_em && c.f.chamado_em)
      .map((c) => (new Date(c.f.chamado_em) - new Date(c.f.chegada_em)) / 60000);
    const media = esperas.length ? Math.round(esperas.reduce((s, v) => s + v, 0) / esperas.length) : null;
    const faltas =
      listaAgendamentos().filter((a) => {
        const d = new Date(a.data_hora);
        return String(a.status || "").toLowerCase() === "faltou" && d >= ini && d <= fim;
      }).length;
    const aChegar = cards.filter((c) => c.etapa.tipo === "agendado");
    const agendados = aChegar.length;
    const proximo = aChegar
      .filter((c) => new Date(c.horario).getTime() >= agora())
      .sort((a, b) => new Date(a.horario) - new Date(b.horario))[0];
    const chip = (cls, icon, num, label, sub, alvo) =>
      '<button class="ak-stat ' + cls + '"' + (alvo ? ' onclick="AK.focar(\'' + alvo + "')\"" : "") + ">" +
      '<span class="ak-stat-ic"><i class="ti ' + icon + '"></i></span>' +
      '<span class="ak-stat-tx"><b>' + num + "</b><span>" + label + "</span>" + (sub ? "<small>" + sub + "</small>" : "") + "</span></button>";
    el.innerHTML =
      chip("sky", "ti-calendar-time", agendados, "a chegar", proximo ? "próximo: " + esc(proximo.nome.split(" ")[0]) + " " + hhmm(proximo.horario) : "", "agendado") +
      chip(atrasados.length ? "rose" : "slate", "ti-clock-exclamation", atrasados.length, "atrasados",
        atrasados.length ? esc(atrasados.slice(0, 2).map((c) => c.nome.split(" ")[0] + " +" + dur(atrasoMin(c))).join(" · ")) : "", "agendado") +
      chip("amber", "ti-armchair", aguardando.length, "aguardando",
        maior ? "maior espera: " + esc(maior.nome.split(" ")[0]) + " · " + dur(minutosDesde(maior.desde)) : "", "espera") +
      chip("violet", "ti-stethoscope", consultorio.length, "no consultório",
        consultorio.length ? esc(consultorio.map((c) => c.nome.split(" ")[0] + " " + dur(minutosDesde(c.desde))).slice(0, 2).join(" · ")) : "", "consultorio") +
      chip("emerald", "ti-circle-check", atendidos.length, "atendidos", media != null ? "espera média " + dur(media) : "", "concluido") +
      (faltas ? chip("slate", "ti-user-x", faltas, faltas === 1 ? "falta" : "faltas", "", null) : "");
  }

  function cardHtml(c) {
    const e = c.etapa;
    const f = c.f;
    const linhas = [];
    const badges = [];
    if (e.tipo === "agendado") {
      linhas.push('<span><i class="ti ti-clock"></i>' + hhmm(c.horario) + (S.filtro === "hoje" ? "" : " · " + ddmm(c.horario)) + "</span>");
      const atraso = atrasoMin(c);
      if (atraso) badges.push('<span class="ak-badge bad"><i class="ti ti-clock-exclamation"></i><span class="ak-atraso" data-hora="' + esc(c.horario) + '">Atrasado ' + dur(atraso) + "</span></span>");
      const st = String((c.ag && c.ag.status) || "").toLowerCase();
      if (c.ag) {
        if (st === "confirmado") badges.push('<span class="ak-badge ok"><i class="ti ti-check"></i>Confirmado</span>');
        else if (st === "confirmacao_enviada") badges.push('<span class="ak-badge warn"><i class="ti ti-send"></i>Confirmação enviada</span>');
        else badges.push('<span class="ak-badge neutral"><i class="ti ti-help-circle"></i>Sem confirmação</span>');
      }
    } else if (e.tipo === "concluido") {
      linhas.push('<span><i class="ti ti-circle-check"></i>Atendido ' + hhmm((f && f.finalizado_em) || c.desde) + "</span>");
      if (f && f.chegada_em && f.chamado_em)
        linhas.push('<span title="Da chegada até ser chamado"><i class="ti ti-hourglass"></i>esperou ' + dur(Math.round((new Date(f.chamado_em) - new Date(f.chegada_em)) / 60000)) + "</span>");
      if (f && f.chamado_em && f.finalizado_em)
        linhas.push('<span title="Tempo no consultório"><i class="ti ti-stethoscope"></i>' + dur(Math.round((new Date(f.finalizado_em) - new Date(f.chamado_em)) / 60000)) + "</span>");
    } else {
      const min = minutosDesde(c.desde);
      const verbo = e.tipo === "consultorio" ? "com o médico há" : "aguardando há";
      badges.push(
        '<span class="ak-badge ' + nivelTempo(min, e.limite_minutos) + '"><i class="ti ' + (e.tipo === "consultorio" ? "ti-stethoscope" : "ti-hourglass") + '"></i>' +
        '<span class="ak-timer" data-desde="' + esc(c.desde) + '" data-lim="' + (e.limite_minutos || "") + '" data-verbo="' + verbo + '">' + verbo + " " + dur(min) + "</span></span>",
      );
      linhas.push('<span><i class="ti ti-calendar"></i>' + (f && f.agendamento_id ? "agendado " + hhmm(c.horario) : "encaixe") + "</span>");
      if (f && f.chegada_em) linhas.push('<span><i class="ti ti-door-enter"></i>chegou ' + hhmm(f.chegada_em) + "</span>");
    }
    if (c.risco) badges.push('<span class="ak-badge risco" style="--rc:' + RISCOS[c.risco].cor + '"><span class="dot"></span>' + RISCOS[c.risco].label + "</span>");
    const cb = cobranca(c);
    const cifrao =
      cb && (Number(cb.valor) > 0 || cb.pago)
        ? '<span class="ak-cifrao ' + (cb.pago ? "pago" : "aberto") + '" title="' +
          esc(dinheiro(cb.valor) + (cb.pago ? " · pago" : cb.prevista ? " · previsto (produto padrão)" : " · em aberto")) +
          '"><i class="ti ti-currency-dollar"></i></span>'
        : "";
    const obs = c.ag && c.ag.observacoes;
    if (obs) linhas.push('<span class="ak-obs" title="' + esc(obs) + '"><i class="ti ti-message"></i>' + esc(obs.length > 60 ? obs.slice(0, 60) + "…" : obs) + "</span>");
    const acao = e.atalho && acaoDisponivel(e.atalho, c) ? e.atalho : "";
    const cta = acao
      ? '<button class="ak-cta" onclick="event.stopPropagation();AK.acao(\'' + acao + "','" + c.key + '\')"><i class="ti ' + ACOES[acao].icon + '"></i>' + ACOES[acao].label + "</button>"
      : "";
    const sub = [c.medico, c.motivo].filter(Boolean).map(esc).join(" · ") || "Sem médico definido";
    return (
      '<div class="ak-card' + (c.risco ? " has-risco" : "") + '" draggable="true" data-key="' + esc(c.key) + '"' +
      (c.risco ? ' style="--rc:' + RISCOS[c.risco].cor + '"' : "") +
      ' onclick="AK.abrirCard(event,\'' + esc(c.key) + "')\">" +
      '<div class="ak-card-hd"><div class="ak-av">' + esc(c.init || "?") + "</div>" +
      '<div class="ak-id"><div class="ak-name-row"><div class="ak-name">' + esc(c.nome) + "</div>" + cifrao + "</div>" +
      '<div class="ak-sub">' + sub + "</div>" +
      (c.modalidade === "video" ? '<div class="ak-video"><i class="ti ti-video"></i>Vídeo</div>' : "") +
      "</div>" +
      '<button class="ak-menu-btn" title="Ações" onclick="event.stopPropagation();AK.menu(event,\'' + esc(c.key) + "')\"><i class=\"ti ti-dots-vertical\"></i></button></div>" +
      (linhas.length ? '<div class="ak-rows">' + linhas.join("") + "</div>" : "") +
      (badges.length ? '<div class="ak-badges">' + badges.join("") + "</div>" : "") +
      (cta ? '<div class="ak-actions">' + cta + "</div>" : "") +
      "</div>"
    );
  }

  function acaoDisponivel(a, c) {
    if (!acaoPermitida(a)) return false;
    if (a === "triagem" && !triagemAtiva()) return false;
    const f = c.f;
    const st = String((c.ag && c.ag.status) || "").toLowerCase();
    switch (a) {
      case "chegada":
        return !(f && f.chegada_em);
      case "entrada":
        return !(f && f.entrada_em);
      case "triagem":
        return !!c.pacienteId && c.etapa.tipo !== "concluido";
      case "atender":
        return c.etapa.tipo !== "consultorio" && c.etapa.tipo !== "concluido";
      case "finalizar":
        return c.etapa.tipo !== "concluido";
      case "cobrar":
        return !(c.lanc && c.lanc.pago);
      case "confirmar":
        return !!c.ag && c.etapa.tipo === "agendado" && st !== "confirmado";
      case "reagendar":
        return !!c.ag && c.etapa.tipo === "agendado";
      case "prontuario":
        return !!c.pacienteId;
    }
    return false;
  }

  // Atualiza cronômetros sem redesenhar o quadro (não atrapalha o arrastar).
  function tick() {
    if (!$("ak-board") || !S.carregado || document.hidden) return;
    document.querySelectorAll("#ak-board .ak-timer").forEach((el) => {
      const min = minutosDesde(el.dataset.desde);
      el.textContent = el.dataset.verbo + " " + dur(min);
      const b = el.parentElement;
      b.classList.remove("ok", "warn", "bad", "neutral");
      b.classList.add(nivelTempo(min, Number(el.dataset.lim) || 0));
    });
    if (!S.arrastando) renderResumo(montarCards());
  }

  /* ---------- persistência do card ---------- */
  async function garantirFluxo(c) {
    if (c.f) return c.f;
    const ag = c.ag;
    const row = {
      agendamento_id: ag.id,
      paciente_id: ag.paciente_id || null,
      paciente_nome: c.nome,
      etapa_id: c.etapa.id,
      agendado_para: ag.data_hora,
      medico: ag.medico_nome || null,
      especialidade: ag.especialidade || null,
      motivo: ag.motivo || null,
      modalidade: ag.modalidade || null,
    };
    let { data, error } = await db().from("atendimento_fluxo").insert(row).select("*").single();
    if (error && error.code === "23505") {
      ({ data, error } = await db().from("atendimento_fluxo").select("*").eq("agendamento_id", ag.id).single());
    }
    if (error) throw error;
    S.movidosAqui[data.id] = Date.now();
    guardarFluxo(data);
    c.f = data;
    c.key = data.id;
    if (data.lancamento_id && !S.lanc[data.lancamento_id]) await carregarCobrancas([data.lancamento_id]);
    c.lanc = data.lancamento_id ? S.lanc[data.lancamento_id] || null : null;
    return data;
  }
  function guardarFluxo(row) {
    const i = S.fluxo.findIndex((x) => x.id === row.id);
    if (i >= 0) S.fluxo[i] = row;
    else S.fluxo.push(row);
  }
  async function atualizarFluxo(c, patch) {
    const f = await garantirFluxo(c);
    const { data, error } = await db().from("atendimento_fluxo").update(patch).eq("id", f.id).select("*").single();
    if (error) throw error;
    guardarFluxo(data);
    c.f = data;
    return data;
  }
  async function atualizarAgendamento(c, patch) {
    if (!c.ag) return;
    const { error } = await db().from("agendamentos").update(patch).eq("id", c.ag.id);
    if (error) throw error;
    Object.assign(c.ag, patch);
    if (typeof agMapRow === "function" && typeof AG_APTS !== "undefined") {
      AG_APTS = listaAgendamentos().map(agMapRow).sort((a, b) => a.dateObj - b.dateObj);
    }
  }

  // Move o card e executa o que a etapa de destino manda fazer ao entrar.
  async function mover(c, destino, opts) {
    opts = opts || {};
    if (!destino || destino.id === c.etapa.id) return;
    if (travadoPorPagamento(c, destino)) {
      render();
      avisarPagamentoPendente(c);
      return;
    }
    const f = await garantirFluxo(c);
    S.movidosAqui[f.id] = Date.now();
    const de = c.etapa;
    let data;
    try {
      data = await atualizarFluxo(c, { etapa_id: destino.id });
    } catch (err) {
      // Outro computador mudou a cobrança: o banco tem a palavra final.
      if (String(err && err.message).includes("pagamento_pendente")) {
        await recarregar();
        avisarPagamentoPendente(cardPorKey(c.key) || c);
        return;
      }
      throw err;
    }
    S.offset = new Date(data.etapa_desde).getTime() - Date.now();
    c.etapa = destino;
    c.desde = data.etapa_desde;
    render();
    await aoEntrar(c, destino, de, opts);
  }

  async function aoEntrar(c, e, de, opts) {
    if (e.gatilho_confirmar && c.ag && acaoDisponivel("confirmar", c)) await executar("confirmar", c, { silencioso: true, semDestino: true });
    if (e.acao_ao_entrar && e.acao_ao_entrar !== opts.origem) {
      await executar(e.acao_ao_entrar, c, { aoEntrar: true });
    }
    if ((e.gatilho_cobranca || e.exige_pagamento) && !S.semModalPagamento && acaoPermitida("cobrar") && c.lanc && Number(c.lanc.valor) > 0 && !c.lanc.pago && e.acao_ao_entrar !== "cobrar" && opts.origem !== "cobrar") {
      abrirCobrar(c, true);
    }
  }

  async function seguir(c, acao) {
    const d = destinoApos(acao, c.etapa);
    if (d) await mover(c, d, { origem: acao });
    else render();
  }

  /* ---------- ações ---------- */
  async function executar(acao, c, opts) {
    opts = opts || {};
    // Ação da etapa que este papel não faz (ex.: secretária arrasta para a
    // Triagem): o card entra, quem tem o papel executa depois.
    if (!acaoPermitida(acao) || (acao === "triagem" && !triagemAtiva())) {
      if (!opts.aoEntrar) toast("Ação não disponível para o seu perfil", "error");
      else render();
      return;
    }
    try {
      switch (acao) {
        case "chegada":
          return await acaoChegada(c, opts);
        case "entrada":
          return abrirEntrada(c, opts);
        case "triagem":
          return abrirTriagem(c, opts);
        case "atender":
          return await acaoAtender(c, opts);
        case "finalizar":
          return await acaoFinalizar(c, opts);
        case "cobrar":
          return abrirCobrar(c, false);
        case "confirmar":
          return await acaoConfirmar(c, opts);
        case "reagendar":
          return abrirReagendar(c);
        case "prontuario":
          return abrirProntuario(c);
      }
    } catch (e) {
      console.error("[kanban] " + acao, e);
      toast("Não foi possível concluir: " + mensagemErro(e), "error");
    }
  }

  async function registrarPresenca(c) {
    if (!c.ag) return;
    const patch = {};
    if (!c.ag.horario_entrada) patch.horario_entrada = agoraIso();
    if (!["atendido"].includes(String(c.ag.status || "").toLowerCase())) patch.status = "compareceu";
    if (Object.keys(patch).length) await atualizarAgendamento(c, patch);
  }

  // Link de pagamento enviado sozinho (Recebimento online): o servidor só age
  // se a clínica ligou este momento em Serviços e pagamentos.
  function linkAutomatico(momento, c) {
    const lanc = c.lanc || (c.f && c.f.lancamento_id ? S.lanc[c.f.lancamento_id] : null);
    if (!window.Recebimento || !lanc || lanc.pago || !(Number(lanc.valor) > 0)) return;
    window.Recebimento.automatico(momento, { lancamentoId: lanc.id });
  }

  // "Link de pagamento": QR Code PIX + link para o paciente pagar na hora ou
  // receber pelo WhatsApp. Agendado sem card usa o agendamento (o servidor
  // lança o produto padrão ligado a ele).
  function abrirLinkPagamento(c) {
    if (!window.Recebimento) return;
    const p = listaPacientes().find((x) => x.id === c.pacienteId) || {};
    const base = { nome: c.nome, telefone: p.tel || p.telefone || (c.ag && c.ag.telefone) || "" };
    const cb = cobranca(c);
    if (c.lanc && !c.lanc.pago) return window.Recebimento.abrir(Object.assign(base, { lancamentoId: c.lanc.id }));
    if (c.lanc && c.lanc.pago) return toast("A cobrança deste atendimento já está paga", "success");
    if (!c.f && c.ag && cb) return window.Recebimento.abrir(Object.assign(base, { agendamentoId: c.ag.id }));
    toast("Lance a cobrança do atendimento antes de gerar o link", "error");
    abrirAdicionarCobranca(c);
  }

  async function acaoChegada(c, opts) {
    if (!(c.f && c.f.chegada_em)) {
      await atualizarFluxo(c, { chegada_em: agoraIso() });
      await registrarPresenca(c);
      toast(c.nome.split(" ")[0] + " chegou", "success");
      linkAutomatico("chegada", c);
    }
    if (!opts.aoEntrar) await seguir(c, "chegada");
    else render();
  }

  async function acaoAtender(c, opts) {
    if (!c.pacienteId && ehMedico()) {
      toast("Vincule o paciente ao agendamento para abrir o prontuário", "error");
      return;
    }
    const patch = { chamado_em: agoraIso() };
    if (!(c.f && c.f.chegada_em)) patch.chegada_em = patch.chamado_em;
    await atualizarFluxo(c, patch);
    await registrarPresenca(c);
    S.atendendo = c.f.id;
    if (!opts.aoEntrar) await seguir(c, "atender");
    if (ehMedico()) await abrirAtendimento(c);
    else if (!opts.aoEntrar) toast(c.nome.split(" ")[0] + " chamado(a) para o consultório", "success");
  }

  async function acaoFinalizar(c, opts) {
    const patch = { finalizado_em: agoraIso() };
    if (opts.consultaId) patch.consulta_id = opts.consultaId;
    await atualizarFluxo(c, patch);
    if (c.ag) await atualizarAgendamento(c, { status: "atendido" });
    if (S.atendendo === c.f.id) S.atendendo = null;
    linkAutomatico("finalizacao", c);
    if (!opts.aoEntrar) await seguir(c, "finalizar");
    else render();
  }

  async function acaoConfirmar(c, opts) {
    if (!c.ag) return;
    const { data } = await db().auth.getSession();
    const token = data && data.session && data.session.access_token;
    const res = await fetch("/api/comunicacao/confirmar-agendamento", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ agendamento_id: c.ag.id }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(j.message || "Falha ao enviar a confirmação pelo WhatsApp", "error");
      return;
    }
    if (String(c.ag.status || "agendado").toLowerCase() === "agendado") c.ag.status = "confirmacao_enviada";
    if (!opts.silencioso) toast(j.ja_enviado ? "A confirmação já tinha sido enviada" : "Confirmação enviada pelo WhatsApp", "success");
    if (!opts.semDestino && !opts.aoEntrar) await seguir(c, "confirmar");
    else render();
  }

  async function marcarConfirmado(c) {
    await atualizarAgendamento(c, { status: "confirmado" });
    toast("Consulta confirmada", "success");
    render();
  }

  async function marcarFalta(c) {
    if (!confirm("Registrar falta de " + c.nome + "?")) return;
    if (c.ag) await atualizarAgendamento(c, { status: "faltou" });
    if (c.f) await atualizarFluxo(c, { faltou_em: agoraIso() });
    toast("Falta registrada", "success");
    render();
  }

  function abrirProntuario(c) {
    if (!c.pacienteId || typeof openPatient !== "function") {
      toast("Este agendamento não tem paciente cadastrado vinculado", "error");
      return;
    }
    openPatient(c.pacienteId);
  }

  // Paciente entrou no consultório: abre direto o atendimento do card (o que
  // a agenda/encaixe já criou, com agenda e triagem). Se já houver um
  // atendimento em andamento deste mesmo paciente, retoma-o; sem atendimento
  // vinculado, abre um novo. Em teleconsulta, abre também a chamada de vídeo
  // da sala do agendamento (a mesma enviada ao paciente).
  async function abrirAtendimento(c) {
    if (!c.pacienteId || typeof openPatient !== "function" || typeof showNovoAtend !== "function") {
      abrirProntuario(c);
      return;
    }
    const pid = String(c.pacienteId);
    const emAndamento = typeof atendEmAndamento !== "undefined" && atendEmAndamento && atendEmAndamento.dirty &&
      String(atendEmAndamento.patientId) === pid;
    if (emAndamento && typeof continuarAtendimentoGlobal === "function") {
      await continuarAtendimentoGlobal();
    } else {
      await openPatient(c.pacienteId);
      if (typeof currentPatient === "undefined" || !currentPatient || String(currentPatient.id) !== pid) return;
      openTab("atendimentos", null);
      const consultaId = await consultaDoCard(c);
      const abriu = consultaId && typeof window.abrirAtendimentoDaConsulta === "function" && (await window.abrirAtendimentoDaConsulta(consultaId));
      if (!abriu) showNovoAtend();
    }
    if (c.modalidade === "video" && typeof openVideoCall === "function") {
      const jaNaChamada = window.__vcJoined && String(window.__vcActivePatientId) === pid;
      if (!jaNaChamada) openVideoCall();
    }
  }

  // Atendimento (consulta) pré-criado do card: vínculo gravado pelo banco no
  // card ou, antes do card existir, o do agendamento.
  async function consultaDoCard(c) {
    if (c.f && c.f.consulta_id) return c.f.consulta_id;
    if (!c.ag || !ehMedico()) return null;
    const { data } = await db().from("consulta").select("id").eq("agendamento_id", c.ag.id).maybeSingle();
    return (data && data.id) || null;
  }

  /* ---------- modais ---------- */
  function modalHtml(id, icon, grad, titulo, sub, corpo, rodape, largura) {
    return (
      '<div class="modal akm" id="m-' + id + '" style="display:none' + (largura ? ";width:" + largura + "px" : "") + '">' +
      '<div class="mhd"><div class="akm-ic ' + grad + '"><i class="ti ' + icon + '"></i></div>' +
      '<div class="akm-ht"><span class="mhd-title">' + titulo + "</span>" + (sub ? '<span class="akm-sub">' + sub + "</span>" : "") + "</div>" +
      '<button class="mclose" onclick="closeModal()"><i class="ti ti-x"></i></button></div>' +
      '<div class="mbody">' + corpo + "</div>" +
      '<div class="mfoot">' + rodape + "</div></div>"
    );
  }
  function abrirModal(id, html) {
    const ov = $("modal-overlay");
    if (!ov) return;
    const velho = $("m-" + id);
    if (velho) velho.remove();
    ov.insertAdjacentHTML("beforeend", html);
    if (typeof openModal === "function") openModal(id);
  }
  const fecharModal = () => typeof closeModal === "function" && closeModal();
  const val = (id) => (($(id) && $(id).value) || "").trim();
  const num = (id) => {
    const v = val(id).replace(",", ".");
    return v === "" ? null : Number(v);
  };
  const opcoes = (lista, sel) => lista.map((o) => '<option value="' + esc(o) + '"' + (o === sel ? " selected" : "") + ">" + esc(o) + "</option>").join("");
  function medicosConhecidos() {
    const set = new Set();
    const eu = ehMedico() ? nomeUsuario() : "";
    if (eu) set.add(eu);
    listaAgendamentos().forEach((a) => a.medico_nome && set.add(a.medico_nome));
    S.fluxo.forEach((f) => f.medico && set.add(f.medico));
    return [...set];
  }

  // ----- Dar entrada -----
  function abrirEntrada(c, opts) {
    S.modal = { c, opts };
    const f = c.f || {};
    const p = listaPacientes().find((x) => x.id === c.pacienteId) || {};
    const conv = f.convenio || p.conv || "Particular";
    const cb = cobranca(c);
    const valor = cb ? cb.valor : "";
    const doProduto = !!(cb && cb.produto_id);
    const corpo =
      '<div class="akm-grid">' +
      '<div class="fld"><label>Médico</label><input id="ake-medico" list="ake-medicos" value="' + esc(c.medico || (ehMedico() ? nomeUsuario() : "")) + '"><datalist id="ake-medicos">' +
      medicosConhecidos().map((m) => '<option value="' + esc(m) + '">').join("") + "</datalist></div>" +
      '<div class="fld"><label>Especialidade</label><input id="ake-esp" value="' + esc(f.especialidade || (c.ag && c.ag.especialidade) || "") + '" placeholder="Ex.: Cardiologia"></div>' +
      '<div class="fld wide"><label>Motivo da consulta</label><input id="ake-motivo" value="' + esc(f.motivo || (c.ag && c.ag.motivo) || "") + '"></div>' +
      '<div class="fld"><label>Convênio</label><select id="ake-conv">' + opcoes(CONVENIOS.includes(conv) ? CONVENIOS : [conv].concat(CONVENIOS), conv) + "</select></div>" +
      '<div class="fld"><label>Valor da consulta (R$)</label><input id="ake-valor" type="number" min="0" step="0.01" value="' + esc(valor) + '" placeholder="0,00"' +
      (doProduto ? ' readonly title="Valor do produto. Desconto: Ações › Adicionar cobrança"' : "") + "></div>" +
      '<div class="fld"><label>Pagamento</label><select id="ake-pg" onchange="document.getElementById(\'ake-meio-w\').style.display=this.value===\'agora\'?\'\':\'none\'">' +
      '<option value="depois">Cobrar depois</option><option value="agora">Recebido agora</option></select></div>' +
      '<div class="fld" id="ake-meio-w" style="display:none"><label>Forma de pagamento</label><select id="ake-meio">' + opcoes(MEIOS, "PIX") + "</select></div>" +
      "</div>" +
      '<p class="akm-hint"><i class="ti ti-info-circle"></i> ' +
      (doProduto
        ? "Valor do produto cobrado neste atendimento. Para trocar o produto ou dar desconto, use “Adicionar cobrança”."
        : "Com valor informado, a consulta entra no Faturamento como receita" + (c.lanc ? " (o lançamento existente será atualizado)." : ".")) +
      "</p>";
    abrirModal(
      "ak-entrada",
      modalHtml("ak-entrada", "ti-login", "g-amber", "Dar entrada", esc(c.nome), corpo,
        '<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn primary" id="ake-ok" onclick="AK.salvarEntrada()"><i class="ti ti-check"></i> Registrar entrada</button>', 540),
    );
  }
  async function salvarEntrada() {
    const m = S.modal;
    if (!m) return;
    const c = m.c;
    const btn = $("ake-ok");
    if (btn) btn.disabled = true;
    try {
      const valor = num("ake-valor") || 0;
      const pagoAgora = val("ake-pg") === "agora";
      const medico = val("ake-medico");
      const esp = val("ake-esp");
      const patch = {
        medico: medico || null,
        especialidade: esp || null,
        motivo: val("ake-motivo") || null,
        convenio: val("ake-conv") || null,
        entrada_em: agoraIso(),
      };
      if (!(c.f && c.f.chegada_em)) patch.chegada_em = patch.entrada_em;
      await garantirFluxo(c);
      if (valor > 0 || c.f.lancamento_id) {
        const lanc = await salvarLancamento(c, { valor, medico, especialidade: esp, pago: pagoAgora && valor > 0, meio: val("ake-meio") });
        patch.lancamento_id = lanc.id;
      }
      await atualizarFluxo(c, patch);
      await registrarPresenca(c);
      c.lanc = c.f.lancamento_id ? S.lanc[c.f.lancamento_id] : null;
      fecharModal();
      toast("Entrada registrada", "success");
      if (m.opts && m.opts.aoEntrar) render();
      else await seguir(c, "entrada");
    } catch (e) {
      console.error("[kanban] entrada", e);
      toast("Erro ao registrar entrada: " + mensagemErro(e), "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // Faturamento é o livro único de recebimentos (AGENTS.md): a consulta vira
  // um lançamento de receita, e o "pago" do card vem sempre de lá.
  const COLS_LANC = "id,valor,pago,produto_id,desconto";
  async function salvarLancamento(c, d) {
    const hoje = hojeIso();
    const status = d.pago ? "Recebido" : "A receber";
    const base = {
      valor: d.valor,
      medico: d.medico || null,
      especialidade: d.especialidade || null,
      pago: d.pago,
      status,
      etiqueta: status,
      data_pagamento: d.pago ? hoje : null,
      meio_pagamento: d.pago ? d.meio || null : null,
    };
    let res;
    if (c.f.lancamento_id) {
      res = await db().from("lancamentos_financeiros").update(base).eq("id", c.f.lancamento_id).select(COLS_LANC).single();
    } else {
      res = await db()
        .from("lancamentos_financeiros")
        .insert(Object.assign(base, {
          tipo: "Receita",
          origem: "consulta",
          natureza: "Consulta",
          descricao: "Consulta — " + c.nome,
          paciente_id: c.pacienteId,
          paciente_nome: c.nome,
          data: hoje,
          vencimento: hoje,
        }))
        .select(COLS_LANC)
        .single();
    }
    if (res.error) throw res.error;
    S.lanc[res.data.id] = res.data;
    return res.data;
  }

  // ----- Cobrar -----
  function abrirCobrar(c, pendencia) {
    S.modal = { c };
    const corpo =
      (pendencia ? '<div class="akm-alert"><i class="ti ti-alert-triangle"></i> Há valor em aberto desta consulta.</div>' : "") +
      '<div class="akm-grid">' +
      '<div class="fld"><label>Valor (R$)</label><input id="akc-valor" type="number" min="0" step="0.01" value="' + esc((cobranca(c) && cobranca(c).valor) || "") + '"' +
      (cobranca(c) && cobranca(c).produto_id ? ' readonly title="Valor do produto com o desconto lançado"' : "") + "></div>" +
      '<div class="fld"><label>Forma de pagamento</label><select id="akc-meio">' + opcoes(MEIOS, "PIX") + "</select></div>" +
      "</div>";
    abrirModal(
      "ak-cobrar",
      modalHtml("ak-cobrar", "ti-cash", "g-emerald", "Receber pagamento", esc(c.nome), corpo,
        (window.Recebimento && c.lanc && !c.lanc.pago && Number(c.lanc.valor) > 0
          ? '<button class="btn" style="margin-right:auto" onclick="AK.linkPagamento(\'' + esc(c.key) + '\')"><i class="ti ti-qrcode"></i> Link / QR Code</button>'
          : "") +
        '<button class="btn" onclick="closeModal()">' + (pendencia ? "Depois" : "Cancelar") + '</button><button class="btn primary" id="akc-ok" onclick="AK.salvarCobranca()"><i class="ti ti-check"></i> Registrar recebimento</button>', 520),
    );
  }
  async function salvarCobranca() {
    const m = S.modal;
    if (!m) return;
    const c = m.c;
    const valor = num("akc-valor") || 0;
    if (valor <= 0) {
      toast("Informe o valor recebido", "error");
      return;
    }
    const btn = $("akc-ok");
    if (btn) btn.disabled = true;
    try {
      await garantirFluxo(c);
      const lanc = await salvarLancamento(c, { valor, medico: c.medico, especialidade: c.f.especialidade, pago: true, meio: val("akc-meio") });
      if (c.f.lancamento_id !== lanc.id) await atualizarFluxo(c, { lancamento_id: lanc.id });
      c.lanc = lanc;
      fecharModal();
      toast("Recebimento registrado no Faturamento", "success");
      await seguir(c, "cobrar");
    } catch (e) {
      console.error("[kanban] cobrar", e);
      toast("Erro ao registrar recebimento: " + mensagemErro(e), "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ----- Adicionar cobrança (produto, desconto e observação) -----
  // Com produto padrão ativo, só ele é oferecido (Configurações › Serviços e
  // pagamentos). Sem card do paciente, o lançamento vai só para o Faturamento.
  function abrirAdicionarCobranca(c) {
    const padrao = produtoPadrao();
    const lista = padrao ? [padrao] : S.produtos;
    S.modal = { c, cobranca: true };
    if (!lista.length) {
      abrirModal(
        "ak-cobranca",
        modalHtml("ak-cobranca", "ti-cash", "g-emerald", "Adicionar cobrança", esc(c.nome),
          '<div class="akm-alert"><i class="ti ti-receipt-off"></i> Nenhum produto ativo cadastrado.</div>' +
          '<p class="akm-hint"><i class="ti ti-info-circle"></i> Cadastre produtos e serviços em Configurações › Serviços e pagamentos.</p>',
          '<button class="btn" onclick="closeModal()">Fechar</button>' +
          (ehMedico() ? '<button class="btn primary" onclick="closeModal();goScreen(\'servicos-pagamentos\')"><i class="ti ti-settings"></i> Cadastrar produtos</button>' : ""), 440),
      );
      return;
    }
    const atual = c.lanc;
    const selecionado = (atual && atual.produto_id && lista.find((p) => p.id === atual.produto_id)) || lista[0];
    const aviso = atual
      ? atual.pago
        ? '<p class="akm-hint"><i class="ti ti-info-circle"></i> Este atendimento já tem uma cobrança paga (' + dinheiro(atual.valor) + "). Esta será uma nova cobrança, em aberto.</p>"
        : '<div class="akm-alert"><i class="ti ti-alert-triangle"></i> Já existe uma cobrança em aberto (' + dinheiro(atual.valor) + ") neste atendimento; ela será substituída por esta.</div>"
      : "";
    const corpo =
      aviso +
      '<div class="akm-grid">' +
      '<div class="fld wide"><label>Produto ou serviço</label><select id="akp-prod" onchange="AK.cobrancaCalc()"' + (padrao ? " disabled" : "") + ">" +
      lista.map((p) => '<option value="' + p.id + '"' + (p === selecionado ? " selected" : "") + ">" + esc(p.nome) + " — " + dinheiro(p.valor) + "</option>").join("") +
      '</select><div class="akp-desc-prod" id="akp-pdesc"></div>' +
      (padrao ? '<span class="akm-hint"><i class="ti ti-star"></i> Produto padrão da clínica.</span>' : "") + "</div>" +
      '<div class="fld"><label>Desconto</label><div class="akp-linha"><input id="akp-desc" type="number" min="0" step="0.01" placeholder="0" oninput="AK.cobrancaCalc()" value="' +
      esc(atual && !atual.pago && Number(atual.desconto) > 0 ? atual.desconto : "") + '">' +
      '<select id="akp-dtipo" onchange="AK.cobrancaCalc()"><option value="valor">R$</option><option value="pct">%</option></select></div>' +
      '<span class="akm-hint" id="akp-max"></span></div>' +
      '<div class="fld wide"><label>Observação do pagamento</label><textarea id="akp-obs" maxlength="500" rows="2" placeholder="Ex.: parcelado em 2x, pago pelo responsável"></textarea></div>' +
      "</div>" +
      '<div class="akp-resumo"><div><span>Valor</span><span id="akp-r-valor">—</span></div><div><span>Desconto</span><span id="akp-r-desc">—</span></div>' +
      '<div class="tot"><span>Total a cobrar</span><span id="akp-r-tot">—</span></div></div>';
    abrirModal(
      "ak-cobranca",
      modalHtml("ak-cobranca", "ti-cash", "g-emerald", "Adicionar cobrança", esc(c.nome), corpo,
        '<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn primary" id="akp-ok" onclick="AK.salvarAdicionarCobranca()"><i class="ti ti-check"></i> Lançar cobrança</button>', 500),
    );
    cobrancaCalc();
  }
  function limiteDesconto(p) {
    if (p.desconto_max == null) return null;
    return p.desconto_max_tipo === "valor" ? Number(p.desconto_max) : Math.round(Number(p.valor) * Number(p.desconto_max)) / 100;
  }
  function cobrancaCalc() {
    const sel = $("akp-prod");
    const p = sel && S.produtos.find((x) => x.id === sel.value);
    if (!p) return null;
    const bruto = Number(p.valor) || 0;
    const digitado = num("akp-desc");
    const n = digitado == null || !isFinite(digitado) ? 0 : Math.max(0, digitado);
    const desconto = Math.round((val("akp-dtipo") === "pct" ? (bruto * n) / 100 : n) * 100) / 100;
    const lim = limiteDesconto(p);
    const max = lim == null ? bruto : Math.min(lim, bruto);
    const pd = $("akp-pdesc");
    if (pd) pd.textContent = p.descricao || "";
    const hm = $("akp-max");
    if (hm) {
      hm.textContent = lim == null ? "Sem limite de desconto." : "Máximo: " + dinheiro(max) + (p.desconto_max_tipo === "valor" ? "" : " (" + String(Number(p.desconto_max)).replace(".", ",") + "%)");
      hm.style.color = desconto > max + 0.001 ? "#e11d48" : "";
    }
    $("akp-r-valor").textContent = dinheiro(bruto);
    $("akp-r-desc").textContent = desconto ? "− " + dinheiro(desconto) : "—";
    $("akp-r-tot").textContent = dinheiro(Math.max(0, bruto - desconto));
    return { p, bruto, desconto, max, ok: desconto <= max + 0.001 };
  }
  async function salvarAdicionarCobranca() {
    const m = S.modal;
    if (!m || !m.cobranca) return;
    const calc = cobrancaCalc();
    if (!calc) return;
    if (!calc.ok) {
      toast("Desconto acima do máximo permitido (" + dinheiro(calc.max) + ")", "error");
      return;
    }
    const c = m.c;
    const btn = $("akp-ok");
    if (btn) btn.disabled = true;
    try {
      const dados = {
        produto_id: calc.p.id,
        valor: Math.round((calc.bruto - calc.desconto) * 100) / 100,
        valor_bruto: calc.bruto,
        desconto: calc.desconto,
        observacao_pagamento: val("akp-obs") || null,
        descricao: calc.p.nome + " — " + c.nome,
      };
      let atual = null;
      if (!c.avulsa) {
        await garantirFluxo(c);
        atual = c.lanc && !c.lanc.pago ? c.lanc : null;
      }
      let res;
      if (atual) {
        res = await db().from("lancamentos_financeiros").update(dados).eq("id", atual.id).select(COLS_LANC).single();
      } else {
        const hoje = hojeIso();
        res = await db()
          .from("lancamentos_financeiros")
          .insert(Object.assign(dados, {
            tipo: "Receita",
            origem: "consulta",
            natureza: "Consulta",
            paciente_id: c.pacienteId || null,
            paciente_nome: c.nome,
            medico: c.medico || null,
            especialidade: (c.f && c.f.especialidade) || null,
            data: hoje,
            vencimento: hoje,
            pago: false,
            status: "A receber",
            etiqueta: "A receber",
          }))
          .select(COLS_LANC)
          .single();
      }
      if (res.error) throw res.error;
      S.lanc[res.data.id] = res.data;
      if (!c.avulsa && c.f.lancamento_id !== res.data.id) await atualizarFluxo(c, { lancamento_id: res.data.id });
      c.lanc = res.data;
      fecharModal();
      toast("Cobrança de " + dinheiro(res.data.valor) + " lançada" + (c.avulsa ? " no Faturamento" : ""), "success");
      render();
    } catch (e) {
      console.error("[kanban] adicionar cobrança", e);
      toast("Erro ao lançar cobrança: " + mensagemErro(e), "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  // Pelo prontuário (Ações › Adicionar cobrança): o card ativo do paciente;
  // senão o concluído ou o agendado de hoje; sem card, cobrança avulsa.
  async function adicionarCobranca(arg) {
    try {
      if (typeof arg === "string") {
        const c = cardPorKey(arg);
        if (c) abrirAdicionarCobranca(c);
        return;
      }
      const pid = arg && arg.pacienteId;
      if (!pid) {
        toast("Abra um paciente para lançar a cobrança", "error");
        return;
      }
      if (!S.carregado) await recarregar();
      await carregarProdutos();
      const hoje = hojeIso();
      const doDia = (c) => new Date((c.f && (c.f.finalizado_em || c.f.chegada_em)) || c.horario).toLocaleDateString("sv-SE") === hoje;
      const dele = S.carregado ? montarCards().filter((c) => String(c.pacienteId) === String(pid)) : [];
      const c =
        dele.find((x) => x.f && x.f.id === S.atendendo) ||
        dele.find((x) => x.etapa.tipo !== "concluido" && x.etapa.tipo !== "agendado") ||
        dele.find((x) => x.etapa.tipo === "concluido" && doDia(x)) ||
        dele.find((x) => x.etapa.tipo === "agendado" && doDia(x)) || {
          key: "avulsa:" + pid,
          avulsa: true,
          f: null,
          ag: null,
          etapa: null,
          pacienteId: pid,
          nome: (arg && arg.nome) || "Paciente",
          medico: nomeUsuario(),
          lanc: null,
        };
      abrirAdicionarCobranca(c);
    } catch (e) {
      console.error("[kanban] adicionar cobrança", e);
      toast("Não foi possível abrir a cobrança: " + mensagemErro(e), "error");
    }
  }

  // ----- Reagendar -----
  function abrirReagendar(c) {
    S.modal = { c };
    const d = new Date(c.horario);
    const pad = (n) => String(n).padStart(2, "0");
    const corpo =
      '<div class="akm-grid">' +
      '<div class="fld"><label>Nova data</label><input id="akr-data" type="date" value="' + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + '"></div>' +
      '<div class="fld"><label>Horário</label><input id="akr-hora" type="time" value="' + pad(d.getHours()) + ":" + pad(d.getMinutes()) + '"></div></div>' +
      '<p class="akm-hint"><i class="ti ti-info-circle"></i> A confirmação volta a ficar pendente para o novo horário.</p>';
    abrirModal(
      "ak-reagendar",
      modalHtml("ak-reagendar", "ti-calendar-event", "g-sky", "Reagendar consulta", esc(c.nome), corpo,
        '<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn primary" onclick="AK.salvarReagendamento()"><i class="ti ti-check"></i> Reagendar</button>', 420),
    );
  }
  async function salvarReagendamento() {
    const c = S.modal && S.modal.c;
    if (!c || !c.ag) return;
    const dt = val("akr-data");
    const hr = val("akr-hora");
    if (!dt || !hr) {
      toast("Informe data e horário", "error");
      return;
    }
    try {
      const iso = new Date(dt + "T" + hr + ":00").toISOString();
      await atualizarAgendamento(c, { data_hora: iso, status: "agendado" });
      if (c.f) await atualizarFluxo(c, { agendado_para: iso });
      fecharModal();
      toast("Consulta reagendada para " + new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }), "success");
      recarregar();
    } catch (e) {
      toast("Erro ao reagendar: " + (e.message || e), "error");
    }
  }

  // ----- Encaixe (paciente sem agendamento) -----
  function abrirEncaixe() {
    S.modal = {};
    const dest = S.etapas.filter((e) => e.tipo !== "agendado" && e.tipo !== "concluido");
    const corpo =
      '<div class="akm-grid">' +
      '<div class="fld wide"><label>Paciente</label><input id="akx-pac" list="akx-pacs" placeholder="Digite o nome do paciente" autocomplete="off"><datalist id="akx-pacs">' +
      listaPacientes().map((p) => '<option value="' + esc(p.name) + '">' + esc(p.cpf ? "CPF " + p.cpf : "") + "</option>").join("") + "</datalist></div>" +
      '<div class="fld"><label>Médico</label><input id="akx-medico" list="akx-medicos" value="' + esc(nomeUsuario()) + '"><datalist id="akx-medicos">' +
      medicosConhecidos().map((m) => '<option value="' + esc(m) + '">').join("") + "</datalist></div>" +
      '<div class="fld"><label>Colocar em</label><select id="akx-etapa">' + dest.map((e) => '<option value="' + e.id + '">' + esc(e.nome) + "</option>").join("") + "</select></div>" +
      '<div class="fld wide"><label>Motivo</label><input id="akx-motivo" placeholder="Ex.: dor abdominal, retorno sem agenda"></div></div>' +
      '<p class="akm-hint"><i class="ti ti-info-circle"></i> Paciente novo? Cadastre em "Novo paciente" e volte aqui.</p>';
    abrirModal(
      "ak-encaixe",
      modalHtml("ak-encaixe", "ti-user-plus", "g-violet", "Encaixe / chegada sem agenda", "O paciente entra direto na fila", corpo,
        '<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn primary" onclick="AK.salvarEncaixe()"><i class="ti ti-check"></i> Adicionar à fila</button>', 520),
    );
  }
  async function salvarEncaixe() {
    const nome = val("akx-pac");
    const p = listaPacientes().find((x) => x.name.toLowerCase() === nome.toLowerCase());
    if (!p) {
      toast("Escolha um paciente cadastrado da lista", "error");
      return;
    }
    const e = etapa(val("akx-etapa"));
    if (!e) return;
    try {
      const ts = agoraIso();
      const { data, error } = await db()
        .from("atendimento_fluxo")
        .insert({
          paciente_id: p.id,
          paciente_nome: p.name,
          etapa_id: e.id,
          agendado_para: ts,
          chegada_em: ts,
          medico: val("akx-medico") || null,
          motivo: val("akx-motivo") || null,
          convenio: p.conv || null,
        })
        .select("*")
        .single();
      if (error) throw error;
      S.movidosAqui[data.id] = Date.now();
      guardarFluxo(data);
      fecharModal();
      toast(p.name.split(" ")[0] + " entrou em " + e.nome, "success");
      render();
      const c = cardPorKey(data.id);
      if (c) await aoEntrar(c, e, null, {});
    } catch (err) {
      toast("Erro ao criar encaixe: " + (err.message || err), "error");
    }
  }

  // ----- Triagem -----
  function abrirTriagem(c, opts) {
    if (!c.pacienteId) {
      toast("Vincule o paciente ao agendamento antes da triagem", "error");
      return;
    }
    S.modal = { c, opts, risco: c.risco || "" };
    const p = listaPacientes().find((x) => x.id === c.pacienteId) || {};
    const ic = p.infoComp || {};
    const altCad = parseFloat(String(ic.altura || "").replace(",", "."));
    const alturaInicial = altCad > 0 && altCad < 3 ? Math.round(altCad * 100) : ic.altura || "";
    const cl = window.CLINICA || {};
    const prof = !ehMedico() && cl.membro_nome ? { nome: cl.membro_nome, registro: cl.registro } : lsGet("akTriagemProf") || {};
    const campo = (id, label, un, ph, attrs) =>
      '<div class="fld akt-v"><label>' + label + '</label><div class="akt-in"><input id="' + id + '" type="number" inputmode="decimal" placeholder="' + (ph || "") + '" oninput="AK.alertasTriagem()" ' + (attrs || "") + ">" +
      (un ? "<span>" + un + "</span>" : "") + "</div></div>";
    const corpo =
      '<div class="akt-sec">Profissional</div><div class="akm-grid">' +
      '<div class="fld"><label>Nome</label><input id="akt-prof" value="' + esc(prof.nome || "") + '" placeholder="Quem está triando"></div>' +
      '<div class="fld"><label>COREN / registro</label><input id="akt-reg" value="' + esc(prof.registro || "") + '" placeholder="Opcional"></div></div>' +
      '<div class="akt-sec">Sinais vitais</div><div class="akt-vitais">' +
      '<div class="fld akt-v akt-pa"><label>Pressão arterial</label><div class="akt-in"><input id="akt-pas" type="number" placeholder="sist." oninput="AK.alertasTriagem()"><b>/</b><input id="akt-pad" type="number" placeholder="diast." oninput="AK.alertasTriagem()"><span>mmHg</span></div></div>' +
      campo("akt-fc", "Freq. cardíaca", "bpm") +
      campo("akt-fr", "Freq. respiratória", "irpm") +
      campo("akt-temp", "Temperatura", "°C", "", 'step="0.1"') +
      campo("akt-spo2", "Saturação O₂", "%") +
      campo("akt-gli", "Glicemia capilar", "mg/dL") +
      campo("akt-peso", "Peso", "kg", "", 'step="0.1" value="' + esc(ic.peso || "") + '"') +
      campo("akt-alt", "Altura", "cm", "", 'value="' + esc(alturaInicial) + '"') +
      '<div class="fld akt-v"><label>IMC</label><div class="akt-in akt-ro"><span id="akt-imc">—</span></div></div>' +
      "</div>" +
      '<div class="fld akt-dor"><label>Dor <b id="akt-dor-v">—</b></label><input id="akt-dor" type="range" min="0" max="10" step="1" value="0" data-tocado="0" oninput="this.dataset.tocado=1;document.getElementById(\'akt-dor-v\').textContent=this.value+\'/10\';AK.alertasTriagem()"></div>' +
      '<div id="akt-alertas" class="akt-alertas"></div>' +
      '<div class="akt-sec">Queixa e história</div>' +
      '<div class="fld"><label>Queixa principal</label><textarea id="akt-queixa" rows="2" placeholder="O que trouxe o paciente hoje, desde quando"></textarea></div>' +
      '<div class="akm-grid"><div class="fld"><label>Alergias</label><input id="akt-alerg" value="' + esc(ic.alerg || "") + '" placeholder="Nega alergias"></div>' +
      '<div class="fld"><label>Medicamentos em uso</label><input id="akt-meds" value="' + esc(ic.meds || "") + '"></div></div>' +
      '<div class="fld"><label>Observações</label><textarea id="akt-obs" rows="2"></textarea></div>' +
      '<div class="akt-sec">Classificação de risco (Manchester)</div><div class="akt-riscos">' +
      Object.keys(RISCOS)
        .map((k) => {
          const r = RISCOS[k];
          return '<button type="button" class="akt-risco' + (S.modal.risco === k ? " on" : "") + '" data-r="' + k + '" style="--rc:' + r.cor + '" onclick="AK.escolherRisco(\'' + k + '\')"><span class="dot"></span><b>' + r.label + "</b><small>" +
            (r.alvo ? "até " + dur(r.alvo) : "imediato") + "</small></button>";
        })
        .join("") +
      "</div>";
    const destino = opts && opts.doAtendimento ? null : destinoApos("triagem", c.etapa);
    abrirModal(
      "ak-triagem",
      modalHtml("ak-triagem", "ti-heart-rate-monitor", "g-violet", "Triagem", esc(c.nome) + (c.medico ? " · " + esc(c.medico) : ""), corpo,
        '<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn primary" id="akt-ok" onclick="AK.salvarTriagem()"><i class="ti ti-check"></i> Salvar' +
        (destino && !(opts && opts.aoEntrar) ? " e encaminhar para " + esc(destino.nome) : " triagem") + "</button>", 680),
    );
    alertasTriagem();
  }
  function escolherRisco(k) {
    if (!S.modal) return;
    S.modal.risco = k;
    document.querySelectorAll("#m-ak-triagem .akt-risco").forEach((b) => b.classList.toggle("on", b.dataset.r === k));
  }
  // Mesmas faixas dos CHECKs de public.triagens: o erro aparece no campo
  // antes de chegar ao banco.
  const FAIXAS = [
    ["akt-pas", "Pressão sistólica", 30, 300, "mmHg"],
    ["akt-pad", "Pressão diastólica", 10, 200, "mmHg"],
    ["akt-fc", "Frequência cardíaca", 10, 300, "bpm"],
    ["akt-fr", "Frequência respiratória", 2, 80, "irpm"],
    ["akt-temp", "Temperatura", 25, 45, "°C"],
    ["akt-spo2", "Saturação O₂", 30, 100, "%"],
    ["akt-gli", "Glicemia capilar", 10, 1500, "mg/dL"],
    ["akt-peso", "Peso", 0.3, 400, "kg"],
    ["akt-alt", "Altura", 20, 250, "cm"],
  ];
  // Altura do cadastro costuma vir em metros (1,76).
  function alturaCm() {
    const a = num("akt-alt");
    return a != null && a > 0 && a < 3 ? Math.round(a * 1000) / 10 : a;
  }
  function validarVitais() {
    const erros = [];
    FAIXAS.forEach(([id, nome, min, max, un]) => {
      const el = $(id);
      const v = id === "akt-alt" ? alturaCm() : num(id);
      const ruim = el && el.value.trim() !== "" && (v == null || !isFinite(v) || v < min || v > max);
      if (el) el.closest(".akt-in").classList.toggle("akt-erro", !!ruim);
      if (ruim) erros.push(nome + " (" + String(min).replace(".", ",") + "–" + max + " " + un + ")");
    });
    return erros;
  }

  // Sinais de alerta só sinalizam: a classificação é sempre do profissional.
  function alertasTriagem() {
    const box = $("akt-alertas");
    if (!box) return;
    const pas = num("akt-pas"), pad = num("akt-pad"), fc = num("akt-fc"), fr = num("akt-fr");
    const t = num("akt-temp"), sat = num("akt-spo2"), gli = num("akt-gli"), peso = num("akt-peso"), alt = alturaCm();
    const dorEl = $("akt-dor");
    const dor = dorEl && dorEl.dataset.tocado === "1" ? Number(dorEl.value) : null;
    const imcEl = $("akt-imc");
    if (imcEl) imcEl.textContent = peso && alt ? (peso / Math.pow(alt / 100, 2)).toFixed(1).replace(".", ",") : "—";
    const a = [];
    if (sat != null && sat < 92) a.push("SpO₂ " + sat + "%");
    if (pas != null && (pas >= 180 || pas < 90)) a.push("PAS " + pas);
    if (pad != null && pad >= 110) a.push("PAD " + pad);
    if (fc != null && (fc > 120 || fc < 50)) a.push("FC " + fc);
    if (fr != null && (fr > 24 || fr < 10)) a.push("FR " + fr);
    if (t != null && (t >= 39 || t < 35)) a.push("Temp " + String(t).replace(".", ",") + "°C");
    if (gli != null && (gli < 70 || gli > 300)) a.push("Glicemia " + gli);
    if (dor != null && dor >= 8) a.push("Dor " + dor + "/10");
    box.innerHTML = a.length ? '<i class="ti ti-alert-triangle"></i> Sinais de alerta: <b>' + a.join(" · ") + "</b> — considere classificar como laranja ou vermelho." : "";
    box.style.display = a.length ? "block" : "none";
    validarVitais();
  }
  async function salvarTriagem() {
    const m = S.modal;
    if (!m || !m.c) return;
    const c = m.c;
    const prof = val("akt-prof");
    if (!prof) {
      toast("Informe o nome de quem fez a triagem", "error");
      return;
    }
    const foraDaFaixa = validarVitais();
    if (foraDaFaixa.length) {
      toast("Confira os valores: " + foraDaFaixa.join(", "), "error");
      return;
    }
    if (!m.risco) {
      toast("Escolha a classificação de risco", "error");
      return;
    }
    const btn = $("akt-ok");
    if (btn) btn.disabled = true;
    try {
      if (ehMedico()) lsSet("akTriagemProf", { nome: prof, registro: val("akt-reg") });
      const f = c.avulsa ? null : await garantirFluxo(c);
      const dorEl = $("akt-dor");
      const ts = agoraIso();
      const { error } = await db()
        .from("triagens")
        .insert({
          paciente_id: c.pacienteId,
          fluxo_id: f ? f.id : null,
          agendamento_id: (f && f.agendamento_id) || null,
          pa_sistolica: num("akt-pas"),
          pa_diastolica: num("akt-pad"),
          fc: num("akt-fc"),
          fr: num("akt-fr"),
          temperatura: num("akt-temp"),
          spo2: num("akt-spo2"),
          glicemia: num("akt-gli"),
          peso: num("akt-peso"),
          altura: alturaCm(),
          dor: dorEl && dorEl.dataset.tocado === "1" ? Number(dorEl.value) : null,
          queixa_principal: val("akt-queixa") || null,
          alergias: val("akt-alerg") || null,
          medicamentos: val("akt-meds") || null,
          observacoes: val("akt-obs") || null,
          risco: m.risco,
          profissional_nome: prof,
          profissional_registro: val("akt-reg") || null,
          realizado_em: ts,
        });
      if (error) throw error;
      if (f) {
        const patch = { risco: m.risco, triagem_em: ts };
        if (!f.chegada_em) patch.chegada_em = ts;
        await atualizarFluxo(c, patch);
        c.risco = m.risco;
        await registrarPresenca(c);
      }
      fecharModal();
      toast("Triagem registrada · " + RISCOS[m.risco].label, "success");
      if (c.aoSalvar) c.aoSalvar();
      if (!f || (m.opts && (m.opts.aoEntrar || m.opts.doAtendimento))) render();
      else await seguir(c, "triagem");
    } catch (e) {
      console.error("[kanban] triagem", e);
      toast("Erro ao salvar triagem: " + (e.message || e), "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ----- Detalhes / linha do tempo -----
  async function abrirDetalhes(c) {
    let eventos = [];
    let tri = null;
    if (c.f) {
      const [ev, tr] = await Promise.all([
        db().from("atendimento_fluxo_eventos").select("*").eq("fluxo_id", c.f.id).order("entrou_em"),
        db().from("triagens").select("*").eq("fluxo_id", c.f.id).order("realizado_em", { ascending: false }).limit(1),
      ]);
      eventos = ev.data || [];
      tri = (tr.data || [])[0] || null;
    }
    const linha = eventos.length
      ? eventos
          .map((e) => {
            const min = Math.round(((e.saiu_em ? new Date(e.saiu_em).getTime() : agora()) - new Date(e.entrou_em).getTime()) / 60000);
            return '<div class="akd-ev"><span class="akd-dot"></span><b>' + esc(e.etapa_nome) + "</b><span>" + hhmm(e.entrou_em) + "</span><small>" + (e.saiu_em ? dur(min) : "agora · " + dur(min)) + "</small></div>";
          })
          .join("")
      : '<div class="akm-hint">Ainda não houve movimentação deste card.</div>';
    const corpo =
      '<div class="akd-head"><span><i class="ti ti-clock"></i>' + (c.f && !c.f.agendamento_id ? "Encaixe " : "Agendado ") + hhmm(c.horario) + " · " + ddmm(c.horario) + "</span>" +
      (c.f && c.f.chegada_em ? '<span><i class="ti ti-door-enter"></i>Chegou ' + hhmm(c.f.chegada_em) + "</span>" : "") +
      (c.medico ? '<span><i class="ti ti-user"></i>' + esc(c.medico) + "</span>" : "") + "</div>" +
      '<div class="akt-sec">Linha do tempo</div><div class="akd-tl">' + linha + "</div>" +
      (tri ? '<div class="akt-sec">Triagem</div>' + triagemResumoHtml(tri) : "");
    abrirModal(
      "ak-detalhes",
      modalHtml("ak-detalhes", "ti-timeline", "g-sky", esc(c.nome), esc(c.etapa.nome), corpo,
        (c.pacienteId ? '<button class="btn" onclick="closeModal();AK.acao(\'prontuario\',\'' + esc(c.key) + '\')"><i class="ti ti-file-text"></i> Prontuário</button>' : "") +
        '<button class="btn primary" onclick="closeModal()">Fechar</button>', 520),
    );
  }
  function triagemResumoHtml(t, semRisco) {
    const it = [];
    if (t.pa_sistolica && t.pa_diastolica) it.push(["PA", t.pa_sistolica + "/" + t.pa_diastolica]);
    if (t.fc) it.push(["FC", t.fc + " bpm"]);
    if (t.fr) it.push(["FR", t.fr + " irpm"]);
    if (t.temperatura != null) it.push(["Temp", String(t.temperatura).replace(".", ",") + " °C"]);
    if (t.spo2) it.push(["SpO₂", t.spo2 + "%"]);
    if (t.glicemia) it.push(["Glic", t.glicemia + " mg/dL"]);
    if (t.peso) it.push(["Peso", String(t.peso).replace(".", ",") + " kg"]);
    if (t.peso && t.altura) it.push(["IMC", (t.peso / Math.pow(t.altura / 100, 2)).toFixed(1).replace(".", ",")]);
    if (t.dor != null) it.push(["Dor", t.dor + "/10"]);
    const r = t.risco && RISCOS[t.risco];
    return (
      '<div class="akd-tri">' +
      (r && !semRisco ? '<span class="ak-badge risco" style="--rc:' + r.cor + '"><span class="dot"></span>' + r.label + "</span>" : "") +
      '<div class="akd-vit">' + it.map((x) => "<span><small>" + x[0] + "</small><b>" + esc(x[1]) + "</b></span>").join("") + "</div>" +
      (t.queixa_principal ? "<p><b>Queixa:</b> " + esc(t.queixa_principal) + "</p>" : "") +
      (t.alergias ? "<p><b>Alergias:</b> " + esc(t.alergias) + "</p>" : "") +
      (t.medicamentos ? "<p><b>Medicamentos:</b> " + esc(t.medicamentos) + "</p>" : "") +
      (t.observacoes ? "<p><b>Obs.:</b> " + esc(t.observacoes) + "</p>" : "") +
      "<small>" + esc(t.profissional_nome) + (t.profissional_registro ? " · " + esc(t.profissional_registro) : "") + " · " + hhmm(t.realizado_em) + "</small></div>"
    );
  }

  /* ---------- menu do card ---------- */
  function menu(ev, key) {
    const c = cardPorKey(key);
    if (!c) return;
    let el = $("ak-pop");
    if (!el) {
      el = document.createElement("div");
      el.id = "ak-pop";
      el.className = "ak-pop";
      document.body.appendChild(el);
      document.addEventListener("click", (e) => {
        if (!el.contains(e.target)) el.classList.remove("open");
      });
    }
    const st = String((c.ag && c.ag.status) || "").toLowerCase();
    const itens = ["chegada", "entrada", "triagem", "atender", "finalizar", "cobrar", "confirmar", "reagendar", "prontuario"]
      .filter((a) => acaoDisponivel(a, c))
      .map((a) => '<button onclick="AK.acao(\'' + a + "','" + esc(key) + '\')"><i class="ti ' + ACOES[a].icon + '"></i>' + ACOES[a].label + "</button>");
    if (c.ag && c.etapa.tipo === "agendado" && st !== "confirmado" && acaoPermitida("confirmar"))
      itens.push('<button onclick="AK.extra(\'confirmado\',\'' + esc(key) + '\')"><i class="ti ti-check"></i>Marcar como confirmado</button>');
    if (acaoPermitida("cobrar"))
      itens.push('<button onclick="AK.extra(\'cobranca\',\'' + esc(key) + '\')"><i class="ti ti-receipt-2"></i>Adicionar cobrança</button>');
    if (acaoPermitida("cobrar") && window.Recebimento && !(c.lanc && c.lanc.pago) && (c.lanc || (!c.f && c.ag && cobranca(c))))
      itens.push('<button onclick="AK.extra(\'link\',\'' + esc(key) + '\')"><i class="ti ti-qrcode"></i>Link de pagamento / QR Code</button>');
    if (ehMedico())
      itens.push('<button onclick="AK.extra(\'detalhes\',\'' + esc(key) + '\')"><i class="ti ti-timeline"></i>Linha do tempo</button>');
    if (c.etapa.tipo !== "concluido" && acaoPermitida("reagendar"))
      itens.push('<button class="danger" onclick="AK.extra(\'falta\',\'' + esc(key) + '\')"><i class="ti ti-user-x"></i>Registrar falta</button>');
    const destinos = S.etapas.filter((e) => podeMover(c.etapa, e));
    el.innerHTML =
      itens.join("") +
      (destinos.length
        ? '<div class="ak-pop-sep">Mover para</div>' +
          destinos.map((e) => '<button onclick="AK.moverPara(\'' + esc(key) + "','" + e.id + '\')"><span class="ak-pop-dot" style="background:' + esc(e.cor) + '"></span>' + esc(e.nome) + "</button>").join("")
        : "");
    el.classList.add("open");
    const r = el.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(ev.clientX, window.innerWidth - r.width - 8)) + "px";
    el.style.top = Math.max(8, Math.min(ev.clientY + 6, window.innerHeight - r.height - 8)) + "px";
  }
  const fecharMenu = () => $("ak-pop") && $("ak-pop").classList.remove("open");

  /* ---------- arrastar e soltar ---------- */
  function ligarArrastar() {
    document.querySelectorAll("#ak-board .ak-card").forEach((card) => {
      card.ondragstart = (ev) => {
        S.arrastando = card.dataset.key;
        card.classList.add("dragging");
        ev.dataTransfer.effectAllowed = "move";
        try {
          ev.dataTransfer.setData("text/plain", S.arrastando);
        } catch (e) {}
      };
      card.ondragend = () => {
        S.arrastando = null;
        card.classList.remove("dragging");
        document.querySelectorAll("#ak-board .ak-col").forEach((c) => c.classList.remove("drag-over", "drag-block"));
      };
    });
    document.querySelectorAll("#ak-board .ak-col").forEach((col) => {
      const destino = etapa(col.dataset.etapa);
      col.ondragover = (ev) => {
        if (!S.arrastando) return;
        const c = cardPorKey(S.arrastando);
        if (!c || c.etapa.id === destino.id) return;
        ev.preventDefault();
        const ok = podeMover(c.etapa, destino);
        col.classList.toggle("drag-over", ok);
        col.classList.toggle("drag-block", !ok);
        ev.dataTransfer.dropEffect = ok ? "move" : "none";
      };
      col.ondragleave = (ev) => {
        if (!col.contains(ev.relatedTarget)) col.classList.remove("drag-over", "drag-block");
      };
      col.ondrop = async (ev) => {
        ev.preventDefault();
        col.classList.remove("drag-over", "drag-block");
        const key = S.arrastando;
        S.arrastando = null;
        await moverPara(key, destino.id);
      };
    });
  }
  async function moverPara(key, etapaId) {
    fecharMenu();
    const c = cardPorKey(key);
    const destino = etapa(etapaId);
    if (!c || !destino || c.etapa.id === destino.id) return;
    if (!podeMover(c.etapa, destino)) {
      toast('A etapa "' + c.etapa.nome + '" não permite mover para "' + destino.nome + '"', "error");
      return;
    }
    try {
      await mover(c, destino, {});
    } catch (e) {
      console.error("[kanban] mover", e);
      toast("Não foi possível mover: " + mensagemErro(e), "error");
      recarregar();
    }
  }

  /* ---------- configuração das etapas ---------- */
  function configurar(id) {
    if (!ehMedico()) return;
    const e = id ? etapa(id) : null;
    const novo = !e;
    const cfg = e || {
      nome: "",
      cor: "#64748b",
      tipo: "personalizada",
      atalho: "",
      acao_ao_entrar: "",
      encaminhar_para: null,
      gatilho_notificar: false,
      gatilho_confirmar: false,
      gatilho_cobranca: false,
      exige_pagamento: false,
      limite_minutos: 20,
      destinos_permitidos: [],
    };
    S.modal = { etapa: e };
    const outras = S.etapas.filter((x) => !e || x.id !== e.id);
    const conc = etapaTipo("concluido");
    const posAtual = e ? S.etapas.indexOf(e) : conc ? S.etapas.indexOf(conc) : S.etapas.length;
    const totalPos = novo ? S.etapas.length + 1 : S.etapas.length;
    const tipoOpts = Object.keys(TIPOS)
      .map((k) => {
        const ocupado = (k === "agendado" || k === "concluido") && S.etapas.some((x) => x.tipo === k && (!e || x.id !== e.id));
        return '<option value="' + k + '"' + (cfg.tipo === k ? " selected" : "") + (ocupado ? " disabled" : "") + ">" + TIPOS[k].label + (ocupado ? " (já existe)" : "") + "</option>";
      })
      .join("");
    const travaTipo = e && (e.tipo === "agendado" || e.tipo === "concluido");
    const acaoOpts = (sel, lista) =>
      '<option value="">Nenhuma</option>' + lista.map((a) => '<option value="' + a + '"' + (sel === a ? " selected" : "") + ">" + ACOES[a].label + "</option>").join("");
    const toggle = (id2, on, t, s) =>
      '<label class="akm-toggle"><input type="checkbox" id="' + id2 + '"' + (on ? " checked" : "") + '><span class="tr"><span class="th"></span></span><span class="tx"><strong>' + t + "</strong><small>" + s + "</small></span></label>";
    const corpo =
      '<div class="akt-sec">Identidade</div><div class="akm-grid">' +
      '<div class="fld"><label>Nome da etapa</label><input id="akg-nome" maxlength="40" value="' + esc(cfg.nome) + '" placeholder="Ex.: Exames, Pós-consulta"></div>' +
      '<div class="fld akg-cor"><label>Cor</label><input id="akg-cor" type="color" value="' + esc(cfg.cor) + '"></div>' +
      '<div class="fld"><label>Tipo</label><select id="akg-tipo" onchange="AK.tipoMudou()"' + (travaTipo ? " disabled" : "") + ">" + tipoOpts + "</select>" +
      '<span class="akm-hint">' + (travaTipo ? "Etapa obrigatória do fluxo." : "Define como o tempo é medido nos cards.") + "</span></div>" +
      '<div class="fld"><label>Posição</label><select id="akg-pos">' +
      Array.from({ length: totalPos }, (_, i) => '<option value="' + i + '"' + (i === posAtual ? " selected" : "") + ">" + (i + 1) + "ª coluna</option>").join("") + "</select></div>" +
      '<div class="fld"><label id="akg-lim-lb">' + (cfg.tipo === "agendado" ? "Tolerância de atraso" : "Tempo-alvo na etapa") + '</label><div class="akt-in"><input id="akg-lim" type="number" min="1" max="1440" value="' + esc(cfg.limite_minutos || "") + '"><span>min</span></div>' +
      '<span class="akm-hint" id="akg-lim-h">' + (cfg.tipo === "agendado" ? "Depois disso o card aparece como atrasado." : "O cronômetro fica amarelo e depois vermelho ao passar desse tempo.") + "</span></div>" +
      "</div>" +
      '<div class="akt-sec sec-auto">Atalho e automação</div><div class="akm-grid">' +
      '<div class="fld"><label>Atalho no card</label><select id="akg-atalho">' + acaoOpts(cfg.atalho, Object.keys(ACOES)) + "</select>" +
      '<span class="akm-hint">Botão de ação rápida enquanto o card está aqui.</span></div>' +
      '<div class="fld"><label>Depois do atalho, encaminhar para</label><select id="akg-enc"><option value="">Ficar nesta etapa</option>' +
      outras.map((x) => '<option value="' + x.id + '"' + (cfg.encaminhar_para === x.id ? " selected" : "") + ">" + esc(x.nome) + "</option>").join("") + "</select>" +
      '<span class="akm-hint">Ex.: triagem salva → "Aguardando médico".</span></div>' +
      '<div class="fld wide"><label>Ao entrar nesta etapa, executar</label><select id="akg-entrar">' +
      acaoOpts(cfg.acao_ao_entrar, ["chegada", "entrada", "triagem", "atender", "finalizar", "cobrar", "confirmar"]) + "</select>" +
      '<span class="akm-hint">Roda quando um card é arrastado ou encaminhado para cá. Formulários (entrada, triagem, cobrança) abrem na hora.</span></div>' +
      "</div>" +
      '<div class="akt-sec sec-trg">Gatilhos</div><div class="akm-toggles">' +
      toggle("akg-notif", cfg.gatilho_notificar, "Notificar a equipe", "Aviso nos outros computadores abertos (recepção, enfermagem, consultório) quando um paciente entrar aqui.") +
      toggle("akg-conf", cfg.gatilho_confirmar, "Enviar confirmação pelo WhatsApp", "Usa o modelo de confirmação escolhido em WhatsApp dos pacientes › Automações.") +
      toggle("akg-cob", cfg.gatilho_cobranca, "Alertar pendência financeira", "Abre a cobrança se a consulta tiver valor em aberto.") +
      toggle("akg-pag", cfg.exige_pagamento, "Não avançar sem pagamento realizado", "O paciente fica nesta etapa até a cobrança ser paga. Voltar para etapas anteriores continua liberado.") +
      "</div>" +
      '<div class="akt-sec sec-perm">Regras de movimento</div>' +
      '<div class="fld"><label>Desta etapa o card pode ir para</label><div class="akm-multi" id="akg-dest">' +
      outras.map((x) => '<label><input type="checkbox" value="' + x.id + '"' + ((cfg.destinos_permitidos || []).includes(x.id) ? " checked" : "") + ">" + '<span class="ak-pop-dot" style="background:' + esc(x.cor) + '"></span>' + esc(x.nome) + "</label>").join("") +
      '</div><span class="akm-hint">Nenhuma marcada = qualquer etapa.</span></div>';
    const podeArquivar = e && e.tipo !== "agendado" && e.tipo !== "concluido";
    abrirModal(
      "ak-etapa",
      modalHtml("ak-etapa", "ti-adjustments-horizontal", "g-emerald", novo ? "Nova etapa" : "Configurar etapa", novo ? "Adicione uma coluna ao fluxo da clínica" : esc(e.nome), corpo,
        (podeArquivar ? '<button class="btn danger" style="margin-right:auto" onclick="AK.arquivarEtapa()"><i class="ti ti-archive"></i> Remover etapa</button>' : "") +
        '<button class="btn" onclick="closeModal()">Cancelar</button><button class="btn primary" id="akg-ok" onclick="AK.salvarEtapa()"><i class="ti ti-check"></i> ' + (novo ? "Criar etapa" : "Salvar etapa") + "</button>", 640),
    );
  }
  function tipoMudou() {
    const ag = val("akg-tipo") === "agendado";
    $("akg-lim-lb").textContent = ag ? "Tolerância de atraso" : "Tempo-alvo na etapa";
    $("akg-lim-h").textContent = ag ? "Depois disso o card aparece como atrasado." : "O cronômetro fica amarelo e depois vermelho ao passar desse tempo.";
  }
  async function salvarEtapa() {
    const e = S.modal && S.modal.etapa;
    const nome = val("akg-nome");
    if (!nome) {
      toast("Dê um nome à etapa", "error");
      return;
    }
    const notificar = $("akg-notif").checked;
    const row = {
      nome,
      cor: val("akg-cor") || "#64748b",
      tipo: e && (e.tipo === "agendado" || e.tipo === "concluido") ? e.tipo : val("akg-tipo") || "personalizada",
      atalho: val("akg-atalho"),
      acao_ao_entrar: val("akg-entrar"),
      encaminhar_para: val("akg-enc") || null,
      gatilho_notificar: notificar,
      gatilho_confirmar: $("akg-conf").checked,
      gatilho_cobranca: $("akg-cob").checked,
      exige_pagamento: $("akg-pag").checked,
      limite_minutos: num("akg-lim") || null,
      destinos_permitidos: Array.from(document.querySelectorAll("#akg-dest input:checked")).map((i) => i.value),
    };
    const btn = $("akg-ok");
    if (btn) btn.disabled = true;
    try {
      let salvo;
      if (e) {
        const r = await db().from("atendimento_etapas").update(row).eq("id", e.id).select("*").single();
        if (r.error) throw r.error;
        salvo = r.data;
        S.etapas[S.etapas.indexOf(e)] = salvo;
      } else {
        const r = await db().from("atendimento_etapas").insert(Object.assign(row, { ordem: 0 })).select("*").single();
        if (r.error) throw r.error;
        salvo = r.data;
        S.etapas.push(salvo);
      }
      await reordenar(salvo, Number(val("akg-pos")));
      if (notificar && window.Notification && Notification.permission === "default") {
        try {
          Notification.requestPermission();
        } catch (e2) {}
      }
      fecharModal();
      toast(e ? "Etapa atualizada" : "Etapa criada", "success");
      render();
    } catch (err) {
      console.error("[kanban] etapa", err);
      toast("Erro ao salvar etapa: " + (err.message || err), "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  async function reordenar(alvo, pos) {
    const lista = S.etapas.filter((x) => x.id !== alvo.id);
    lista.splice(Math.max(0, Math.min(pos, lista.length)), 0, alvo);
    const mudancas = [];
    lista.forEach((x, i) => {
      const ordem = (i + 1) * 10;
      if (x.ordem !== ordem) {
        x.ordem = ordem;
        mudancas.push(db().from("atendimento_etapas").update({ ordem }).eq("id", x.id));
      }
    });
    S.etapas = lista;
    const res = await Promise.all(mudancas);
    const erro = res.find((r) => r.error);
    if (erro) throw erro.error;
  }
  async function arquivarEtapa() {
    const e = S.modal && S.modal.etapa;
    if (!e) return;
    const { count, error } = await db()
      .from("atendimento_fluxo")
      .select("id", { count: "exact", head: true })
      .eq("etapa_id", e.id)
      .is("finalizado_em", null)
      .is("faltou_em", null);
    if (error) {
      toast("Erro ao verificar a etapa: " + error.message, "error");
      return;
    }
    if (count) {
      toast("Há " + count + " paciente(s) nesta etapa. Mova-os antes de removê-la.", "error");
      return;
    }
    if (!confirm('Remover a etapa "' + e.nome + '"? O histórico de tempo dos atendimentos é mantido.')) return;
    try {
      const refs = S.etapas.filter((x) => x.encaminhar_para === e.id || (x.destinos_permitidos || []).includes(e.id));
      await Promise.all(
        refs.map((x) =>
          db()
            .from("atendimento_etapas")
            .update({
              encaminhar_para: x.encaminhar_para === e.id ? null : x.encaminhar_para,
              destinos_permitidos: (x.destinos_permitidos || []).filter((d) => d !== e.id),
            })
            .eq("id", x.id),
        ),
      );
      const r = await db().from("atendimento_etapas").update({ arquivada: true }).eq("id", e.id);
      if (r.error) throw r.error;
      fecharModal();
      toast("Etapa removida", "success");
      recarregar();
    } catch (err) {
      toast("Erro ao remover etapa: " + (err.message || err), "error");
    }
  }

  /* ---------- prontuário ---------- */
  // "Salvar e finalizar" no prontuário conclui o card do paciente no kanban.
  // Card do quadro ligado a este atendimento: pela consulta gravada no card
  // ou pelo agendamento que a gerou.
  function cardDoAtendimento(consultaId, agendamentoId) {
    return (
      montarCards().find(
        (c) =>
          (consultaId && c.f && String(c.f.consulta_id) === String(consultaId)) ||
          (agendamentoId && c.ag && String(c.ag.id) === String(agendamentoId)),
      ) || null
    );
  }

  // O médico iniciou pelo prontuário um atendimento da agenda: o card vai
  // para o consultório (como em "Chamar para o consultório"), sem reabrir a
  // tela. Fora do quadro aberto (outro dia), a agenda registra o comparecimento.
  async function onConsultaIniciada(pacienteId, consultaId, agendamentoId) {
    try {
      if (!S.carregado) await recarregar();
      const c = cardDoAtendimento(consultaId, agendamentoId);
      if (!c) {
        if (agendamentoId) {
          await db()
            .from("agendamentos")
            .update({ status: "compareceu" })
            .eq("id", agendamentoId)
            .or(
              "status.is.null,status.not.in.(atendido,compareceu,faltou,cancelado,cancelada,reagendado)",
            );
        }
        return;
      }
      if (c.etapa.tipo === "concluido" || (c.f && (c.f.chamado_em || c.f.finalizado_em))) return;
      const patch = { chamado_em: agoraIso() };
      if (!(c.f && c.f.chegada_em)) patch.chegada_em = patch.chamado_em;
      if (consultaId && !(c.f && c.f.consulta_id)) patch.consulta_id = consultaId;
      await atualizarFluxo(c, patch);
      await registrarPresenca(c);
      S.atendendo = c.f.id;
      await seguir(c, "atender");
    } catch (e) {
      console.error("[kanban] iniciar pelo prontuário", e);
    }
  }

  async function onConsultaFinalizada(pacienteId, consultaId, agendamentoId) {
    try {
      if (!S.carregado) await recarregar();
      // Atendimento ligado a um card ou agendamento: fecha exatamente esse.
      const ligado = cardDoAtendimento(consultaId, agendamentoId);
      if (ligado) {
        if (ligado.etapa.tipo !== "concluido") await finalizarCard(ligado, consultaId);
        return;
      }
      if (agendamentoId) {
        // Consulta de outro dia (fora do quadro aberto): agenda e card dela
        // também ficam como atendidos.
        await db().from("agendamentos").update({ status: "atendido" }).eq("id", agendamentoId);
        await db()
          .from("atendimento_fluxo")
          .update({ finalizado_em: agoraIso(), consulta_id: consultaId })
          .eq("agendamento_id", agendamentoId)
          .is("finalizado_em", null);
        return;
      }
      if (consultaId) {
        const { data } = await db()
          .from("atendimento_fluxo")
          .update({ finalizado_em: agoraIso() })
          .eq("consulta_id", consultaId)
          .is("finalizado_em", null)
          .select("id");
        if (data && data.length) return;
      }
      // Atendimento avulso (sem agenda): conclui o card do paciente que está
      // na clínica ou, sem a recepção ter registrado a chegada, a consulta de
      // hoje mais próxima do horário atual — nunca um card de outro atendimento.
      const hoje = hojeIso();
      const ativos = montarCards().filter(
        (c) =>
          c.pacienteId === pacienteId &&
          c.etapa.tipo !== "concluido" &&
          !(c.f && c.f.consulta_id && String(c.f.consulta_id) !== String(consultaId)),
      );
      const naClinica = ativos.filter((c) => c.etapa.tipo !== "agendado");
      const agendadoHoje = ativos
        .filter(
          (c) =>
            c.etapa.tipo === "agendado" && new Date(c.horario).toLocaleDateString("sv-SE") === hoje,
        )
        .sort(
          (a, b) =>
            Math.abs(new Date(a.horario) - agora()) - Math.abs(new Date(b.horario) - agora()),
        )[0];
      const c =
        naClinica.find((x) => x.f && x.f.id === S.atendendo) ||
        naClinica.find((x) => x.etapa.tipo === "consultorio") ||
        naClinica.sort((a, b) => new Date(b.desde) - new Date(a.desde))[0] ||
        agendadoHoje;
      if (c) await finalizarCard(c, consultaId);
    } catch (e) {
      console.error("[kanban] finalizar pelo prontuário", e);
    }
  }

  async function finalizarCard(c, consultaId) {
    if (!(c.f && c.f.chamado_em)) {
      const ts = c.etapa.tipo === "consultorio" ? c.desde : agoraIso();
      await atualizarFluxo(
        c,
        c.f && c.f.chegada_em ? { chamado_em: ts } : { chamado_em: ts, chegada_em: ts },
      );
    }
    const antes = c.etapa.id;
    S.semModalPagamento = true;
    try {
      await acaoFinalizar(c, { consultaId });
    } finally {
      S.semModalPagamento = false;
    }
    if (c.etapa.id !== antes)
      toast(c.nome.split(" ")[0] + " movido para " + c.etapa.nome, "success");
  }

  // Triagem dentro do atendimento (prontuário › Atendimentos): a do dia,
  // recolhível, com "Inserir no prontuário"; "+ Nova triagem" quando a
  // clínica faz triagem. Só o médico vê — a equipe não abre o prontuário.
  async function triagemBanner(pacienteId) {
    const el = $("atd-triagem-box");
    if (!el) return;
    el.dataset.pid = pacienteId || "";
    el.style.display = "none";
    if (!pacienteId || !db() || !ehMedico()) return;
    const desde = new Date(agora() - 18 * 3600 * 1000).toISOString();
    const { data } = await db()
      .from("triagens")
      .select("*")
      .eq("paciente_id", pacienteId)
      .gte("realizado_em", desde)
      .order("realizado_em", { ascending: false })
      .limit(1);
    if (el.dataset.pid !== pacienteId) return;
    const t = (data || [])[0] || null;
    S.triagemAtual = t;
    if (!t && !triagemAtiva()) return;
    const nova = triagemAtiva()
      ? '<button type="button" class="atb-btn" onclick="event.stopPropagation();AK.novaTriagem()"><i class="ti ti-plus"></i>Nova triagem</button>'
      : "";
    const ic = '<span class="atb-ic"><i class="ti ti-heart-rate-monitor"></i></span>';
    if (!t) {
      el.className = "atd-tri-box vazio";
      el.innerHTML = '<div class="atb-hd">' + ic + '<span class="atb-tt">Sem triagem hoje</span>' + nova + "</div>";
      el.style.display = "block";
      return;
    }
    const r = t.risco && RISCOS[t.risco];
    el.className = "atd-tri-box" + (S.triagemAberta ? " aberta" : "");
    el.innerHTML =
      '<div class="atb-hd" onclick="AK.alternarTriagem()">' + ic +
      '<span class="atb-tt">Triagem · ' + hhmm(t.realizado_em) + "</span>" +
      (r ? '<span class="ak-badge risco" style="--rc:' + r.cor + '"><span class="dot"></span>' + r.label + "</span>" : "") +
      '<span class="atb-resumo">' + esc(resumoVitais(t)) + "</span>" +
      '<button type="button" class="atb-btn primary" onclick="event.stopPropagation();AK.inserirTriagem()" title="Copia a triagem para o texto do prontuário"><i class="ti ti-file-import"></i>Inserir no prontuário</button>' +
      nova + '<i class="ti ti-chevron-down atb-chev"></i></div>' +
      '<div class="atb-body">' + triagemResumoHtml(t, true) + "</div>";
    el.style.display = "block";
  }
  function resumoVitais(t) {
    const it = [];
    if (t.pa_sistolica && t.pa_diastolica) it.push("PA " + t.pa_sistolica + "/" + t.pa_diastolica);
    if (t.fc) it.push("FC " + t.fc);
    if (t.spo2) it.push("SpO₂ " + t.spo2 + "%");
    if (t.temperatura != null) it.push(String(t.temperatura).replace(".", ",") + " °C");
    return it.join(" · ");
  }
  function triagemTexto(t) {
    const v = [];
    if (t.pa_sistolica && t.pa_diastolica) v.push("PA " + t.pa_sistolica + "/" + t.pa_diastolica + " mmHg");
    if (t.fc) v.push("FC " + t.fc + " bpm");
    if (t.fr) v.push("FR " + t.fr + " irpm");
    if (t.temperatura != null) v.push("Tax " + String(t.temperatura).replace(".", ",") + " °C");
    if (t.spo2) v.push("SpO₂ " + t.spo2 + "%");
    if (t.glicemia) v.push("Glicemia capilar " + t.glicemia + " mg/dL");
    if (t.peso) v.push("Peso " + String(t.peso).replace(".", ",") + " kg");
    if (t.altura) v.push("Altura " + String(t.altura).replace(".", ",") + " cm");
    if (t.peso && t.altura) v.push("IMC " + (t.peso / Math.pow(t.altura / 100, 2)).toFixed(1).replace(".", ","));
    if (t.dor != null) v.push("Dor " + t.dor + "/10");
    const r = t.risco && RISCOS[t.risco];
    const linhas = [
      "Triagem (" + new Date(t.realizado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) + " · " +
        t.profissional_nome + (t.profissional_registro ? ", " + t.profissional_registro : "") + ")",
    ];
    if (v.length) linhas.push("Sinais vitais: " + v.join("; ") + ".");
    if (r) linhas.push("Classificação de risco: " + t.risco.charAt(0).toUpperCase() + t.risco.slice(1) + " (" + r.label.toLowerCase() + ").");
    if (t.queixa_principal) linhas.push("Queixa principal: " + t.queixa_principal);
    if (t.alergias) linhas.push("Alergias: " + t.alergias);
    if (t.medicamentos) linhas.push("Medicamentos em uso: " + t.medicamentos);
    if (t.observacoes) linhas.push("Observações da triagem: " + t.observacoes);
    return linhas.join("\n");
  }
  function inserirTriagem() {
    const t = S.triagemAtual;
    const pa = $("pront-area");
    if (!t || !pa) {
      toast("Abra um atendimento para inserir a triagem", "error");
      return;
    }
    const txt = triagemTexto(t);
    pa.value = pa.value.trim() ? pa.value.replace(/\s+$/, "") + "\n\n" + txt : txt;
    if (typeof atendEmAndamento !== "undefined" && atendEmAndamento) atendEmAndamento.pront = pa.value;
    if (typeof markAtendDirty === "function") markAtendDirty();
    toast("Triagem inserida no prontuário", "success");
  }
  function novaTriagem() {
    const el = $("atd-triagem-box");
    const pid = el && el.dataset.pid;
    if (!pid) return;
    const p = listaPacientes().find((x) => x.id === pid) || {};
    // Usa o card do paciente hoje, se houver; senão a triagem fica só no prontuário.
    const c = (S.carregado && montarCards().find((x) => x.pacienteId === pid && x.etapa.tipo !== "concluido")) || {
      key: "avulsa:" + pid,
      avulsa: true,
      f: null,
      ag: null,
      etapa: null,
      pacienteId: pid,
      nome: p.name || "Paciente",
      medico: nomeUsuario(),
      risco: null,
    };
    c.aoSalvar = () => {
      S.triagemAberta = true;
      triagemBanner(pid);
    };
    abrirTriagem(c, { doAtendimento: true });
  }

  /* ---------- API pública ---------- */
  window.AK = {
    recarregar,
    render,
    configurar,
    tipoMudou,
    salvarEtapa,
    arquivarEtapa,
    menu,
    moverPara,
    focar(tipo) {
      const e = etapaTipo(tipo);
      const col = e && document.querySelector('#ak-board .ak-col[data-etapa="' + e.id + '"]');
      if (col) {
        col.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        col.classList.add("pulse");
        setTimeout(() => col.classList.remove("pulse"), 900);
      }
    },
    abrirCard(ev, key) {
      const c = cardPorKey(key);
      if (!c) return;
      if (ehMedico()) abrirDetalhes(c);
      else menu(ev, key);
    },
    acao(a, key) {
      fecharMenu();
      const c = cardPorKey(key);
      if (c) executar(a, c, {});
    },
    extra(a, key) {
      fecharMenu();
      const c = cardPorKey(key);
      if (!c) return;
      const run = a === "confirmado" ? marcarConfirmado : a === "falta" ? marcarFalta : a === "cobranca" ? abrirAdicionarCobranca : a === "link" ? abrirLinkPagamento : abrirDetalhes;
      Promise.resolve(run(c)).catch((e) => toast("Erro: " + (e.message || e), "error"));
    },
    encaixe: abrirEncaixe,
    linkPagamento(key) {
      const c = cardPorKey(key) || (S.modal && S.modal.c);
      fecharModal();
      if (c) abrirLinkPagamento(c);
    },
    salvarEntrada,
    salvarCobranca,
    adicionarCobranca,
    cobrancaCalc,
    salvarAdicionarCobranca,
    salvarReagendamento,
    salvarEncaixe,
    salvarTriagem,
    escolherRisco,
    alertasTriagem,
    novaTriagem,
    inserirTriagem,
    triagemTexto,
    alternarTriagem() {
      S.triagemAberta = !S.triagemAberta;
      const el = $("atd-triagem-box");
      if (el) el.classList.toggle("aberta", S.triagemAberta);
    },
  };
  window.atdOnConsultaFinalizada = onConsultaFinalizada;
  window.atdOnConsultaIniciada = onConsultaIniciada;
  window.atdTriagemBanner = triagemBanner;
  // Nomes usados pelo HTML da tela e pelo carregamento do app.
  window.renderKanban = recarregar;
  window.setKanbanFilter = function (f) {
    S.filtro = f;
    const sel = $("atd-period-select");
    if (sel) sel.value = f;
    const cu = $("atd-custom");
    if (cu) cu.classList.toggle("show", f === "custom");
    recarregar();
  };

  // O quadro antigo guardava cards e etapas só no navegador.
  ["kanbanAtend", "kanbanMeta", "kanbanColsCfg"].forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  });
  setInterval(tick, 30000);
  // Sem tempo real (ou com a aba em segundo plano), sincroniza de tempos em tempos.
  setInterval(() => {
    if (!document.hidden && $("s-atendimentos") && $("s-atendimentos").style.display !== "none" && S.carregado && !S.arrastando && !(S.modal && $("modal-overlay") && $("modal-overlay").classList.contains("open")))
      recarregar();
  }, 90000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && S.carregado) recarregar();
  });
  if (usuarioAtual()) recarregar();
})();
