/* ==========================================================================
   Protein House POA · Página de revenda

   CONFIG: tudo o que muda com frequência fica aqui.
   Para editar, troque só o que está depois dos dois-pontos e mantenha
   as aspas e as vírgulas como estão.
   ========================================================================== */

var CONFIG = {
  // WhatsApp que recebe os contatos: só números, com 55 + DDD.
  whatsapp: "5551996668068",

  // Mensagem dos botões de WhatsApp direto (sem formulário).
  mensagemPadrao: "Oi! Vi a página de revenda do Reset 5 Dias e quero saber mais.",

  // Primeira linha da mensagem montada pelo formulário.
  mensagemFormulario: "Oi! Quero ser revendedora do Reset 5 Dias.",

  // Faixa de renda extra potencial divulgada na página.
  faixaRenda: "R$ 500 a R$ 2.500",

  // Valores usados nos textos e na conta de exemplo.
  precoVenda: 50,        // preço do kit para a cliente final
  custoPorKit: 25,       // quanto a revendedora paga por kit, usado na conta de exemplo

  // Conta de exemplo: kits vendidos por dia, de segunda a sexta.
  cenariosPorDia: [1, 3, 5],
  diasPorSemana: 5,
  semanasPorMes: 4,

  // Pacotes de entrada. Com "pendente: true" o cartão vira um aviso "A DEFINIR".
  pacotes: [
    { rotulo: "Investimento 1", nome: "Kit Inicial", kits: 20,  preco: 379,  parcelas: "ou 3x de R$ 127" },
    { rotulo: "Investimento 2", nome: "Kit 2",       kits: 265, preco: 2999, parcelas: "ou 3x de R$ 999,90" }
  ],

  // Textos ainda não definidos. Enquanto estiverem vazios (""), a página
  // mostra o aviso "A DEFINIR". Preencha e o aviso some sozinho.
  regiao: "Você pode ser revendedora morando em qualquer bairro, cidade, estado ou país.",
  entrega: ""       // ex.: "Você retira na Protein House ou recebe em casa pelos Correios."
};

/* Dados da unidade (WhatsApp, nome) vêm do painel e chegam em window.UNIDADE. */
if (window.UNIDADE) {
  if (window.UNIDADE.whatsapp) CONFIG.whatsapp = window.UNIDADE.whatsapp;
}

/* ==========================================================================
   Daqui para baixo é o funcionamento da página.
   ========================================================================== */

