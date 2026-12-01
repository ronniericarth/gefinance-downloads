'use strict';

const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const valorTxt = v => (v < 0 ? '−' : '+') + NUM.format(Math.abs(v));
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* topo: uma linha fina aparece quando a página sai do início */
(function () {
  const topo = document.querySelector('.topo');
  if (!topo) return;
  const ver = () => topo.classList.toggle('rolou', scrollY > 8);
  addEventListener('scroll', ver, { passive: true });
  ver();
})();

/* ------------------------------------------------------------------------------------------------
   Abertura. Um único momento coreografado:
   o título sobe (principal), o texto e os botões vêm logo atrás (apoio), o extrato chega, as categorias
   são "grifadas" uma a uma e, por fim, a coluna Categoria é levada até a faixa e o extrato se agrupa.
   ------------------------------------------------------------------------------------------------ */
const EXEMPLOS = {
  casa: {
    arquivo: 'extrato-novembro.ofx',
    linhas: [
      ['03/11', 'COMPRA CARTAO SUPERM SAO JOAO', 'Mercado', 'Cartão', -478.15],
      ['05/11', 'CRED SALARIO 0001 FOLHA PGTO', 'Salário', 'Corrente', 6200],
      ['05/11', 'PAG BOLETO COND RES DAS FLORES', 'Moradia', 'Corrente', -780],
      ['07/11', 'COMPRA DEB DROGARIA CENTRAL', 'Saúde', 'Cartão', -96.4],
      ['08/11', 'COMPRA CARTAO SUPERM BOM PRECO', 'Mercado', 'Cartão', -212.3],
      ['09/11', 'PAG BOLETO ENERGIA ELETRICA', 'Moradia', 'Corrente', -214.6],
    ],
  },
  empresa: {
    arquivo: 'extrato-pj-novembro.ofx',
    linhas: [
      ['03/11', 'COMPRA CARTAO PAPELARIA CENTRAL', 'Escritório', 'Cartão PJ', -478.15],
      ['05/11', 'TED RECEBIDA 0341 CLIENTE LTDA', 'Serviços', 'Conta PJ', 9800],
      ['05/11', 'PAG BOLETO IMOBILIARIA CENTRO', 'Aluguel', 'Conta PJ', -2200],
      ['07/11', 'PIX RECEBIDO M SOUZA', 'Vendas', 'Conta PJ', 851.67],
      ['09/11', 'COMPRA CARTAO PAPELARIA CENTRAL', 'Escritório', 'Cartão PJ', -126.4],
      ['10/11', 'TED RECEBIDA 0237 ATACADO SUL', 'Vendas', 'Conta PJ', 3120],
    ],
  },
};
const COLUNAS = { categoria: { titulo: 'Categoria', i: 2 }, conta: { titulo: 'Conta', i: 3 } };

