/*
  ============================================================
  movimento.js — rolagem nativa + parallax leve (sem GSAP)
  ============================================================

  A rolagem é sempre a do navegador: nada de transform no conteúdo,
  então position: sticky e position: fixed funcionam normalmente.

  1. Âncoras (#id) rolam suave descontando a header fixa.
  2. [data-parallax]: deslocamento leve via requestAnimationFrame,
     só no desktop com mouse e sem prefers-reduced-motion. Só os
     elementos visíveis (IntersectionObserver) são atualizados.

  API PÚBLICA (compatível com a versão anterior):
  window.CODMotion = { smoother: null, scrollTo(target), stop(), start() }
*/
(function () {
  'use strict';

  var root = document.documentElement;

  function mq(query) {
    return !!(window.matchMedia && window.matchMedia(query).matches);
  }

  var reduced = mq('(prefers-reduced-motion: reduce)');
  var desktop = mq('(any-pointer: fine)') && mq('(any-hover: hover)') && mq('(min-width: 1001px)');

  function headerHeight() {
    var estilo = getComputedStyle(root);
    var header = parseFloat(estilo.getPropertyValue('--header-height')) || 68;
    var aviso = parseFloat(estilo.getPropertyValue('--aviso-altura')) || 0;
    return header + aviso;
  }

  function scrollToTarget(target) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    var top = el.getBoundingClientRect().top + window.scrollY - headerHeight() - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href*="#"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
    var url;
    try { url = new URL(link.href, window.location.href); } catch (e) { return; }
    if (url.pathname !== window.location.pathname || !url.hash || url.hash === '#') return;
    var target;
    try { target = document.querySelector(decodeURIComponent(url.hash)); } catch (e) { return; }
    if (!target) return;
    event.preventDefault();
    scrollToTarget(target);
    if (history.pushState) history.pushState(null, '', url.hash);
  });

  /* ---------------------------------------------------------
     Parallax leve
  --------------------------------------------------------- */
  var ativos = new Set();
  var ticking = false;

  function pintar() {
    ticking = false;
    var vh = window.innerHeight;
    ativos.forEach(function (item) {
      var box = item.wrap.getBoundingClientRect();
      var progresso = (box.top + box.height / 2 - vh / 2) / (vh + box.height);
      item.media.style.transform =
        'translate3d(0,' + (-progresso * item.shift).toFixed(2) + '%,0) scale(' + item.scale + ')';
    });
  }

  function pedirPintura() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(pintar); }
  }

  var observer = null;
  if (!reduced && desktop && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var item = entry.target.__codParallax;
        if (!item) return;
        if (entry.isIntersecting) ativos.add(item); else ativos.delete(item);
      });
      pedirPintura();
    }, { rootMargin: '10% 0px' });
    window.addEventListener('scroll', pedirPintura, { passive: true });
    window.addEventListener('resize', pedirPintura);
  }

  function initParallax(scope) {
    if (!observer) return;
    scope.querySelectorAll('[data-parallax]').forEach(function (wrap) {
      if (wrap.__codParallax) return;
      var media = wrap.querySelector('[data-parallax-target]') || wrap.querySelector('img, svg, video, .placeholder-svg');
      if (!media) return;
      var amount = Math.min(parseFloat(wrap.getAttribute('data-parallax')) || 0.1, 0.15);
      wrap.__codParallax = { wrap: wrap, media: media, shift: amount * 100, scale: (1 + amount * 1.2).toFixed(3) };
      media.style.willChange = 'transform';
      observer.observe(wrap);
    });
  }

  function killParallax(scope) {
    if (!observer) return;
    scope.querySelectorAll('[data-parallax]').forEach(function (wrap) {
      var item = wrap.__codParallax;
      if (!item) return;
      observer.unobserve(wrap);
      ativos.delete(item);
      item.media.style.transform = '';
      item.media.style.willChange = '';
      wrap.__codParallax = null;
    });
  }

  initParallax(document);

  if (window.location.hash) {
    window.addEventListener('load', function () {
      try { scrollToTarget(decodeURIComponent(window.location.hash)); } catch (e) {}
    });
  }

  document.addEventListener('shopify:section:unload', function (event) { killParallax(event.target); });
  document.addEventListener('shopify:section:load', function (event) { initParallax(event.target); });

  window.CODMotion = {
    smoother: null,
    scrollTo: scrollToTarget,
    stop: function () {},
    start: function () {}
  };
})();
