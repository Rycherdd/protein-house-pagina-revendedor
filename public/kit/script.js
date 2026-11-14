/* =========================================================
   CONFIGURAÇÃO
   Os dados de cada sede (WhatsApp, preço, entrega) vêm do
   cadastro no painel e chegam prontos em window.UNIDADE.
   Aqui fica só o que vale para todas as sedes.
   ========================================================= */
const UNIDADE = window.UNIDADE || {};

const CONFIG = {
  whatsapp: UNIDADE.whatsapp || '',
  message: UNIDADE.mensagem || 'Oi! Vim pelo site e quero garantir o meu Kit Reset 🌿',

  // Vídeo: caminho do arquivo e, se quiser, uma capa
  videoSrc: '/kit/assets/video/reset.mp4',
  videoPoster: '',
  // Enquanto não tiver vídeo: true mostra o espaço "vídeo chegando", false esconde a seção
  showVideoPlaceholder: true
};

(function () {
  'use strict';
  document.body.classList.remove('no-js');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Origem do visitante (ex.: ?utm_source=instagram&utm_content=stories) ---------- */
  const qs = new URLSearchParams(location.search);
  const origem = qs.get('utm_content') || qs.get('utm_source') || '';

  /* ---------- Visitante e sessão: identificadores aleatórios, sem dado pessoal ---------- */
  function novoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }
  function idGuardado(storage, chave) {
    try {
      let id = storage.getItem(chave);
      if (!id) { id = novoId(); storage.setItem(chave, id); }
      return id;
    } catch (e) { return novoId(); /* navegação privada ou armazenamento bloqueado */ }
  }
  const visitanteId = idGuardado(window.localStorage, 'ph_visitante');
  const sessaoId = idGuardado(window.sessionStorage, 'ph_sessao');

  /* ---------- Painel da Protein House: cada evento vai para a sede desta página ---------- */
  function coletar(tipo, params) {
    if (!UNIDADE.slug) return;
    params = params || {};
    const corpo = JSON.stringify({
      unidade: UNIDADE.slug,
      tipo: tipo,
      visitanteId: visitanteId,
      sessaoId: sessaoId,
      botao: params.botao,
      detalhe: params.forma || params.pergunta || params.direcao,
      origem: origem || 'direto',
      utmSource: qs.get('utm_source') || undefined,
      utmMedium: qs.get('utm_medium') || undefined,
      utmCampaign: qs.get('utm_campaign') || undefined,
      utmContent: qs.get('utm_content') || undefined,
      pagina: 'kit'
    });
    try {
      // sendBeacon continua enviando mesmo quando o clique tira a pessoa da página
      const blob = new Blob([corpo], { type: 'application/json' });
      if (navigator.sendBeacon && navigator.sendBeacon('/api/eventos', blob)) return;
      fetch('/api/eventos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo, keepalive: true })
        .catch(function () { /* métrica não pode quebrar a página */ });
    } catch (e) { /* idem */ }
  }

  /* ---------- Rastreamento: painel próprio + GA4 / GTM / Meta Pixel, se instalados ---------- */
  function track(event, params) {
    params = params || {};
    coletar(event, params);
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: event, unidade: UNIDADE.slug }, params));
      if (typeof window.gtag === 'function') window.gtag('event', event, Object.assign({ unidade: UNIDADE.slug }, params));
      if (typeof window.fbq === 'function' && event === 'click_whatsapp') window.fbq('track', 'Contact', params);
    } catch (e) { /* sem rastreamento instalado */ }
  }

  coletar('visita');

  /* ---------- Links do WhatsApp ---------- */
  function waLink(msg) {
    return 'https://wa.me/' + CONFIG.whatsapp + '?text=' + encodeURIComponent(msg);
  }
  document.querySelectorAll('[data-wa]').forEach(function (el) {
    el.href = waLink(el.dataset.msg || CONFIG.message);
    el.target = '_blank';
    el.rel = 'noopener';
    el.addEventListener('click', function () {
      track('click_whatsapp', { botao: el.dataset.wa, origem: origem || 'direto' });
    });
  });
  document.querySelectorAll('[data-track]').forEach(function (el) {
    el.addEventListener('click', function () { track('click_' + el.dataset.track); });
  });

  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  /* ---------- Vídeo ---------- */
  const videoSec = document.getElementById('video');
  const frame = document.getElementById('videoFrame');
  if (CONFIG.videoSrc) {
    const v = document.createElement('video');
    v.src = CONFIG.videoSrc;
    if (CONFIG.videoPoster) v.poster = CONFIG.videoPoster;
    v.controls = true;
    v.playsInline = true;
    v.preload = 'metadata';
    v.setAttribute('aria-label', 'Vídeo de apresentação do Kit Reset');
    frame.innerHTML = '';
    frame.appendChild(v);
    let tracked = false;
    v.addEventListener('play', function () {
      if (!tracked) { track('video_play'); tracked = true; }
    });
  } else if (!CONFIG.showVideoPlaceholder) {
    videoSec.hidden = true;
  }

  /* ---------- Topo com borda ao rolar ---------- */
  const topbar = document.getElementById('topbar');
  const onScroll = function () { topbar.classList.toggle('is-scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Animações de entrada ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Linha do tempo dos 5 dias ---------- */
  const days = document.getElementById('days');
  if ('IntersectionObserver' in window) {
    const dio = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { days.classList.add('is-on'); dio.disconnect(); }
    }, { threshold: 0.4 });
    dio.observe(days);
  } else { days.classList.add('is-on'); }

  /* ---------- Carrossel de feedbacks ---------- */
  const fbTrack = document.getElementById('fbTrack');
  const fbPrev = document.getElementById('fbPrev');
  const fbNext = document.getElementById('fbNext');
  if (fbTrack && fbPrev && fbNext) {
    const fbStep = function () {
      const slide = fbTrack.querySelector('.fb-slide');
      return slide ? slide.getBoundingClientRect().width + 16 : fbTrack.clientWidth;
    };
    const fbUpdate = function () {
      fbPrev.disabled = fbTrack.scrollLeft <= 4;
      fbNext.disabled = fbTrack.scrollLeft >= fbTrack.scrollWidth - fbTrack.clientWidth - 4;
    };
    const fbGo = function (dir) {
      fbTrack.scrollBy({ left: dir * fbStep(), behavior: reduceMotion ? 'auto' : 'smooth' });
      track('feedback_carrossel', { direcao: dir > 0 ? 'proximo' : 'anterior' });
    };
    fbPrev.addEventListener('click', function () { fbGo(-1); });
    fbNext.addEventListener('click', function () { fbGo(1); });
    fbTrack.addEventListener('scroll', fbUpdate, { passive: true });
    window.addEventListener('resize', fbUpdate);
    fbUpdate();
  }

  /* ---------- Abas "como tomar" (acessíveis por teclado) ---------- */
  const tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    track('select_forma_de_tomar', { forma: tab.id.replace('tab-', '') });
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      let n = null;
      if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
      if (e.key === 'Home') n = tabs[0];
      if (e.key === 'End') n = tabs[tabs.length - 1];
      if (n) { e.preventDefault(); selectTab(n, true); }
    });
  });

  /* ---------- FAQ: abre um por vez ---------- */
  const faqs = document.querySelectorAll('.faq details');
  faqs.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) {
        faqs.forEach(function (o) { if (o !== d) o.open = false; });
        track('open_faq', { pergunta: d.querySelector('summary').textContent });
      }
    });
  });

  /* ---------- Barra fixa: aparece depois do hero, some no CTA final ---------- */
  const bar = document.getElementById('stickybar');
  const barBtn = bar.querySelector('a');
  const hero = document.querySelector('.hero');
  const finalSec = document.querySelector('.final');
  let heroVisible = true, finalVisible = false;
  function updateBar() {
    const show = !heroVisible && !finalVisible;
    bar.classList.toggle('is-visible', show);
    bar.setAttribute('aria-hidden', String(!show));
    barBtn.tabIndex = show ? 0 : -1;
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { heroVisible = en[0].isIntersecting; updateBar(); }, { threshold: 0.05 }).observe(hero);
    new IntersectionObserver(function (en) { finalVisible = en[0].isIntersecting; updateBar(); }, { threshold: 0.2 }).observe(finalSec);
  }

  /* ---------- Rolagem até o fim (engajamento) ---------- */
  let marks = { 50: false, 90: false };
  window.addEventListener('scroll', function () {
    const pct = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight * 100;
    [50, 90].forEach(function (m) { if (!marks[m] && pct >= m) { marks[m] = true; track('scroll_' + m); } });
  }, { passive: true });
})();