(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- Utilidades ---------- */

  function reais(valor) {
    var inteiro = Math.round(valor) === valor;
    return "R$ " + valor.toLocaleString("pt-BR", {
      minimumFractionDigits: inteiro ? 0 : 2,
      maximumFractionDigits: 2
    });
  }

  function foneBonito(numero) {
    var m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(numero);
    return m ? "(" + m[1] + ") " + m[2] + "-" + m[3] : numero;
  }

  function linkWhats(mensagem) {
    return "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(mensagem);
  }

  // Origem do visitante: utm_content, depois utm_source, senão "direto".
  var origem = (function () {
    try {
      var p = new URLSearchParams(window.location.search);
      return p.get("utm_content") || p.get("utm_source") || "direto";
    } catch (e) {
      return "direto";
    }
  })();

  // Parâmetros do anúncio (UTM, fbclid, gclid) guardados junto com o contato.
  var paramsAnuncio = (function () {
    var dados = {};
    try {
      var p = new URLSearchParams(window.location.search);
      ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach(function (k) {
        var v = p.get(k);
        if (v) dados[k] = v.slice(0, 300);
      });
    } catch (e) {}
    return dados;
  })();

  // Visitante e sessão: identificadores aleatórios guardados no navegador, sem dado pessoal.
  function novoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "v-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
  }
  function idGuardado(storage, chave) {
    try {
      var id = storage.getItem(chave);
      if (!id) { id = novoId(); storage.setItem(chave, id); }
      return id;
    } catch (e) { return novoId(); }
  }
  var visitanteId = idGuardado(window.localStorage, "ph_visitante");
  var sessaoId = idGuardado(window.sessionStorage, "ph_sessao");

  // Visitas e cliques vão para /api/eventos, junto com a origem do anúncio.
  function evento(tipo, botao) {
    registrar("/api/eventos", {
      pagina: "revenda", tipo: tipo, botao: botao || "", visitanteId: visitanteId, sessaoId: sessaoId,
      utmSource: paramsAnuncio.utm_source, utmMedium: paramsAnuncio.utm_medium,
      utmCampaign: paramsAnuncio.utm_campaign, utmContent: paramsAnuncio.utm_content
    });
  }

  function registrar(caminho, dados) {
    try {
      var corpo = { unidade: (window.UNIDADE && window.UNIDADE.slug) || null, pagina: window.location.href.slice(0, 500), referrer: document.referrer.slice(0, 500) };
      Object.keys(paramsAnuncio).forEach(function (k) { corpo[k] = paramsAnuncio[k]; });
      Object.keys(dados || {}).forEach(function (k) { corpo[k] = dados[k]; });
      var json = JSON.stringify(corpo);
      if (navigator.sendBeacon && navigator.sendBeacon(caminho, new Blob([json], { type: "application/json" }))) return;
      fetch(caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: json, keepalive: true });
    } catch (e) { /* registro nunca pode quebrar a página */ }
  }

  /* ---------- Rastreamento (só dispara se a ferramenta existir) ---------- */

  function rastrear(evento, dados) {
    dados = dados || {};
    dados.origem = origem;
    try {
      if (Array.isArray(window.dataLayer)) {
        var item = { event: evento };
        Object.keys(dados).forEach(function (k) { item[k] = dados[k]; });
        window.dataLayer.push(item);
      }
      if (typeof window.gtag === "function") window.gtag("event", evento, dados);
      if (typeof window.fbq === "function") window.fbq("trackCustom", evento, dados);
    } catch (e) { /* rastreamento nunca pode quebrar a página */ }
  }

  evento("visita");

  /* ---------- Textos que vêm do CONFIG ---------- */

  $$("[data-preco]").forEach(function (el) { el.textContent = reais(CONFIG.precoVenda); });
  $$("[data-renda]").forEach(function (el) { el.textContent = CONFIG.faixaRenda; });
  $$("[data-custo]").forEach(function (el) { el.textContent = reais(CONFIG.custoPorKit); });
  $$("[data-fone]").forEach(function (el) { el.textContent = "WhatsApp " + foneBonito(CONFIG.whatsapp); });

  $$("[data-cfg]").forEach(function (el) {
    var texto = CONFIG[el.getAttribute("data-cfg")];
    if (texto) {
      el.textContent = texto;
      el.classList.add("preenchido");
    }
  });

  var ano = $("#ano");
  if (ano) ano.textContent = new Date().getFullYear();

  /* ---------- Pacotes de entrada ---------- */

  function criar(tag, classe, texto) {
    var el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto != null) el.textContent = texto;
    return el;
  }

  function linhaDl(dl, termo, valor) {
    var div = criar("div");
    div.appendChild(criar("dt", "", termo));
    div.appendChild(criar("dd", "", valor));
    dl.appendChild(div);
  }

  var areaPacotes = $("#pacotes");
  if (areaPacotes) {
    areaPacotes.textContent = "";
    CONFIG.pacotes.forEach(function (p, i) {
      var cartao = criar("article", "cartao pacote revelar" + (i === 0 ? " pacote--destaque" : ""));
      cartao.appendChild(criar("p", "pacote__rotulo", p.rotulo));

      if (p.pendente) {
        var aviso = criar("p", "pendente");
        aviso.appendChild(criar("strong", "", "A DEFINIR: "));
        aviso.appendChild(document.createTextNode(p.aviso || "dados deste pacote."));
        cartao.appendChild(aviso);
        areaPacotes.appendChild(cartao);
        return;
      }

      cartao.appendChild(criar("h3", "", p.nome));
      cartao.appendChild(criar("p", "pacote__kits", p.kits + " kits do Reset 5 Dias"));
      cartao.appendChild(criar("p", "pacote__preco", reais(p.preco)));
      if (p.parcelas) cartao.appendChild(criar("p", "pacote__parcelas", p.parcelas));

      var dl = criar("dl", "pacote__linhas");
      linhaDl(dl, "Sai por kit", reais(Math.round((p.preco / p.kits) * 100) / 100));
      linhaDl(dl, "Vendendo todos a " + reais(CONFIG.precoVenda), reais(p.kits * CONFIG.precoVenda) + " em vendas");
      cartao.appendChild(dl);

      var botao = criar("a", "btn btn--p " + (i === 0 ? "btn--floresta" : "btn--contorno"), "Quero o " + p.nome);
      botao.href = "#contato";
      botao.setAttribute("data-pacote", p.nome);
      cartao.appendChild(botao);

      areaPacotes.appendChild(cartao);
    });
  }

  /* ---------- Conta de exemplo ---------- */

  var areaCenarios = $("#cenarios");
  if (areaCenarios) {
    CONFIG.cenariosPorDia.forEach(function (porDia) {
      var semana = porDia * CONFIG.diasPorSemana;
      var mes = semana * CONFIG.semanasPorMes;
      var vendas = mes * CONFIG.precoVenda;
      var custo = mes * CONFIG.custoPorKit;

      var c = criar("div", "cenario");
      c.appendChild(criar("h4", "", porDia + (porDia === 1 ? " kit por dia" : " kits por dia")));
      c.appendChild(criar("p", "", semana + " por semana · " + mes + " por mês"));
      var dl = criar("dl");
      linhaDl(dl, "Vendas no mês", reais(vendas));
      linhaDl(dl, "Custo dos kits", reais(custo));
      linhaDl(dl, "Diferença", reais(vendas - custo));
      c.appendChild(dl);
      areaCenarios.appendChild(c);
    });
  }

  /* ---------- Pacote escolhido segue para o formulário ---------- */

  var pacoteEscolhido = "";
  $$("[data-pacote]").forEach(function (b) {
    b.addEventListener("click", function () { pacoteEscolhido = b.getAttribute("data-pacote"); });
  });

  /* ---------- Botões de WhatsApp (data-wa) ---------- */

  $$("a[data-wa]").forEach(function (a) {
    a.href = linkWhats(CONFIG.mensagemPadrao);
    a.target = "_blank";
    a.rel = "noopener";
    a.addEventListener("click", function () {
      rastrear("clique_whatsapp", { botao: a.getAttribute("data-wa") });
      if (typeof window.fbq === "function") { try { window.fbq("track", "Contact"); } catch (e) {} }
      evento("click_whatsapp", a.getAttribute("data-wa"));
    });
  });

  /* ---------- Formulário: monta a mensagem e abre o WhatsApp ---------- */

  var form = $("#form-revenda");
  if (form) {
    var erro = $("#form-erro");

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();

      var nome = form.nome.value.trim();
      var cidade = form.cidade.value.trim();
      var whats = form.whatsapp.value.trim();
      var momento = form.momento.value;

      var faltas = [];
      var marcar = function (campo, invalido) {
        campo.setAttribute("aria-invalid", invalido ? "true" : "false");
        if (invalido) faltas.push(campo);
      };
      marcar(form.nome, nome.length < 2);
      marcar(form.cidade, cidade.length < 2);
      marcar(form.whatsapp, whats.replace(/\D/g, "").length < 10);

      if (faltas.length || !momento) {
        erro.textContent = faltas.length
          ? "Confere os campos marcados: nome, cidade e WhatsApp com DDD."
          : "Marca uma opção em \"Qual é o seu momento?\".";
        erro.hidden = false;
        (faltas[0] || $("input[name='momento']", form)).focus();
        return;
      }
      erro.hidden = true;

      var linhas = [
        CONFIG.mensagemFormulario,
        "",
        "*Nome:* " + nome,
        "*Cidade:* " + cidade,
        "*WhatsApp:* " + whats,
        "*Meu momento:* " + momento
      ];
      if (pacoteEscolhido) linhas.push("*Pacote que me interessou:* " + pacoteEscolhido);
      if (origem !== "direto") linhas.push("", "(cheguei por: " + origem + ")");

      if (form.site && form.site.value) return; // isca anti-robô preenchida

      registrar("/api/leads", { nome: nome, cidade: cidade, whatsapp: whats, momento: momento, pacote: pacoteEscolhido || "" });
      rastrear("envio_formulario", { momento: momento, pacote: pacoteEscolhido || "nenhum" });
      if (typeof window.fbq === "function") { try { window.fbq("track", "Lead"); } catch (e) {} }

      var url = linkWhats(linhas.join("\n"));
      // Com "noopener" o navegador sempre devolve null, e o WhatsApp abria duas vezes.
      // Abre sem ele e corta o vínculo com esta página logo em seguida.
      var janela = window.open(url, "_blank");
      if (janela) {
        try { janela.opener = null; } catch (e) {}
      } else {
        window.location.href = url; // pop-up bloqueado: abre na mesma aba
      }
    });
  }

  /* ---------- FAQ: uma pergunta aberta por vez ---------- */

  var perguntas = $$(".faq details");
  perguntas.forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (!d.open) return;
      perguntas.forEach(function (outra) { if (outra !== d) outra.open = false; });
      rastrear("faq_aberta", { pergunta: d.getAttribute("data-faq") });
    });
  });

  /* ---------- Rolagem até 50% e 90% ---------- */

  var marcos = [50, 90];
  var esperando = false;
  function medirRolagem() {
    esperando = false;
    var total = document.documentElement.scrollHeight;
    var visto = ((window.scrollY + window.innerHeight) / total) * 100;
    marcos = marcos.filter(function (m) {
      if (visto >= m) { rastrear("rolagem_" + m); return false; }
      return true;
    });
    if (!marcos.length) window.removeEventListener("scroll", aoRolar);
  }
  function aoRolar() {
    if (!esperando) { esperando = true; window.requestAnimationFrame(medirRolagem); }
  }
  window.addEventListener("scroll", aoRolar, { passive: true });

  /* ---------- Entrada suave e barra fixa ---------- */

  var temObservador = "IntersectionObserver" in window;
  var revelar = $$(".revelar");

  if (temObservador) {
    var obsRevelar = new IntersectionObserver(function (itens) {
      itens.forEach(function (i) {
        if (i.isIntersecting) { i.target.classList.add("visivel"); obsRevelar.unobserve(i.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    revelar.forEach(function (el) { obsRevelar.observe(el); });
  } else {
    revelar.forEach(function (el) { el.classList.add("visivel"); });
  }

  // A barra aparece depois do hero e some quando a chamada final entra na tela.
  var barra = $("#barra-fixa");
  var hero = $("#inicio");
  var fim = $("#contato");
  if (barra && hero && fim && temObservador) {
    barra.hidden = false;
    var heroNaTela = true;
    var fimNaTela = false;
    var atualizar = function () {
      var mostrar = !heroNaTela && !fimNaTela;
      barra.classList.toggle("visivel", mostrar);
      barra.setAttribute("aria-hidden", mostrar ? "false" : "true");
      $$("a", barra).forEach(function (a) { a.tabIndex = mostrar ? 0 : -1; });
    };
    new IntersectionObserver(function (itens) {
      itens.forEach(function (i) {
        if (i.target === hero) heroNaTela = i.isIntersecting;
        if (i.target === fim) fimNaTela = i.isIntersecting;
      });
      atualizar();
    }).observe(hero);
    var obsFim = new IntersectionObserver(function (itens) {
      fimNaTela = itens[0].isIntersecting;
      atualizar();
    });
    obsFim.observe(fim);
    atualizar();
  }
})();