(function () {
  const demo = $('demo');
  if (!demo) return;
  const corpo = $('extCorpo'), faixa = $('faixa'), dica = $('faixaDica');
  const botoesCol = [...demo.querySelectorAll('.col')];
  const botoesEx = [...demo.querySelectorAll('.troca button')];
  let exemplo = 'casa';
  let grupo = null;           // 'categoria' | 'conta' | null
  let mexeu = false;          // a pessoa já interagiu: a demonstração automática não roda mais
  const vt = !calmo && typeof document.startViewTransition === 'function';

  function linha(l, idx, dentro) {
    const [dia, bruto, cat, conta, valor] = l;
    const el = document.createElement('div');
    el.className = 'ext-linha' + (dentro ? ' dentro' : '');
    el.setAttribute('role', 'row');
    el.style.viewTransitionName = `l${idx}`;
    el.style.setProperty('--g', `${[0, 80, 150, 205, 250, 285][idx] ?? 285}ms`);
    const c = (cls, txt) => { const s = document.createElement('span'); s.className = cls; s.setAttribute('role', 'cell'); s.textContent = txt; return s; };
    el.append(c('ext-dia', dia), c('ext-bruto', bruto), c('ext-cat', cat), c('ext-conta', conta),
              c('ext-valor ' + (valor > 0 ? 'entra' : 'sai'), valorTxt(valor)));
    el.children[1].title = bruto;
    return el;
  }

  function desenhar() {
    const ex = EXEMPLOS[exemplo];
    $('demoArquivo').textContent = ex.arquivo;
    const saldo = ex.linhas.reduce((s, l) => s + l[4], 0);
    $('extSaldo').textContent = valorTxt(saldo);
    corpo.replaceChildren();

    if (!grupo) {
      ex.linhas.forEach((l, i) => corpo.appendChild(linha(l, i, false)));
    } else {
      const ci = COLUNAS[grupo].i;
      const mapa = new Map();
      ex.linhas.forEach((l, i) => { const k = l[ci]; if (!mapa.has(k)) mapa.set(k, []); mapa.get(k).push([l, i]); });
      const grupos = [...mapa].map(([k, itens]) => ({ k, itens, total: itens.reduce((s, [l]) => s + l[4], 0) }))
        .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
      const maior = Math.max(...grupos.map(g => Math.abs(g.total)));
      grupos.forEach(g => {
        const cab = document.createElement('div');
        cab.className = 'ext-grupo';
        cab.setAttribute('role', 'row');
        cab.style.viewTransitionName = 'g' + g.k.normalize('NFD').replace(/[^a-z0-9]/gi, '');
        const nome = document.createElement('strong'); nome.textContent = g.k;
        const qtd = document.createElement('span'); qtd.className = 'g-qtd'; qtd.textContent = plural(g.itens.length, 'lançamento', 'lançamentos');
        const barra = document.createElement('span'); barra.className = 'g-barra';
        const enche = document.createElement('span'); enche.style.width = `${Math.abs(g.total) / maior * 100}%`;
        if (g.total > 0) enche.style.background = 'var(--entra)';
        barra.appendChild(enche);
        const tot = document.createElement('span'); tot.className = 'g-total ' + (g.total > 0 ? 'entra' : 'sai'); tot.textContent = valorTxt(g.total);
        cab.append(nome, qtd, barra, tot);
        corpo.appendChild(cab);
        g.itens.forEach(([l, i]) => corpo.appendChild(linha(l, i, true)));
      });
    }

    // faixa e cabeçalho
    faixa.classList.toggle('cheia', !!grupo);
    faixa.replaceChildren();
    if (grupo) {
      const r = document.createElement('span'); r.className = 'faixa-rotulo'; r.textContent = 'Agrupado por';
      const f = document.createElement('span'); f.className = 'ficha-grupo'; f.style.viewTransitionName = 'ficha';
      f.append(COLUNAS[grupo].titulo);
      const x = document.createElement('button'); x.type = 'button'; x.textContent = '×';
      x.setAttribute('aria-label', `Desfazer o agrupamento por ${COLUNAS[grupo].titulo}`);
      x.addEventListener('click', () => { mexeu = true; agrupar(null); });
      f.appendChild(x);
      faixa.append(r, f);
    } else {
      faixa.appendChild(dica);
    }
    botoesCol.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.col === grupo)));
  }

  function agrupar(col) {
    if (col === grupo) col = null;
    const aplicar = () => { grupo = col; desenhar(); };
    if (vt) document.startViewTransition(aplicar); else aplicar();
  }

  botoesEx.forEach(b => b.addEventListener('click', () => {
    mexeu = true;
    if (b.dataset.exemplo === exemplo) return;
    botoesEx.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const aplicar = () => { exemplo = b.dataset.exemplo; desenhar(); if (!calmo) grifar(); };
    if (vt) document.startViewTransition(aplicar); else aplicar();
  }));

  /* arrastar um título até a faixa (mouse e toque); tocar ou clicar também agrupa */
  let arrasto = null;
  const sobreFaixa = (x, y) => { const r = faixa.getBoundingClientRect(); return x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 16 && y <= r.bottom + 16; };
  botoesCol.forEach(b => {
    b.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      arrasto = { b, x0: e.clientX, y0: e.clientY, ativo: false, ficha: null };
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', e => {
      if (!arrasto || arrasto.b !== b) return;
      const dx = e.clientX - arrasto.x0, dy = e.clientY - arrasto.y0;
      if (!arrasto.ativo && Math.hypot(dx, dy) > 5) {
        arrasto.ativo = true;
        mexeu = true;
        const f = document.createElement('span');
        f.className = 'ficha-arrasto';
        f.textContent = COLUNAS[b.dataset.col].titulo;
        document.body.appendChild(f);
        arrasto.ficha = f;
        b.classList.add('arrastando');
      }
      if (arrasto.ativo) {
        arrasto.ficha.style.transform = `translate(${e.clientX - 20}px, ${e.clientY - 17}px)`;
        faixa.classList.toggle('alvo', sobreFaixa(e.clientX, e.clientY));
      }
    });
    const soltar = e => {
      if (!arrasto || arrasto.b !== b) return;
      const { ativo, ficha } = arrasto;
      arrasto = null;
      b.classList.remove('arrastando');
      faixa.classList.remove('alvo');
      if (!ativo) return;                       // foi um clique: o evento click cuida
      b.dataset.ignorarClique = '1';
      const dentro = e.type === 'pointerup' && sobreFaixa(e.clientX, e.clientY);
      if (dentro) { ficha.remove(); if (grupo !== b.dataset.col) agrupar(b.dataset.col); return; }
      // soltou fora: a ficha volta para o título (rápido, sem cerimônia)
      const r = b.getBoundingClientRect();
      const a = ficha.animate([{ transform: ficha.style.transform, opacity: 1 }, { transform: `translate(${r.left}px, ${r.top}px)`, opacity: 0 }],
                              { duration: calmo ? 0 : 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      a.onfinish = () => ficha.remove();
    };
    b.addEventListener('pointerup', soltar);
    b.addEventListener('pointercancel', soltar);
    b.addEventListener('click', () => {
      if (b.dataset.ignorarClique) { delete b.dataset.ignorarClique; return; }
      mexeu = true;
      agrupar(b.dataset.col);
    });
  });

  // as categorias aparecem "grifadas" uma a uma; depois ficam paradas (reagrupar não repete o efeito)
  let tGrifo = 0;
  function grifar() {
    clearTimeout(tGrifo);
    demo.classList.remove('grifando');
    void demo.offsetWidth;
    demo.classList.add('grifado', 'grifando');
    tGrifo = setTimeout(() => demo.classList.remove('grifando'), 900);
  }

  desenhar();

  // entrada coreografada (uma vez por visita)
  const passos = [['.h1-linha:nth-child(1)', 0], ['.h1-linha:nth-child(2)', 70], ['.h1-linha:nth-child(3)', 130],
                  ['.lead', 220], ['.acoes', 290], ['.garantias', 340], ['#demo', 260]];
  passos.forEach(([sel, d]) => {
    const el = document.querySelector(sel);
    if (!el) return;
    if (el.classList.contains('h1-linha')) el.style.display = 'inline-block';
    el.style.setProperty('--d', `${d}ms`);
    el.classList.add('entrar');
  });
  if (calmo) { demo.classList.add('grifado'); return; }

  setTimeout(grifar, 900);
  setTimeout(() => {
    if (mexeu || grupo) return;
    // mostra o gesto: a ficha "Categoria" sai do título e pousa na faixa; então o extrato se agrupa
    const b = botoesCol[0];
    const de = b.getBoundingClientRect(), para = faixa.getBoundingClientRect();
    if (de.bottom < 0 || de.top > innerHeight) { return; }   // fora da tela: não faz sozinho
    const f = document.createElement('span');
    f.className = 'ficha-arrasto';
    f.textContent = 'Categoria';
    document.body.appendChild(f);
    b.classList.add('arrastando');
    const anim = f.animate([
      { transform: `translate(${de.left}px, ${de.top}px) scale(.96)`, opacity: 0 },
      { transform: `translate(${de.left + 4}px, ${de.top - 6}px) scale(1)`, opacity: 1, offset: .18 },
      { transform: `translate(${para.left + 14}px, ${para.top + (para.height - 34) / 2}px)`, opacity: 1 },
    ], { duration: 900, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' });
    anim.onfinish = () => {
      b.classList.remove('arrastando');
      f.remove();
      if (!mexeu) agrupar('categoria');
    };
  }, 2100);
})();

