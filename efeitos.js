'use strict';
/*
 * Efeitos em todas as páginas (botões e campos de valor em reais):
 *  - onda (ripple) a partir do ponto clicado;
 *  - indicador "processando" enquanto a ação aguarda o servidor
 *    (botão que se desabilita logo após o clique e tem requisição em andamento).
 * O resto (subir ao passar o mouse, afundar ao clicar) está no style.css.
 * Quem pede menos movimento no sistema operacional não vê animações.
 */
(function () {
  const SELETOR = 'button, .botao-link';
  const semMovimento = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- requisições em andamento ---------- */
  let pendentes = 0;
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = function (...args) {
    pendentes++;
    const p = fetchOriginal(...args);
    p.finally(() => {
      pendentes = Math.max(0, pendentes - 1);
      if (pendentes === 0) document.dispatchEvent(new Event('gf:ocioso'));
    }).catch(() => { /* o erro é tratado por quem chamou */ });
    return p;
  };

  /* ---------- onda ---------- */
  function onda(botao, ev) {
    if (semMovimento()) return;
    const r = botao.getBoundingClientRect();
    const tam = Math.max(r.width, r.height) * 2;
    const x = (ev.clientX || r.left + r.width / 2) - r.left - tam / 2;
    const y = (ev.clientY || r.top + r.height / 2) - r.top - tam / 2;
    const s = document.createElement('span');
    s.className = 'onda';
    s.style.width = s.style.height = tam + 'px';
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    botao.appendChild(s);
    s.addEventListener('animationend', () => s.remove());
    setTimeout(() => s.remove(), 1000);   // garantia, caso a animação não termine
  }

  /* ---------- processando ---------- */
  function acompanhar(botao) {
    // dá tempo ao código da página de desabilitar o botão e disparar a requisição
    setTimeout(() => {
      if (!botao.disabled || pendentes === 0 || !botao.isConnected) return;
      botao.classList.add('processando');
      botao.setAttribute('aria-busy', 'true');

      const terminar = () => {
        botao.classList.remove('processando');
        botao.removeAttribute('aria-busy');
        obs.disconnect();
        document.removeEventListener('gf:ocioso', terminar);
        clearTimeout(limite);
      };
      const obs = new MutationObserver(() => { if (!botao.disabled) terminar(); });
      obs.observe(botao, { attributes: true, attributeFilter: ['disabled'] });
      document.addEventListener('gf:ocioso', terminar);
      const limite = setTimeout(terminar, 60000);
    }, 120);
  }

  document.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    const b = ev.target.closest(SELETOR);
    if (b && !b.disabled) onda(b, ev);
  });

  // teclado (Enter/Espaço) também mostra a onda, a partir do centro
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const b = document.activeElement && document.activeElement.closest && document.activeElement.closest('button');
    if (b && !b.disabled) onda(b, {});
  });

  document.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (b) acompanhar(b);
  });

  /* ---------- campos de valor em reais: <input data-moeda> ("sinal" aceita negativo) ----------
     Digitando 12345 o campo mostra 123,45 (preenche da direita, sem precisar digitar vírgula).
     input.value continua devolvendo o número no formato do JavaScript ("123.45", ou "" se vazio)
     e aceita receber número ou texto ("123.45" ou "1.234,56"), então o código das telas não muda. */
  const NATIVO = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const fmt = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // texto digitado/colado -> número (aceita "1.234,56", "1234,5", "1234.56", "R$ 10")
  function lerTexto(t) {
    let s = String(t).replace(/[R$\s]/g, '');
    const neg = s.includes('-');
    s = s.replace(/-/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');   // "1.234.567" = milhares
    const n = Number(s);
    return Number.isFinite(n) ? (neg ? -n : n) : NaN;
  }

  function aplicarMoeda(el) {
    if (el.__gfMoeda || el.tagName !== 'INPUT') return;
    el.__gfMoeda = true;
    const comSinal = el.dataset.moeda === 'sinal';
    const inicial = NATIVO.get.call(el);
    el.type = 'text';
    el.inputMode = comSinal ? 'text' : 'numeric';
    el.autocomplete = 'off';
    el.removeAttribute('step');
    el.removeAttribute('min');
    el.classList.add('campo-moeda');
    if (!el.placeholder) el.placeholder = '0,00';

    Object.defineProperty(el, 'value', {
      configurable: true,
      get() {
        const t = NATIVO.get.call(el);
        if (!t.trim()) return '';
        const n = lerTexto(t);
        return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : '';
      },
      set(v) {
        if (v === '' || v === null || v === undefined) { NATIVO.set.call(el, ''); return; }
        const n = typeof v === 'number' ? v : (String(v).includes(',') ? lerTexto(v) : Number(v));
        NATIVO.set.call(el, Number.isFinite(n) ? fmt(n) : '');
      }
    });
    if (inicial) el.value = inicial;

    const fimDoTexto = () => { const p = NATIVO.get.call(el).length; try { el.setSelectionRange(p, p); } catch { /* ignora */ } };

    // captura: roda antes dos ouvintes da própria tela, que já leem o valor formatado
    el.addEventListener('input', ev => {
      const t = NATIVO.get.call(el);
      const neg = comSinal && ((t.match(/-/g) || []).length % 2 === 1);   // "-" alterna o sinal
      const todos = t.replace(/\D/g, '');
      const digitos = todos.replace(/^0+/, '').slice(0, 14);
      // digitar só zeros vale R$ 0,00 (ex.: saldo inicial zero); apagando, o campo esvazia
      const apagando = (ev.inputType || '').startsWith('delete');
      if (!digitos && (!todos || apagando)) { NATIVO.set.call(el, neg ? '-' : ''); return; }
      if (!digitos) { NATIVO.set.call(el, fmt(0)); fimDoTexto(); return; }
      NATIVO.set.call(el, (neg ? '-' : '') + fmt(Number(digitos) / 100));
      fimDoTexto();
    }, true);

    // colar "1234.5" ou "1.234,56": entende como valor, não como dígitos soltos
    el.addEventListener('paste', ev => {
      const texto = (ev.clipboardData || window.clipboardData)?.getData('text') ?? '';
      const n = lerTexto(texto);
      if (!Number.isFinite(n)) return;
      ev.preventDefault();
      el.value = comSinal ? n : Math.abs(n);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });

    el.addEventListener('focus', () => setTimeout(fimDoTexto, 0));
  }

  function procurarMoeda(raiz) {
    if (raiz.nodeType !== 1) return;
    if (raiz.matches('input[data-moeda]')) aplicarMoeda(raiz);
    raiz.querySelectorAll('input[data-moeda]').forEach(aplicarMoeda);
  }
  window.gfMoeda = { aplicar: aplicarMoeda, ler: lerTexto };
  document.addEventListener('DOMContentLoaded', () => {
    procurarMoeda(document.body);
    new MutationObserver(lista => lista.forEach(m => m.addedNodes.forEach(procurarMoeda)))
      .observe(document.body, { childList: true, subtree: true });
  });

  // envio de formulário pelo Enter num campo: acompanha o botão de envio
  document.addEventListener('submit', ev => {
    const b = ev.submitter || (ev.target.querySelector && ev.target.querySelector('button[type=submit], button:not([type])'));
    if (b) acompanhar(b);
  });
})();
