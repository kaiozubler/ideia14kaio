/* Link de pagamento do paciente (Recebimento online, conta Asaas da clínica).
 *
 * window.Recebimento.abrir({ lancamentoId | agendamentoId, nome, telefone })
 *   Gera (ou reaproveita) a cobrança e mostra QR Code PIX, PIX copia e cola e
 *   o link da fatura (PIX, cartão ou boleto), com "Enviar pelo WhatsApp da
 *   clínica" e "Abrir no WhatsApp" (envio manual pelo celular da recepção).
 *   O modal acompanha o lançamento pelo tempo real e mostra quando o
 *   paciente pagou (a baixa é feita pelo webhook do Asaas).
 *
 * window.Recebimento.automatico(momento, { lancamentoId | agendamentoId })
 *   Chamado ao agendar, na chegada e ao finalizar. O servidor só envia se a
 *   clínica ligou aquele momento em Configurações › Serviços e pagamentos.
 *
 * Tudo passa por /api/recebimento/cobranca: o valor vem do lançamento no
 * banco, e a chave do Asaas nunca chega ao navegador.
 */
(function () {
  var estado = null; // { req, dados, canal }

  function $(id) {
    return document.getElementById(id);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function toast(m, t) {
    if (typeof window.showToast === "function") window.showToast(m, t);
    else console.log(m);
  }
  function dinheiro(v) {
    return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  function dataBr(iso) {
    if (!iso) return "";
    var p = String(iso).slice(0, 10).split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
  }

  async function chamar(body) {
    var s = window.sb ? (await window.sb.auth.getSession()).data.session : null;
    if (!s) throw new Error("Sessão expirada. Entre novamente.");
    var resp = await fetch("/api/recebimento/cobranca", {
      method: "POST",
      headers: { Authorization: "Bearer " + s.access_token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    var data = await resp.json().catch(function () {
      return {};
    });
    if (!resp.ok) {
      var err = new Error(data.message || data.error || "Erro " + resp.status);
      err.codigo = data.error;
      throw err;
    }
    return data;
  }

  function corpoReq(req) {
    return req.lancamentoId ? { lancamento_id: req.lancamentoId } : { agendamento_id: req.agendamentoId };
  }

  /* ---------- modal ---------- */
  function montarModal(titulo, sub) {
    var ov = $("modal-overlay");
    if (!ov) return false;
    var velho = $("m-rc-link");
    if (velho) velho.remove();
    ov.insertAdjacentHTML(
      "beforeend",
      '<div class="modal akm rc-modal" id="m-rc-link" style="display:none;width:480px">' +
        '<div class="mhd"><div class="akm-ic g-emerald"><i class="ti ti-qrcode"></i></div>' +
        '<div class="akm-ht"><span class="mhd-title">' + esc(titulo) + "</span>" +
        (sub ? '<span class="akm-sub">' + esc(sub) + "</span>" : "") + "</div>" +
        '<button class="mclose" onclick="closeModal()"><i class="ti ti-x"></i></button></div>' +
        '<div class="mbody" id="rc-corpo"><div class="rc-carregando"><i class="ti ti-loader-2"></i> Gerando cobrança no Asaas…</div></div>' +
        '<div class="mfoot" id="rc-rodape"><button class="btn" onclick="closeModal()">Fechar</button></div></div>',
    );
    if (typeof window.openModal === "function") window.openModal("rc-link");
    return true;
  }

  function telefoneWa(tel) {
    var d = String(tel || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.length === 10 || d.length === 11) d = "55" + d;
    return d;
  }

  function mensagemManual(d) {
    var nome = String((estado && estado.req.nome) || "").trim().split(/\s+/)[0];
    return (
      "Olá" + (nome ? ", " + nome : "") + "! Segue o link para pagamento do seu atendimento, no valor de " +
      dinheiro(d.cobranca.valor) + " (vencimento " + dataBr(d.cobranca.vencimento) + "):\n" + d.cobranca.link +
      "\n\nVocê pode pagar por PIX, cartão ou boleto."
    );
  }

  function render() {
    var corpo = $("rc-corpo");
    var rodape = $("rc-rodape");
    if (!corpo || !estado || !estado.dados) return;
    var c = estado.dados.cobranca;
    var pix = c.pix;
    var html = "";
    if (c.ambiente === "sandbox")
      html += '<div class="rc-sandbox"><i class="ti ti-flask"></i> Ambiente de teste (Sandbox): nenhum dinheiro real é cobrado.</div>';
    html +=
      '<div class="rc-resumo"><div><span>Valor</span><b>' + esc(dinheiro(c.valor)) + "</b></div>" +
      "<div><span>Vencimento</span><b>" + esc(dataBr(c.vencimento)) + "</b></div>" +
      '<div><span>Situação</span><b class="rc-st ' + (c.pago ? "pago" : "aberto") + '">' +
      (c.pago ? '<i class="ti ti-circle-check"></i> Pago' : '<i class="ti ti-clock"></i> Aguardando pagamento') + "</b></div></div>";
    if (c.pago) {
      html += '<div class="rc-pago"><i class="ti ti-circle-check"></i> Pagamento recebido. A baixa já foi feita no Faturamento.</div>';
    } else {
      if (pix && pix.imagem) {
        html +=
          '<div class="rc-qr"><img src="' + esc(pix.imagem) + '" alt="QR Code PIX" width="200" height="200" />' +
          "<small>Peça ao paciente para escanear com o app do banco.</small></div>";
      } else {
        html +=
          '<p class="akm-hint"><i class="ti ti-info-circle"></i> QR Code PIX indisponível: cadastre uma chave PIX na conta Asaas da clínica. O link abaixo continua aceitando cartão e boleto.</p>';
      }
      if (pix && pix.copia_cola) {
        html +=
          '<label class="rc-campo">PIX copia e cola<div class="rc-linha"><input readonly id="rc-pix" value="' + esc(pix.copia_cola) + '" />' +
          '<button class="btn" data-rc="copiar-pix"><i class="ti ti-copy"></i></button></div></label>';
      }
      html +=
        '<label class="rc-campo">Link de pagamento (PIX, cartão ou boleto)<div class="rc-linha"><input readonly id="rc-link" value="' + esc(c.link) + '" />' +
        '<button class="btn" data-rc="copiar-link" title="Copiar link"><i class="ti ti-copy"></i></button>' +
        '<a class="btn" href="' + esc(c.link) + '" target="_blank" rel="noopener" title="Abrir fatura"><i class="ti ti-external-link"></i></a></div></label>';
      if (c.enviado_whatsapp_em)
        html += '<p class="rc-enviado"><i class="ti ti-brand-whatsapp"></i> Link enviado pelo WhatsApp em ' +
          esc(new Date(c.enviado_whatsapp_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })) + ".</p>";
      if (estado.erroWhats)
        html += '<div class="akm-alert"><i class="ti ti-alert-triangle"></i> ' + esc(estado.erroWhats) + "</div>";
    }
    corpo.innerHTML = html;
    rodape.innerHTML = c.pago
      ? '<button class="btn primary" onclick="closeModal()">Fechar</button>'
      : '<button class="btn" data-rc="wa-manual" style="margin-right:auto"><i class="ti ti-brand-whatsapp"></i> Abrir no WhatsApp</button>' +
        '<button class="btn" onclick="closeModal()">Fechar</button>' +
        '<button class="btn primary" data-rc="enviar" id="rc-enviar"><i class="ti ti-send"></i> ' +
        (c.enviado_whatsapp_em ? "Reenviar" : "Enviar") + " pelo WhatsApp da clínica</button>";
  }

  function erroNoModal(msg) {
    var corpo = $("rc-corpo");
    if (!corpo) return;
    corpo.innerHTML = '<div class="akm-alert"><i class="ti ti-alert-triangle"></i> ' + esc(msg) + "</div>";
  }

  function acompanharPagamento(lancamentoId) {
    pararAcompanhamento();
    if (!window.sb || !lancamentoId || typeof window.sb.channel !== "function") return;
    estado.canal = window.sb
      .channel("rc-lanc-" + lancamentoId)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "lancamentos_financeiros", filter: "id=eq." + lancamentoId }, function (p) {
        if (!estado || !estado.dados || !p.new || !p.new.pago) return;
        estado.dados.cobranca.pago = true;
        render();
        toast("Pagamento recebido de " + (estado.req.nome || "paciente"), "success");
      })
      .subscribe();
  }
  function pararAcompanhamento() {
    if (estado && estado.canal && window.sb) {
      try {
        window.sb.removeChannel(estado.canal);
      } catch (e) {}
      estado.canal = null;
    }
  }

  async function abrir(req) {
    req = req || {};
    if (!req.lancamentoId && !req.agendamentoId) return toast("Lance a cobrança antes de gerar o link", "error");
    pararAcompanhamento();
    estado = { req: req, dados: null, canal: null };
    if (!montarModal("Link de pagamento", req.nome || "")) return;
    try {
      var d = await chamar(Object.assign(corpoReq(req), { momento: "manual" }));
      if (!estado || estado.req !== req) return;
      estado.dados = d;
      req.lancamentoId = d.lancamento_id || req.lancamentoId;
      render();
      if (!d.cobranca.pago) acompanharPagamento(d.lancamento_id);
    } catch (e) {
      erroNoModal(e.message || String(e));
      if (e.codigo === "sem_conta" && $("rc-rodape"))
        $("rc-rodape").insertAdjacentHTML(
          "afterbegin",
          '<button class="btn primary" style="margin-right:auto" onclick="closeModal();goScreen(\'servicos-pagamentos\')"><i class="ti ti-settings"></i> Configurar</button>',
        );
    }
  }

  async function enviarWhats() {
    if (!estado || !estado.dados) return;
    var b = $("rc-enviar");
    if (b) {
      b.disabled = true;
      b.innerHTML = '<i class="ti ti-loader-2"></i> Enviando…';
    }
    estado.erroWhats = null;
    try {
      var d = await chamar({ lancamento_id: estado.dados.lancamento_id, momento: "manual", enviar_whatsapp: true });
      estado.dados = d;
      if (d.whatsapp && d.whatsapp.enviado) toast("Link de pagamento enviado pelo WhatsApp", "success");
      else estado.erroWhats = (d.whatsapp && d.whatsapp.erro) || "Não foi possível enviar pelo WhatsApp.";
    } catch (e) {
      estado.erroWhats = e.message || String(e);
    }
    render();
  }

  function copiar(id, rotulo) {
    var el = $(id);
    if (!el) return;
    var ok = function () {
      toast(rotulo + " copiado", "success");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(el.value).then(ok, function () {
      el.select();
      document.execCommand("copy");
      ok();
    });
    else {
      el.select();
      document.execCommand("copy");
      ok();
    }
  }

  document.addEventListener("click", function (ev) {
    var el = ev.target.closest && ev.target.closest("[data-rc]");
    if (!el || !el.closest("#m-rc-link")) return;
    var a = el.getAttribute("data-rc");
    if (a === "copiar-pix") copiar("rc-pix", "PIX copia e cola");
    else if (a === "copiar-link") copiar("rc-link", "Link");
    else if (a === "enviar") enviarWhats();
    else if (a === "wa-manual" && estado && estado.dados) {
      var tel = telefoneWa(estado.req.telefone);
      window.open("https://wa.me/" + tel + "?text=" + encodeURIComponent(mensagemManual(estado.dados)), "_blank", "noopener");
    }
  });

  // Fechar o modal encerra a escuta do pagamento.
  var closeOriginal = null;
  function ligarFechamento() {
    if (closeOriginal || typeof window.closeModal !== "function") return;
    closeOriginal = window.closeModal;
    window.closeModal = function () {
      if ($("m-rc-link") && $("m-rc-link").style.display !== "none") pararAcompanhamento();
      return closeOriginal.apply(this, arguments);
    };
  }

  /* ---------- envio automático ---------- */
  async function automatico(momento, req) {
    req = req || {};
    if (!req.lancamentoId && !req.agendamentoId) return;
    try {
      var d = await chamar(Object.assign(corpoReq(req), { momento: momento, automatico: true }));
      if (d.enviado) toast("Link de pagamento enviado ao paciente pelo WhatsApp", "success");
      else if (d.ok === false && d.message) toast("Link de pagamento não enviado: " + d.message, "error");
    } catch (e) {
      console.warn("[recebimento] envio automático", e);
    }
  }

  window.Recebimento = {
    abrir: function (req) {
      ligarFechamento();
      return abrir(req);
    },
    automatico: automatico,
  };
})();