/* ------------------------------------------------------------- dashboard: claro / escuro, e a revelação */
(function () {
  const botoes = [...document.querySelectorAll('.tema-troca button')];
  const imgs = [...document.querySelectorAll('.tema-img')];
  botoes.forEach(b => b.addEventListener('click', () => {
    botoes.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    imgs.forEach(i => i.classList.toggle('ativa', i.dataset.tema === b.dataset.tema));
  }));

  const janela = $('janelaDash');
  if (!janela) return;
  if (calmo || !('IntersectionObserver' in window)) { janela.classList.add('visto'); return; }
  const io = new IntersectionObserver(es => {
    if (es[0].isIntersecting) { janela.classList.add('visto'); io.disconnect(); }
  }, { rootMargin: '0px 0px -18% 0px' });
  io.observe(janela);
})();

/* ------------------------------------------------------------------------------------- telas (abas) */
(function () {
  const abas = [...document.querySelectorAll('.abas [role="tab"]')];
  const img = $('imgTela'), legenda = $('legendaTela'), painel = $('painel-tela');
  if (!abas.length || !img) return;
  let atual = abas[0];
  function escolher(aba, foco) {
    abas.forEach(a => { const s = a === aba; a.setAttribute('aria-selected', String(s)); a.tabIndex = s ? 0 : -1; });
    painel.setAttribute('aria-labelledby', aba.id);
    legenda.textContent = aba.dataset.legenda;
    if (foco) aba.focus();
    if (aba === atual) return;
    atual = aba;
    const src = `img/tela-${aba.dataset.tela}.webp`;
    const trocar = () => { img.src = src; img.alt = 'Tela do GeFinance: ' + aba.textContent; };
    if (calmo) { trocar(); return; }
    img.classList.add('trocando');
    const pre = new Image();
    pre.src = src;
    const pronto = pre.decode ? pre.decode().catch(() => {}) : Promise.resolve();
    Promise.all([pronto, new Promise(r => setTimeout(r, 160))]).then(() => {
      if (atual !== aba) return;
      trocar();
      requestAnimationFrame(() => img.classList.remove('trocando'));
    });
  }
  abas.forEach((a, i) => {
    a.addEventListener('click', () => escolher(a));
    a.addEventListener('keydown', ev => {
      const n = abas.length;
      const alvo = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[ev.key];
      if (alvo === undefined) return;
      ev.preventDefault();
      escolher(abas[alvo], true);
    });
  });
  addEventListener('load', () => abas.slice(1).forEach(a => { const p = new Image(); p.src = `img/tela-${a.dataset.tela}.webp`; }));
})();

