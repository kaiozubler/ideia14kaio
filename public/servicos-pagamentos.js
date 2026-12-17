// SERVIÇOS E PAGAMENTOS — produtos/serviços que a clínica cobra nos
// atendimentos (Configurações -> Serviços e pagamentos). Segue o contrato dos
// outros módulos: IIFE, usa window.sb, expõe window.initServicosPagamentos() e
// escreve em #s-servicos-pagamentos. As cobranças em si são lançamentos de
// receita (lancamentos_financeiros) criados pelo kanban/atendimento
// (atendimentos-kanban.js); a migração é 20261201130000_servicos_pagamentos.sql.
(function () {
  var produtos = [];
  var carregando = false;
  var salvando = false;
  var editando = null; // null = formulário fechado; {} = novo; produto = edição
  var erroCarga = false;
  var conta = null; // status do Recebimento online (/api/recebimento/conta)
  var contaErro = false;
  var salvandoConta = false;

  var TIP_PADRAO =
    "Ativar essa opção fará o sistema ignorar os demais produtos e considerará todas as consultas como sendo apenas este produto";

  function raiz() {
    return document.getElementById("s-servicos-pagamentos");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function toast(msg, tipo) {
    if (typeof window.showToast === "function") window.showToast(msg, tipo);
  }
  function dinheiro(v) {
    return "R$ " + (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function numero(v) {
    var s = String(v == null ? "" : v).trim().replace(",", ".");
    return s === "" ? null : Number(s);
  }
  function descontoTexto(p) {
    if (p.desconto_max == null) return "Desconto sem limite";
    return p.desconto_max_tipo === "valor"
      ? "Desconto até " + dinheiro(p.desconto_max)
      : "Desconto até " + String(Number(p.desconto_max)).replace(".", ",") + "%";
  }
  function avisarKanban() {
    if (window.AK && typeof window.AK.recarregar === "function") window.AK.recarregar();
  }

  function formHtml() {
    var p = editando || {};
    var novo = !p.id;
    return (
      '<div class="sp-panel sp-form">' +
      '<div class="sp-titulo"><div><h2>' + (novo ? "Novo produto" : "Editar produto") + "</h2>" +
      "<p>Aparece no seletor de “Adicionar cobrança” do atendimento.</p></div></div>" +
      '<div class="sp-grid">' +
      '<label class="sp-campo">Nome<input class="sp-input" id="sp-nome" maxlength="80" value="' + esc(p.nome || "") + '" placeholder="Ex.: Consulta particular, Retorno, Eletrocardiograma" /></label>' +
      '<label class="sp-campo">Valor (R$)<input class="sp-input" id="sp-valor" type="number" min="0" step="0.01" value="' + esc(p.valor != null ? p.valor : "") + '" placeholder="0,00" /></label>' +
      '<label class="sp-campo sp-largo">Descrição<textarea class="sp-input" id="sp-desc" maxlength="500" rows="2" placeholder="Opcional">' + esc(p.descricao || "") + "</textarea></label>" +
      '<div class="sp-campo">Desconto máximo permitido<div class="sp-linha">' +
      '<input class="sp-input" id="sp-dmax" type="number" min="0" step="0.01" value="' + esc(p.desconto_max != null ? p.desconto_max : "") + '" placeholder="Sem limite" />' +
      '<select class="sp-input sp-curto" id="sp-dtipo">' +
      '<option value="percentual"' + (p.desconto_max_tipo !== "valor" ? " selected" : "") + ">%</option>" +
      '<option value="valor"' + (p.desconto_max_tipo === "valor" ? " selected" : "") + ">R$</option>" +
      "</select></div><small>Deixe em branco para não limitar.</small></div>" +
      "</div>" +
      '<div class="sp-acoes">' +
      '<button type="button" class="sp-btn" data-a="cancelar">Cancelar</button>' +
      '<button type="button" class="sp-btn primary" data-a="salvar"' + (salvando ? " disabled" : "") + '><i class="ti ti-check"></i> ' + (novo ? "Criar produto" : "Salvar") + "</button>" +
      "</div></div>"
    );
  }

  function linhaHtml(p) {
    return (
      '<div class="sp-item' + (p.ativo ? "" : " inativo") + (p.padrao ? " padrao" : "") + '">' +
      '<div class="sp-item-id"><div class="sp-item-nome">' + esc(p.nome) +
      (p.padrao ? '<span class="sp-tag"><i class="ti ti-star-filled"></i>Padrão</span>' : "") +
      (p.ativo ? "" : '<span class="sp-tag cinza">Inativo</span>') + "</div>" +
      (p.descricao ? '<div class="sp-item-desc">' + esc(p.descricao) + "</div>" : "") + "</div>" +
      '<div class="sp-item-num"><b>' + dinheiro(p.valor) + "</b><small>" + esc(descontoTexto(p)) + "</small></div>" +
      '<label class="sp-switch" title="' + (p.ativo ? "Inativar" : "Ativar") + ' produto"><input type="checkbox" data-a="ativo" data-id="' + p.id + '"' + (p.ativo ? " checked" : "") + "><span></span><em>Ativo</em></label>" +
      '<span class="sp-padrao"><label class="sp-switch"><input type="checkbox" data-a="padrao" data-id="' + p.id + '"' + (p.padrao ? " checked" : "") + (p.ativo ? "" : " disabled") + "><span></span>" +
      "<em>Produto padrão</em></label>" +
      '<i class="ti ti-info-circle sp-tip" tabindex="0" role="note" data-tip="' + esc(TIP_PADRAO) + '" aria-label="' + esc(TIP_PADRAO) + '"></i></span>' +
      '<button type="button" class="sp-icone" title="Editar" data-a="editar" data-id="' + p.id + '"><i class="ti ti-pencil"></i></button>' +
      "</div>"
    );
  }

  function render() {
    var r = raiz();
    if (!r) return;
    var padrao = produtos.find(function (p) {
      return p.padrao;
    });
    var corpo;
    if (carregando && !produtos.length) {
      corpo = '<div class="sp-panel sp-vazio"><i class="ti ti-loader-2"></i> Carregando produtos…</div>';
    } else if (erroCarga) {
      corpo = '<div class="sp-panel sp-vazio"><i class="ti ti-alert-triangle"></i> Não foi possível carregar os produtos.</div>';
    } else {
      corpo =
        (editando ? formHtml() : "") +
        (padrao
          ? '<div class="sp-aviso"><i class="ti ti-star"></i><span>Produto padrão ativo: <b>' + esc(padrao.nome) +
            "</b>. Todo atendimento gera essa cobrança (" + dinheiro(padrao.valor) + ") e os demais produtos ficam ocultos no atendimento.</span></div>"
          : "") +
        '<div class="sp-panel">' +
        '<div class="sp-titulo"><div><h2>Produtos e serviços</h2><p>Nome, valor e desconto máximo de cada item cobrado no atendimento.</p></div>' +
        (editando ? "" : '<button type="button" class="sp-btn primary" data-a="novo"><i class="ti ti-plus"></i> Novo produto</button>') + "</div>" +
        (produtos.length
          ? '<div class="sp-lista">' + produtos.map(linhaHtml).join("") + "</div>"
          : '<div class="sp-vazio"><i class="ti ti-receipt"></i> Nenhum produto cadastrado ainda.</div>') +
        "</div>";
    }
    r.innerHTML =
      '<button class="btn ghost sm" onclick="goScreen(\'configuracoes\')"><i class="ti ti-arrow-left"></i> Voltar</button>' +
      '<div class="sp-head"><div><h1>Serviços e pagamentos</h1><p>Produtos cobrados nos atendimentos e regras de pagamento.</p></div></div>' +
      recebimentoHtml() +
      corpo;
  }

  function lerForm() {
    var nome = (document.getElementById("sp-nome").value || "").trim();
    var valor = numero(document.getElementById("sp-valor").value);
    var dmax = numero(document.getElementById("sp-dmax").value);
    var dtipo = document.getElementById("sp-dtipo").value === "valor" ? "valor" : "percentual";
    if (!nome) return { erro: "Dê um nome ao produto" };
    if (valor == null || !isFinite(valor) || valor < 0) return { erro: "Informe um valor válido" };
    if (dmax != null && (!isFinite(dmax) || dmax < 0)) return { erro: "Desconto máximo inválido" };
    if (dmax != null && dtipo === "percentual" && dmax > 100) return { erro: "O desconto máximo em % vai até 100" };
    if (dmax != null && dtipo === "valor" && dmax > valor) return { erro: "O desconto máximo não pode passar do valor" };
    return {
      linha: {
        nome: nome,
        valor: Math.round(valor * 100) / 100,
        descricao: (document.getElementById("sp-desc").value || "").trim() || null,
        desconto_max: dmax,
        desconto_max_tipo: dtipo,
      },
    };
  }

  async function salvar() {
    if (salvando) return;
    var f = lerForm();
    if (f.erro) return toast(f.erro, "error");
    salvando = true;
    try {
      var res = editando && editando.id
        ? await window.sb.from("servicos_produtos").update(f.linha).eq("id", editando.id)
        : await window.sb.from("servicos_produtos").insert(f.linha);
      if (res.error) throw res.error;
      toast(editando && editando.id ? "Produto atualizado" : "Produto criado", "success");
      editando = null;
      await carregar();
      avisarKanban();
    } catch (e) {
      toast("Não foi possível salvar: " + (e.message || e), "error");
    }
    salvando = false;
    render();
  }

  async function alternar(id, campo, ligado) {
    var p = produtos.find(function (x) {
      return x.id === id;
    });
    if (!p) return;
    try {
      if (campo === "ativo") {
        // Produto padrão precisa estar ativo: inativar também tira o padrão.
        var patch = ligado ? { ativo: true } : { ativo: false, padrao: false };
        var r1 = await window.sb.from("servicos_produtos").update(patch).eq("id", id);
        if (r1.error) throw r1.error;
        toast(ligado ? "Produto ativado" : "Produto inativado", "success");
      } else {
        if (ligado) {
          // Só um padrão por clínica (índice único): desliga o anterior antes.
          var r2 = await window.sb.from("servicos_produtos").update({ padrao: false }).eq("padrao", true).neq("id", id);
          if (r2.error) throw r2.error;
        }
        var r3 = await window.sb.from("servicos_produtos").update({ padrao: ligado }).eq("id", id);
        if (r3.error) throw r3.error;
        toast(ligado ? "“" + p.nome + "” agora é o produto padrão" : "Produto padrão desativado", "success");
      }
      await carregar();
      avisarKanban();
    } catch (e) {
      toast("Não foi possível alterar: " + (e.message || e), "error");
      await carregar();
    }
  }

  // ---------- Recebimento online (conta Asaas da clínica) ----------
  // A chave nunca volta do servidor: /api/recebimento/conta devolve só status,
  // nome/documento mascarado e os 4 últimos caracteres da chave.

  async function api(metodo, body) {
    var s = window.sb ? (await window.sb.auth.getSession()).data.session : null;
    if (!s) throw new Error("Sessão expirada. Entre novamente.");
    var opts = { method: metodo, headers: { Authorization: "Bearer " + s.access_token } };
    if (body) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    var resp = await fetch("/api/recebimento/conta", opts);
    var data = await resp.json().catch(function () {
      return {};
    });
    if (!resp.ok) throw new Error(data.message || data.error || "Erro " + resp.status);
    return data;
  }

  async function carregarConta() {
    try {
      conta = await api("GET");
      contaErro = false;
    } catch (e) {
      console.error("recebimento online", e);
      contaErro = true;
    }
    render();
  }

  function dataHora(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  }

  function recebimentoHtml() {
    var corpo;
    if (contaErro) {
      corpo = '<div class="sp-vazio"><i class="ti ti-alert-triangle"></i> Não foi possível carregar o recebimento online.</div>';
    } else if (!conta) {
      corpo = '<div class="sp-vazio"><i class="ti ti-loader-2"></i> Carregando…</div>';
    } else if (conta.conectado) {
      corpo =
        '<div class="sp-conta">' +
        '<span class="sp-selo ok"><i class="ti ti-circle-check"></i> Conectado</span>' +
        '<span class="sp-selo ' + (conta.ambiente === "production" ? "prod" : "teste") + '">' +
        (conta.ambiente === "production" ? "Produção" : "Sandbox (teste)") + "</span>" +
        "<div><b>" + esc(conta.conta_nome || "Conta Asaas") + "</b>" +
        (conta.conta_documento ? " · " + esc(conta.conta_documento) : "") +
        '<small>Chave ••••' + esc(conta.api_key_final || "") +
        (conta.ultimo_evento_em ? " · último aviso do Asaas em " + esc(dataHora(conta.ultimo_evento_em)) : " · aguardando o primeiro aviso do Asaas") +
        "</small></div></div>";
    } else {
      corpo =
        '<div class="sp-conta"><span class="sp-selo">Não conectado</span>' +
        "<div><small>Conecte a conta Asaas da clínica para gerar links de pagamento (PIX, cartão ou boleto). O dinheiro cai direto na conta da clínica.</small></div></div>";
    }
    var botao = "";
    if (conta && conta.pode_configurar) {
      botao = '<button type="button" class="sp-btn' + (conta.conectado ? "" : " primary") + '" data-a="config-pagamento"><i class="ti ti-plug-connected"></i> ' +
        (conta.conectado ? "Gerenciar" : "Conectar Asaas") + "</button>";
    }
    if (conta && conta.conectado) corpo += envioHtml();
    return (
      '<div class="sp-panel">' +
      '<div class="sp-titulo"><div><h2>Recebimento online</h2><p>Links de pagamento enviados ao paciente, com baixa automática.</p></div>' + botao + "</div>" +
      corpo +
      (conta && !conta.pode_configurar ? '<p class="sp-nota"><i class="ti ti-lock"></i> Só o titular da clínica configura o recebimento online.</p>' : "") +
      "</div>"
    );
  }

  // Quando o link de pagamento sai sozinho para o paciente pelo WhatsApp da
  // clínica. Fora destes momentos, a recepção gera o link pelo card
  // (Link de pagamento / QR Code) e envia ou mostra na hora.
  function envioHtml() {
    var dis = conta.pode_configurar ? "" : " disabled";
    function chave(campo, rotulo) {
      return '<label class="sp-switch"><input type="checkbox" data-a="envio" data-campo="' + campo + '"' +
        (conta[campo] ? " checked" : "") + dis + "><span></span><em>" + rotulo + "</em></label>";
    }
    return (
      '<div class="sp-envio"><h3>Envio automático do link de pagamento</h3>' +
      "<p>O paciente recebe pelo WhatsApp da clínica o link (PIX, cartão ou boleto) do valor lançado no atendimento. Cada link é enviado uma vez só.</p>" +
      '<div class="sp-envio-ops">' +
      chave("auto_agendamento", "Ao agendar") +
      chave("auto_chegada", "Na chegada do paciente") +
      chave("auto_finalizacao", "Ao finalizar o atendimento") +
      '<label>Vence em <input class="sp-input" type="number" min="0" max="30" data-a="envio-dias" value="' +
      esc(conta.vencimento_dias == null ? 3 : conta.vencimento_dias) + '"' + dis + "> dias</label></div>" +
      "<p>Ao agendar, é cobrado o produto padrão. Fora da janela de 24h do WhatsApp, o envio usa o modelo aprovado de finalidade “Cobrança” (WhatsApp dos pacientes › Modelos).</p>" +
      "</div>"
    );
  }

  async function salvarEnvio() {
    if (!conta || !conta.pode_configurar) return;
    var r = raiz();
    var dados = { vencimento_dias: conta.vencimento_dias == null ? 3 : conta.vencimento_dias };
    r.querySelectorAll('input[data-a="envio"]').forEach(function (el) {
      dados[el.getAttribute("data-campo")] = el.checked;
    });
    var dias = r.querySelector('input[data-a="envio-dias"]');
    if (dias) dados.vencimento_dias = Math.max(0, Math.min(30, parseInt(dias.value, 10) || 0));
    try {
      conta = await api("PATCH", dados);
      toast("Envio do link de pagamento atualizado", "success");
    } catch (e) {
      toast(e.message || String(e), "error");
    }
    render();
  }

  function abrirConfigPagamento() {
    var ov = document.getElementById("modal-overlay");
    if (!ov || !conta || !conta.pode_configurar) return;
    var velho = document.getElementById("m-sp-config-pagamento");
    if (velho) velho.remove();
    var amb = conta.ambiente || "sandbox";
    ov.insertAdjacentHTML(
      "beforeend",
      '<div class="modal akm" id="m-sp-config-pagamento" style="display:none;width:500px">' +
        '<div class="mhd"><div class="akm-ic g-emerald"><i class="ti ti-settings-dollar"></i></div>' +
        '<div class="akm-ht"><span class="mhd-title">Recebimento online</span><span class="akm-sub">Conta Asaas da clínica</span></div>' +
        '<button class="mclose" onclick="closeModal()"><i class="ti ti-x"></i></button></div>' +
        '<div class="mbody">' +
        '<ol class="sp-passos">' +
        "<li>Crie ou acesse a conta da clínica em <b>asaas.com</b> (para testar, use <b>sandbox.asaas.com</b>).</li>" +
        "<li>No Asaas, vá em <b>Integrações › Chaves de API</b> e gere uma chave.</li>" +
        "<li>Cole a chave abaixo. O MediCopilot confere a chave e cadastra sozinho o aviso de pagamento (webhook).</li></ol>" +
        '<label class="sp-campo">Ambiente<select class="sp-input" id="sp-rec-amb">' +
        '<option value="sandbox"' + (amb === "sandbox" ? " selected" : "") + ">Sandbox (teste, sem dinheiro real)</option>" +
        '<option value="production"' + (amb === "production" ? " selected" : "") + ">Produção</option></select></label>" +
        '<label class="sp-campo" style="margin-top:10px">Chave de API' +
        '<input class="sp-input" id="sp-rec-chave" type="password" autocomplete="off" spellcheck="false" placeholder="' +
        (conta.conectado ? "Salva (••••" + esc(conta.api_key_final || "") + "). Cole outra para trocar" : "$aact_...") + '" />' +
        "<small>Fica guardada cifrada no servidor e não aparece de novo na tela.</small></label>" +
        '<p class="akm-hint"><i class="ti ti-info-circle"></i> As taxas de cada pagamento são cobradas pelo Asaas, direto na conta da clínica.</p>' +
        "</div>" +
        '<div class="mfoot">' +
        (conta.conectado ? '<button class="btn" id="sp-rec-desconectar" style="margin-right:auto;color:#b91c1c">Desconectar</button>' : "") +
        '<button class="btn" onclick="closeModal()">Cancelar</button>' +
        '<button class="btn primary" id="sp-rec-salvar"><i class="ti ti-plug-connected"></i> ' + (conta.conectado ? "Trocar chave" : "Conectar") + "</button></div></div>",
    );
    document.getElementById("sp-rec-salvar").addEventListener("click", conectar);
    var d = document.getElementById("sp-rec-desconectar");
    if (d) d.addEventListener("click", desconectar);
    if (typeof window.openModal === "function") window.openModal("sp-config-pagamento");
  }

  function travarModal(texto) {
    ["sp-rec-salvar", "sp-rec-desconectar"].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.disabled = !!texto;
    });
    var s = document.getElementById("sp-rec-salvar");
    if (s)
      s.innerHTML = texto
        ? '<i class="ti ti-loader-2"></i> ' + texto
        : '<i class="ti ti-plug-connected"></i> ' + (conta && conta.conectado ? "Trocar chave" : "Conectar");
  }

  async function conectar() {
    if (salvandoConta) return;
    var chave = (document.getElementById("sp-rec-chave").value || "").trim();
    var ambiente = document.getElementById("sp-rec-amb").value;
    if (!chave) return toast("Cole a chave de API do Asaas", "error");
    salvandoConta = true;
    travarModal("Conferindo no Asaas…");
    try {
      conta = await api("POST", { ambiente: ambiente, api_key: chave });
      toast("Conta Asaas conectada", "success");
      if (typeof window.closeModal === "function") window.closeModal();
    } catch (e) {
      toast(e.message || String(e), "error");
      travarModal(null);
    }
    salvandoConta = false;
    render();
  }

  async function desconectar() {
    if (salvandoConta) return;
    if (!window.confirm("Desconectar a conta Asaas? Novos links de pagamento deixam de ser gerados. Cobranças já criadas continuam no Asaas.")) return;
    salvandoConta = true;
    travarModal("Desconectando…");
    try {
      conta = await api("DELETE");
      toast("Conta Asaas desconectada", "success");
      if (typeof window.closeModal === "function") window.closeModal();
    } catch (e) {
      toast(e.message || String(e), "error");
      travarModal(null);
    }
    salvandoConta = false;
    render();
  }

  function aoClicar(ev) {
    var el = ev.target.closest("[data-a]");
    if (!el || !raiz().contains(el) || el.tagName === "INPUT") return;
    var a = el.getAttribute("data-a");
    if (a === "novo") {
      editando = {};
      render();
      var n = document.getElementById("sp-nome");
      if (n) n.focus();
    } else if (a === "editar") {
      editando = produtos.find(function (p) {
        return p.id === el.getAttribute("data-id");
      }) || null;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (a === "cancelar") {
      editando = null;
      render();
    } else if (a === "salvar") {
      salvar();
    } else if (a === "config-pagamento") {
      abrirConfigPagamento();
    }
  }
  function aoMudar(ev) {
    var el = ev.target;
    if (!el || el.tagName !== "INPUT") return;
    var a = el.getAttribute("data-a");
    if (a === "envio" || a === "envio-dias") return salvarEnvio();
    if (el.type !== "checkbox") return;
    if (a === "ativo" || a === "padrao") alternar(el.getAttribute("data-id"), a, el.checked);
  }

  async function carregar() {
    var res = await window.sb
      .from("servicos_produtos")
      .select("*")
      .order("padrao", { ascending: false })
      .order("ativo", { ascending: false })
      .order("nome");
    if (res.error) throw res.error;
    produtos = res.data || [];
    erroCarga = false;
    render();
  }

  window.initServicosPagamentos = async function () {
    var r = raiz();
    if (!r) return;
    if (!r.dataset.ligado) {
      r.dataset.ligado = "1";
      r.addEventListener("click", aoClicar);
      r.addEventListener("change", aoMudar);
    }
    if (carregando) return;
    carregando = true;
    editando = null;
    render();
    carregarConta();
    try {
      await carregar();
    } catch (e) {
      console.error("servicos-pagamentos", e);
      erroCarga = true;
    }
    carregando = false;
    render();
  };
})();
