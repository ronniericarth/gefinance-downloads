'use strict';
/* Menu lateral de acesso rápido, compartilhado por todas as páginas internas. */
(function () {
  const ICONES = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    despesas: '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
    receitas: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    transferencias: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    fluxo: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    importar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    relatorios: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    cadastros: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    licenca: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    conta: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    orcamento: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    recolher: '<polyline points="15 18 9 12 15 6"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    // ícones dos cards (data-icone="...")
    cartao: '<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/><line x1="5" y1="15" x2="9" y2="15"/>',
    relogio: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    pizza: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
    carteira: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    banco: '<line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
    alerta: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    lista: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    cifrao: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    balanca: '<path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7l-3 7a4 4 0 0 0 6 0z"/><path d="M19 7l-3 7a4 4 0 0 0 6 0z"/><path d="M8 21h8"/>',
    historico: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    entrada: '<circle cx="12" cy="12" r="10"/><polyline points="8 12 12 16 16 12"/><line x1="12" y1="8" x2="12" y2="16"/>',
    saida: '<circle cx="12" cy="12" r="10"/><polyline points="16 12 12 8 8 12"/><line x1="12" y1="16" x2="12" y2="8"/>',
    ok: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    ajuda: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    backup: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    atualizar: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    celular: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="11" y1="18" x2="13" y2="18"/>',
    mudanca: '<path d="M21 8v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8"/><polyline points="1 8 1 4 23 4 23 8"/><line x1="10" y1="12" x2="14" y2="12"/>'
  };

  const GRUPOS = [
    { titulo: 'Visão geral', itens: [
      { nome: 'Dashboard', href: '/', icone: 'dashboard', perm: 'dashboard' } ] },
    { titulo: 'Lançamentos', itens: [
      { nome: 'Despesas', href: '/lancamentos.html?tipo=despesas', icone: 'despesas', perm: 'despesas' },
      { nome: 'Receitas', href: '/lancamentos.html?tipo=receitas', icone: 'receitas', perm: 'receitas' },
      { nome: 'Transferências', href: '/transferencias.html', icone: 'transferencias', perm: 'transferencias' },
      { nome: 'Importar extrato', href: '/importacao.html', icone: 'importar', perm: 'importacao.incluir' } ] },
    { titulo: 'Análises', itens: [
      { nome: 'Fluxo de caixa', href: '/fluxo.html', icone: 'fluxo', perm: 'fluxo' },
      { nome: 'Orçamento', href: '/orcamento.html', icone: 'orcamento', perm: 'orcamento' },
      { nome: 'Relatórios', href: '/relatorios.html', icone: 'relatorios', perm: 'relatorios' } ] },
    { titulo: 'Sistema', itens: [
      { nome: 'Cadastros', href: '/cadastros.html', icone: 'cadastros', perm: 'cadastros|admin' },
      { nome: 'Licença', href: '/ativacao.html', icone: 'licenca' },
      { nome: 'Backup', href: '/backup.html', icone: 'backup', perm: 'admin' },
      { nome: 'Meus dados', href: '/migracao.html', icone: 'mudanca', perm: 'admin' },
      { nome: 'Ajuda', href: '/ajuda.html', icone: 'ajuda' } ] }
  ];

  const svg = nome => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONES[nome];   // texto fixo deste arquivo, sem dados externos
    return s;
  };

  /* App no celular: liga o manifesto e o service worker. Fica fora do HTML de propósito, para o navegador só
     oferecer "instalar" a quem tem direito ao app. */
  function habilitarApp() {
    if (document.querySelector('link[rel="manifest"]')) return;
    const add = (tag, atributos) => {
      const el = document.createElement(tag);
      Object.entries(atributos).forEach(([k, v]) => el.setAttribute(k, v));
      document.head.appendChild(el);
    };
    add('link', { rel: 'manifest', href: '/manifest.webmanifest' });
    add('link', { rel: 'apple-touch-icon', href: '/icones/apple-touch-icon.png' });
    add('meta', { name: 'theme-color', content: '#2459d8' });
    add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
    add('meta', { name: 'apple-mobile-web-app-title', content: 'GeFinance' });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { /* segue sem */ });
    window.dispatchEvent(new Event('gf-app-liberado'));
  }
  // O Android avisa quando dá para instalar; guarda o aviso para o botão da tela "App no celular".
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    window.gfInstalar = e;
    window.dispatchEvent(new Event('gf-instalavel'));
  });

  function lerMin() { try { return localStorage.getItem('gf.menu') === 'min'; } catch { return false; } }
  function gravarMin(v) { try { localStorage.setItem('gf.menu', v ? 'min' : 'max'); } catch { /* sem armazenamento */ } }

  function ativo(href) {
    const alvo = new URL(href, location.origin);
    if (alvo.pathname === '/' ) return location.pathname === '/' || location.pathname === '/index.html';
    if (alvo.pathname !== location.pathname) return false;
    const t = alvo.searchParams.get('tipo');
    return t ? new URLSearchParams(location.search).get('tipo') === t : true;
  }

  function montar() {
    const body = document.body;
    body.classList.add('com-menu');
    if (lerMin()) body.classList.add('menu-min');

    const aside = document.createElement('aside');
    aside.className = 'menu-lateral';
    aside.id = 'menuLateral';
    aside.setAttribute('aria-label', 'Menu principal');

    const marca = document.createElement('a');
    marca.className = 'menu-marca';
    marca.href = '/';
    const logo = document.createElement('img');
    logo.src = '/logo.png'; logo.alt = ''; logo.width = 36; logo.height = 36;
    const nome = document.createElement('span');
    nome.textContent = 'GeFinance';
    const versao = document.createElement('small');
    versao.className = 'menu-versao';
    versao.dataset.versao = 'curta';
    nome.appendChild(versao);
    marca.append(logo, nome);
    if (window.gfVersao) window.gfVersao.preencher(marca);
    aside.appendChild(marca);

    const nav = document.createElement('nav');
    nav.style.display = 'contents';
    GRUPOS.forEach(g => {
      const t = document.createElement('div');
      t.className = 'menu-titulo';
      t.textContent = g.titulo;
      // título some quando nenhum item do grupo é permitido
      if (g.itens.every(i => i.perm)) t.dataset.perm = g.itens.map(i => i.perm).join('|');
      nav.appendChild(t);
      g.itens.forEach(i => {
        const a = document.createElement('a');
        a.className = 'item';
        a.href = i.href;
        a.title = i.nome;
        if (i.perm) a.dataset.perm = i.perm;
        if (ativo(i.href)) { a.classList.add('ativo'); a.setAttribute('aria-current', 'page'); }
        const r = document.createElement('span');
        r.textContent = i.nome;
        a.append(svg(i.icone), r);
        nav.appendChild(a);
      });
    });
    aside.appendChild(nav);

    const espaco = document.createElement('div');
    espaco.className = 'menu-espaco';
    aside.appendChild(espaco);

    // aviso quando a licença está perto de vencer
    const aviso = document.createElement('a');
    aviso.className = 'menu-aviso';
    aviso.href = '/ativacao.html';
    aviso.hidden = true;
    aside.appendChild(aviso);
    fetch('/api/licenca/status').then(r => (r.ok ? r.json() : null)).then(st => {
      // versão online: "Licença" vira "Assinatura" e leva à tela de assinar da própria conta
      const online = !!st && st.edicao === 'Online';
      if (online) {
        aviso.href = '/assinatura.html';
        const item = aside.querySelector('a.item[href="/ativacao.html"]');
        if (item) {
          item.href = '/assinatura.html';
          item.title = 'Assinatura';
          const rotulo = item.querySelector('span');
          if (rotulo) rotulo.textContent = 'Assinatura';
        }
        // backup é da versão instalada no computador; na internet a cópia dos dados é feita pelo servidor
        aside.querySelector('a.item[href="/backup.html"]')?.remove();
      }
      // App no celular: só na versão online e só para conta com assinatura em dia ou cortesia (teste não entra)
      if (online && st.ativa && !st.teste) {
        habilitarApp();
        const ajuda = aside.querySelector('a.item[href="/ajuda.html"]');
        if (ajuda && !aside.querySelector('a.item[href="/instalar.html"]')) {
          const a = document.createElement('a');
          a.className = 'item';
          a.href = '/instalar.html';
          a.title = 'App no celular';
          if (ativo(a.href)) { a.classList.add('ativo'); a.setAttribute('aria-current', 'page'); }
          const r = document.createElement('span');
          r.textContent = 'App no celular';
          a.append(svg('celular'), r);
          ajuda.before(a);
        }
      }
      if (st && st.ativa && st.teste) {
        const verbo = online ? 'assinar' : 'comprar';
        aviso.textContent = st.diasRestantes <= 1
          ? `Teste grátis: último dia. Toque para ${verbo}.`
          : `Teste grátis: faltam ${st.diasRestantes} dias. Toque para ${verbo}.`;
        aviso.classList.add('teste');
        aviso.hidden = false;
      } else if (st && st.ativa && !st.modoInterno && st.diasRestantes != null && st.diasRestantes <= 15) {
        aviso.textContent = st.diasRestantes <= 0
          ? 'A licença vence hoje. Toque para renovar.'
          : `A licença vence em ${st.diasRestantes} dia(s). Toque para renovar.`;
        aviso.hidden = false;
      }
    }).catch(() => { /* sem aviso */ });

    const recolher = document.createElement('button');
    recolher.type = 'button';
    recolher.className = 'menu-recolher';
    recolher.title = 'Recolher/expandir menu';
    recolher.setAttribute('aria-label', 'Recolher ou expandir o menu');
    const rt = document.createElement('span');
    rt.textContent = 'Recolher menu';
    recolher.append(svg('recolher'), rt);
    recolher.addEventListener('click', () => {
      const min = body.classList.toggle('menu-min');
      gravarMin(min);
    });
    if (window.gfPaleta) aside.appendChild(window.gfPaleta.botao('menu-recolher menu-tema menu-cores'));
    if (window.gfTema) aside.appendChild(window.gfTema.botao('menu-recolher menu-tema'));
    aside.appendChild(recolher);

    const fundo = document.createElement('div');
    fundo.className = 'menu-fundo';
    fundo.addEventListener('click', fechar);

    body.prepend(aside, fundo);

    // botão de abrir no cabeçalho (celular/tablet)
    const topo = document.querySelector('.topo');
    if (topo) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn-menu secundario sem-impressao';
      b.setAttribute('aria-label', 'Abrir menu');
      b.setAttribute('aria-controls', 'menuLateral');
      b.appendChild(svg('menu'));
      b.addEventListener('click', () => body.classList.add('menu-aberto'));
      topo.prepend(b);
    }

    aside.addEventListener('click', e => { if (e.target.closest('a.item')) fechar(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });
  }

  function fechar() { document.body.classList.remove('menu-aberto'); }

  // O script é carregado no início do <body>; espera o cabeçalho existir para ligar o botão.
  /* ---------- aviso de despesas vencidas ou vencendo, uma vez logo após o login ---------- */
  const DIAS_AVISO = 3;   // vencidas + as que vencem hoje e nos próximos 3 dias

  async function avisoVencimentos() {
    let pendente = false;
    try { pendente = sessionStorage.getItem('gf.alertaVenc') === '1'; } catch { return; }
    if (!pendente || location.pathname === '/trocar-senha.html') return;

    let r;
    try {
      const resp = await fetch(`/api/vencimentos?dias=${DIAS_AVISO}&tipo=despesas`);
      if (!resp.ok) return;              // tenta de novo na próxima página (ex.: troca de senha pendente)
      r = await resp.json();
    } catch { return; }
    try { sessionStorage.removeItem('gf.alertaVenc'); } catch { /* ignora */ }
    if (!r || !r.resumo || r.resumo.qtdPagar === 0) return;

    const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const el = (tag, classe, texto) => {
      const e = document.createElement(tag);
      if (classe) e.className = classe;
      if (texto !== undefined) e.textContent = texto;     // sempre texto: nada do banco vira HTML
      return e;
    };
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const dias = iso => { const [a, m, d] = iso.split('-').map(Number); return Math.round((new Date(a, m - 1, d) - hoje) / 864e5); };

    const rs = r.resumo;
    const qtdVencidas = rs.qtdVencidoPagar;
    const qtdAVencer = rs.qtdPagar - qtdVencidas;

    const dlg = el('dialog', 'aviso-venc');
    dlg.setAttribute('aria-labelledby', 'tituloAvisoVenc');
    const titulo = el('h3', '', qtdVencidas ? 'Atenção: há despesas vencidas' : 'Despesas vencendo nos próximos dias');
    titulo.id = 'tituloAvisoVenc';

    const resumo = el('div', 'aviso-venc-resumo');
    if (qtdVencidas) {
      const b = el('div', 'bloco vencidas');
      b.append(el('strong', '', BRL.format(rs.vencidoPagar)), el('span', '', `${qtdVencidas} vencida(s)`));
      resumo.appendChild(b);
    }
    if (qtdAVencer) {
      const b = el('div', 'bloco avencer');
      b.append(el('strong', '', BRL.format(rs.aPagar - rs.vencidoPagar)),
               el('span', '', `${qtdAVencer} vence(m) até ${DIAS_AVISO} dia(s)`));
      resumo.appendChild(b);
    }

    const lista = el('ul', 'aviso-venc-lista');
    r.itens.slice(0, 6).forEach(v => {
      const n = dias(v.vencimento);
      const li = el('li');
      const etq = el('span', 'etiqueta ' + (n < 0 ? 'vencida' : n === 0 ? 'hoje' : 'breve'),
                     n < 0 ? `há ${-n} dia(s)` : n === 0 ? 'hoje' : `em ${n} dia(s)`);
      const desc = el('span', 'desc', v.descricao || 'Despesa');
      desc.title = `${v.descricao} · ${v.conta} · vencimento ${v.vencimento.split('-').reverse().join('/')}`;
      li.append(etq, desc, el('span', 'valor', BRL.format(v.valor)));
      lista.appendChild(li);
    });
    const restantes = rs.qtdPagar - Math.min(6, r.itens.length);
    const extra = restantes > 0 ? el('p', 'dica', `e mais ${restantes} despesa(s).`) : null;

    const acoes = el('div', 'acoes');
    const fechar = el('button', 'secundario', 'Fechar');
    fechar.type = 'button';
    const ver = el('button', '', 'Ver despesas');
    ver.type = 'button';
    acoes.append(fechar, ver);

    dlg.append(titulo, resumo, lista);
    if (extra) dlg.appendChild(extra);
    dlg.appendChild(acoes);
    document.body.appendChild(dlg);

    fechar.addEventListener('click', () => dlg.close());
    ver.addEventListener('click', () => { location.href = '/lancamentos.html?tipo=despesas'; });
    dlg.addEventListener('close', () => dlg.remove());
    dlg.showModal();
    ver.focus();
  }

  /* ---------- ícone de cada card: <article class="card ..." data-icone="nome"> ---------- */
  function decorarCards() {
    document.querySelectorAll('.card[data-icone]').forEach(card => {
      if (card.querySelector(':scope .card-icone') || !ICONES[card.dataset.icone]) return;
      const bolha = document.createElement('span');
      bolha.className = 'card-icone';
      bolha.appendChild(svg(card.dataset.icone));
      const topo = card.querySelector(':scope > .card-topo');
      if (topo) {
        // cards com botão no topo (ex.: ocultar saldos): o ícone fica antes do botão
        bolha.classList.add('no-topo');
        const botao = topo.querySelector('button');
        if (botao) topo.insertBefore(bolha, botao); else topo.appendChild(bolha);
      } else {
        card.classList.add('com-icone');
        card.prepend(bolha);
      }
    });
  }

  /* ---------- versão nova disponível (só para administradores) ---------- */
  async function avisoAtualizacao() {
    if (!window.gf || !window.gf.sessao) return;
    const perfil = await window.gf.sessao;
    if (!perfil || !perfil.admin) return;
    let a;
    try {
      const r = await fetch('/api/atualizacao');
      if (!r.ok) return;
      a = await r.json();
    } catch { return; }
    if (!a || !a.disponivel || !a.versaoNova) return;
    const link = /^https:\/\//.test(a.link || '') ? a.link : (/^https:\/\//.test(a.pagina || '') ? a.pagina : null);
    if (!link) return;

    // lembrete fixo no menu lateral
    const lateral = document.getElementById('menuLateral');
    if (lateral && !lateral.querySelector('.menu-atualizacao')) {
      const item = document.createElement('a');
      item.className = 'menu-aviso menu-atualizacao';
      item.href = link;
      item.target = '_blank';
      item.rel = 'noopener';
      item.textContent = `Versão ${a.versaoNova} disponível. Toque para baixar.`;
      const ref = lateral.querySelector('.menu-aviso');
      lateral.insertBefore(item, ref || lateral.querySelector('.menu-recolher'));
    }

    // faixa no topo da página (pode ser dispensada até a próxima versão)
    let dispensada = null;
    try { dispensada = localStorage.getItem('gf.atualizacaoDispensada'); } catch { /* sem armazenamento */ }
    const main = document.querySelector('main');
    if (dispensada === a.versaoNova || !main) return;

    const faixa = document.createElement('div');
    faixa.className = 'aviso-atualizacao sem-impressao';
    faixa.setAttribute('role', 'status');
    const icone = svg('atualizar');
    const texto = document.createElement('span');
    const forte = document.createElement('b');
    forte.textContent = `Nova versão do GeFinance: ${a.versaoNova}`;
    texto.append(forte, ` (você usa a ${a.versaoAtual}).`);
    const baixar = document.createElement('a');
    baixar.className = 'botao-link';
    baixar.href = link;
    baixar.target = '_blank';
    baixar.rel = 'noopener';
    baixar.textContent = 'Baixar';
    faixa.append(icone, texto, baixar);
    if (a.notas) {
      const novidades = document.createElement('button');
      novidades.type = 'button';
      novidades.className = 'secundario mini';
      novidades.textContent = 'Novidades';
      novidades.addEventListener('click', () => {
        const dlg = document.createElement('dialog');
        dlg.className = 'dialogo-novidades';
        const h = document.createElement('h3');
        h.textContent = `Novidades da versão ${a.versaoNova}`;
        const corpo = document.createElement('div');
        corpo.className = 'novidades-texto';
        corpo.textContent = a.notas;                 // texto puro (nunca HTML)
        const fechar = document.createElement('button');
        fechar.type = 'button';
        fechar.textContent = 'Fechar';
        fechar.addEventListener('click', () => dlg.close());
        const acoes = document.createElement('div');
        acoes.className = 'acoes';
        acoes.appendChild(fechar);
        dlg.append(h, corpo, acoes);
        dlg.addEventListener('close', () => dlg.remove());
        document.body.appendChild(dlg);
        dlg.showModal();
      });
      faixa.appendChild(novidades);
    }
    const depois = document.createElement('button');
    depois.type = 'button';
    depois.className = 'secundario mini';
    depois.textContent = 'Depois';
    depois.title = 'Esconder este aviso até a próxima versão';
    depois.addEventListener('click', () => {
      try { localStorage.setItem('gf.atualizacaoDispensada', a.versaoNova); } catch { /* ignora */ }
      faixa.remove();
    });
    faixa.appendChild(depois);
    main.prepend(faixa);
  }

  /* ---------- botão "?" no topo de cada tela: abre a ajuda no tópico da tela ---------- */
  const TOPICO_AJUDA = {
    '/': 'dashboard', '/index.html': 'dashboard', '/lancamentos.html': 'lancamentos', '/transferencias.html': 'transferencias',
    '/importacao.html': 'importar', '/fluxo.html': 'fluxo', '/orcamento.html': 'orcamento', '/relatorios.html': 'relatorios',
    '/cadastros.html': 'cadastros', '/conta.html': 'conta', '/ativacao.html': 'licenca',
    '/backup.html': 'backup'
  };
  function botaoAjuda() {
    const topico = TOPICO_AJUDA[location.pathname];
    const filtros = document.querySelector('.topo .filtros');
    if (!topico || !filtros || filtros.querySelector('.btn-ajuda')) return;
    const a = document.createElement('a');
    a.className = 'btn-ajuda sem-impressao';
    a.href = `/ajuda.html#${topico}`;
    a.title = 'Ajuda desta tela';
    a.setAttribute('aria-label', 'Ajuda desta tela');
    a.appendChild(svg('ajuda'));
    const usuario = filtros.querySelector('.usuario');
    filtros.insertBefore(a, usuario || null);
  }

  /* ---------- sino no topo: despesas e receitas vencidas ou vencendo ---------- */
  const DIAS_SINO = 3;            // mesmo prazo do aviso após o login
  const PAGINAS_SEM_SINO = ['/login.html', '/trocar-senha.html', '/cadastro.html', '/instalar.html'];

  function sinoNotificacoes() {
    const filtros = document.querySelector('.topo .filtros');
    if (!filtros || filtros.querySelector('.btn-sino') || PAGINAS_SEM_SINO.includes(location.pathname)) return;

    const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const el = (tag, classe, texto) => {
      const e = document.createElement(tag);
      if (classe) e.className = classe;
      if (texto !== undefined) e.textContent = texto;     // sempre texto: nada do banco vira HTML
      return e;
    };

    const caixa = el('div', 'sino-caixa sem-impressao');
    caixa.hidden = true;                 // só aparece depois que a consulta responder
    const botao = el('button', 'btn-sino');
    botao.type = 'button';
    botao.setAttribute('aria-haspopup', 'true');
    botao.setAttribute('aria-expanded', 'false');
    botao.appendChild(svg('sino'));
    const contador = el('span', 'sino-contador');
    contador.hidden = true;
    contador.setAttribute('aria-hidden', 'true');   // o número já vai no rótulo do botão
    const painel = el('div', 'sino-painel');
    painel.hidden = true;
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-label', 'Vencimentos');
    caixa.append(botao, contador, painel);
    const ajuda = filtros.querySelector('.btn-ajuda');
    const usuario = filtros.querySelector('.usuario');
    filtros.insertBefore(caixa, ajuda || usuario || null);

    let dados = null;

    function abrir(sim) {
      painel.hidden = !sim;
      botao.setAttribute('aria-expanded', String(sim));
      if (sim) desenhar();
    }
    botao.addEventListener('click', e => { e.stopPropagation(); abrir(painel.hidden); });
    document.addEventListener('click', e => { if (!painel.hidden && !caixa.contains(e.target)) abrir(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !painel.hidden) { abrir(false); botao.focus(); } });

    const hoje = () => { const h = new Date(); h.setHours(0, 0, 0, 0); return h; };
    const dias = iso => { const [a, m, d] = iso.split('-').map(Number); return Math.round((new Date(a, m - 1, d) - hoje()) / 864e5); };

    function bloco(classe, rotulo, qtd, valor, qtdVencidas, href) {
      const b = el('a', 'sino-bloco ' + classe);
      b.href = href;
      b.append(el('span', 'rotulo', rotulo), el('strong', '', BRL.format(valor)),
        el('span', 'qtd', qtdVencidas ? `${qtd} no total, ${qtdVencidas} vencido(s)` : `${qtd} no total`));
      return b;
    }

    function desenhar() {
      painel.replaceChildren();
      painel.appendChild(el('h3', '', 'Vencimentos'));
      const r = dados;
      const total = r ? r.resumo.qtdPagar + r.resumo.qtdReceber : 0;
      if (!total) {
        painel.appendChild(el('p', 'sino-vazio', `Nada vencido nem vencendo nos próximos ${DIAS_SINO} dias.`));
        return;
      }
      const rs = r.resumo;
      const resumo = el('div', 'sino-resumo');
      if (rs.qtdPagar) resumo.appendChild(bloco('pagar', 'A pagar', rs.qtdPagar, rs.aPagar, rs.qtdVencidoPagar, '/lancamentos.html?tipo=despesas'));
      if (rs.qtdReceber) resumo.appendChild(bloco('receber', 'A receber', rs.qtdReceber, rs.aReceber, rs.qtdVencidoReceber, '/lancamentos.html?tipo=receitas'));
      painel.appendChild(resumo);

      const lista = el('ul', 'sino-lista');
      r.itens.forEach(v => {
        const n = dias(v.vencimento);
        const li = el('li');
        const a = el('a');
        a.href = `/lancamentos.html?tipo=${v.tipo}`;
        const etq = el('span', 'etiqueta ' + (n < 0 ? 'vencida' : n === 0 ? 'hoje' : 'breve'),
                       n < 0 ? `há ${-n} dia(s)` : n === 0 ? 'hoje' : `em ${n} dia(s)`);
        const desc = el('span', 'desc');
        desc.append(el('span', 'tipo ' + v.tipo, v.tipo === 'receitas' ? 'Receita' : 'Despesa'),
                    el('span', 'texto', v.descricao || ''));
        desc.title = `${v.descricao} · ${v.conta} · vencimento ${v.vencimento.split('-').reverse().join('/')}`;
        a.append(etq, desc, el('span', 'valor ' + v.tipo, BRL.format(v.valor)));
        li.appendChild(a);
        lista.appendChild(li);
      });
      painel.appendChild(lista);
      const restantes = total - r.itens.length;
      if (restantes > 0) painel.appendChild(el('p', 'dica', `e mais ${restantes} lançamento(s).`));
    }

    async function atualizar() {
      let r;
      try {
        const resp = await fetch(`/api/vencimentos?dias=${DIAS_SINO}`);
        if (!resp.ok) return;
        r = await resp.json();
      } catch { return; }
      if (!r || !r.resumo || r.semPermissao) { caixa.hidden = true; return; }
      dados = r;
      const rs = r.resumo;
      const total = rs.qtdPagar + rs.qtdReceber;
      const vencidas = rs.qtdVencidoPagar + rs.qtdVencidoReceber;
      contador.hidden = !total;
      contador.textContent = total > 99 ? '99+' : String(total);
      contador.classList.toggle('vencidas', vencidas > 0);
      const texto = !total ? 'Sem vencimentos nos próximos dias'
        : vencidas ? `${total} vencimento(s), ${vencidas} vencido(s)` : `${total} vencimento(s) nos próximos ${DIAS_SINO} dias`;
      botao.title = texto;
      botao.setAttribute('aria-label', 'Notificações: ' + texto);
      caixa.hidden = false;
      if (!painel.hidden) desenhar();
    }

    atualizar();
    setInterval(() => { if (!document.hidden) atualizar(); }, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizar(); });
  }

  /* ---------- faixa da demonstração online ---------- */
  function faixaDemonstracao() {
    fetch('/api/demonstracao').then(r => (r.ok ? r.json() : null)).then(d => {
      const main = document.querySelector('main');
      if (!d || !d.ativa || !main || main.querySelector('.faixa-demo')) return;
      const f = document.createElement('div');
      f.className = 'faixa-demo sem-impressao';
      const b = document.createElement('b');
      b.textContent = 'Demonstração: ';
      f.append(b, 'fique à vontade para lançar, importar e mudar o que quiser. Os dados são de exemplo e voltam ao início todos os dias.');
      main.prepend(f);
    }).catch(() => { /* fora da demonstração */ });
  }

  function iniciar() {
    montar();
    botaoAjuda();
    sinoNotificacoes();
    decorarCards();
    avisoVencimentos();
    avisoAtualizacao();
    faixaDemonstracao();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