/* ------------------------------- barra fixa no celular: depois da abertura, some na chamada final */
(function () {
  const barra = $('barraFixa');
  const abertura = document.querySelector('.abertura');
  const fim = $('chamadaFinal');
  if (!barra || !abertura || !('IntersectionObserver' in window)) return;
  const estreita = matchMedia('(max-width: 760px)');
  let passou = false, noFim = false;
  const atualizar = () => {
    barra.hidden = !estreita.matches;
    barra.classList.toggle('visivel', estreita.matches && passou && !noFim);
  };
  new IntersectionObserver(es => { passou = !es[0].isIntersecting; atualizar(); }).observe(abertura);
  if (fim) new IntersectionObserver(es => { noFim = es[0].isIntersecting || es[0].boundingClientRect.top < 0; atualizar(); }).observe(fim);
  estreita.addEventListener('change', atualizar);
  atualizar();
})();

/* ------------------------------------------------------------------------------------------------
   Medição dos anúncios (Pixel da Meta). Só carrega depois que a pessoa aceita os cookies (LGPD); quem recusa
   não envia nada à Meta. A escolha fica guardada neste navegador e pode ser mudada no rodapé.
   ------------------------------------------------------------------------------------------------ */
(function () {
  const PIXEL = '1661246978996281';
  const CHAVE = 'gf.cookies';
  const aviso = $('avisoCookies');
  const ler = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
  const gravar = v => { try { localStorage.setItem(CHAVE, v); } catch { /* sem armazenamento: vale só nesta visita */ } };

  // O identificador do clique no anúncio (fbclid) segue para o cadastro, para o sistema poder dizer à Meta
  // que aquele clique virou uma conta. Não identifica a pessoa; só liga o cadastro ao anúncio.
  const fbclid = new URLSearchParams(location.search).get('fbclid');
  if (fbclid && /^[\w-]{10,500}$/.test(fbclid)) {
    try { sessionStorage.setItem('gf.fbclid', fbclid); } catch { /* segue sem guardar */ }
  }
  let clique = null;
  try { clique = sessionStorage.getItem('gf.fbclid'); } catch { /* sem armazenamento */ }
  if (clique) {
    document.querySelectorAll('a[href^="https://app.gefinance.app.br/cadastro"]').forEach(a => {
      const u = new URL(a.href);
      u.searchParams.set('fbclid', clique);
      a.href = u.toString();
    });
  }

  let carregado = false;
  function carregarPixel() {
    if (carregado) return;
    carregado = true;
    /* código-base da Meta, sem alterações de comportamento */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', PIXEL);
    window.fbq('track', 'PageView');
  }

  // Clique em criar conta / testar grátis: é o "Lead" que a campanha otimiza enquanto o cadastro em si
  // não é medido pelo sistema.
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="app.gefinance.app.br/cadastro"]');
    if (a && carregado && window.fbq) window.fbq('track', 'Lead', { content_name: 'cadastro' });
  });

  function mostrar(sim) {
    if (!aviso) return;
    aviso.hidden = !sim;
    document.body.classList.toggle('com-aviso-cookies', sim);
  }
  aviso?.addEventListener('click', e => {
    const b = e.target.closest('[data-cookies]');
    if (!b) return;
    gravar(b.dataset.cookies);
    mostrar(false);
    if (b.dataset.cookies === 'sim') carregarPixel();
    else if (carregado) location.reload();   // recusou depois de aceitar: recarrega sem o Pixel
  });
  $('lnkCookies')?.addEventListener('click', e => { e.preventDefault(); mostrar(true); });

  const escolha = ler();
  if (escolha === 'sim') carregarPixel();
  else if (escolha !== 'nao') setTimeout(() => mostrar(true), 1200);   // depois da abertura, sem disputar atenção
})();
