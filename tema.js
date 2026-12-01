'use strict';
/* Tema da interface: automático (segue o sistema), claro ou escuro. A escolha fica neste navegador. */
(function () {
  const CHAVE = 'gf.tema';
  const ORDEM = ['', 'claro', 'escuro'];
  const ROTULO = { '': 'Tema: automático', claro: 'Tema: claro', escuro: 'Tema: escuro' };
  const ICONE = {
    '': '<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    escuro: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'
  };

  function ler() { try { const v = localStorage.getItem(CHAVE); return ORDEM.includes(v) ? v : ''; } catch { return ''; } }
  function aplicar(v) {
    if (v) document.documentElement.setAttribute('data-tema', v);
    else document.documentElement.removeAttribute('data-tema');
  }
  function gravar(v) { try { if (v) localStorage.setItem(CHAVE, v); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ } }

  let atual = ler();
  aplicar(atual);          // já no <head>, antes de pintar a página (evita piscar)

  const botoes = [];
  function atualizar() {
    botoes.forEach(b => {
      b.titulo.textContent = ROTULO[atual];
      b.el.title = ROTULO[atual] + ' (clique para alternar)';
      b.icone.innerHTML = ICONE[atual];   // texto fixo deste arquivo
    });
  }
  function alternar() {
    atual = ORDEM[(ORDEM.indexOf(atual) + 1) % ORDEM.length];
    gravar(atual); aplicar(atual); atualizar();
    window.dispatchEvent(new CustomEvent('gf:tema', { detail: atual }));
  }
  window.addEventListener('storage', e => { if (e.key === CHAVE) { atual = ler(); aplicar(atual); atualizar(); } });

  // cria um botão; o menu lateral usa 'menu', as telas sem menu usam 'flutuante'
  window.gfTema = {
    botao(classe) {
      const el = document.createElement('button');
      el.type = 'button'; el.className = classe;
      el.setAttribute('aria-label', 'Alternar tema: automático, claro ou escuro');
      const icone = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icone.setAttribute('viewBox', '0 0 24 24'); icone.setAttribute('aria-hidden', 'true');
      const titulo = document.createElement('span');
      el.append(icone, titulo);
      el.addEventListener('click', alternar);
      botoes.push({ el, icone, titulo }); atualizar();
      return el;
    }
  };

  /* ---------- paleta de cores ----------
     Seis paletas do guia de cores do GeFinance: menu lateral escuro, barra do topo clara, fundo, destaque
     (botões, links, seleção) e texto. A escolha fica neste navegador, como o tema. */
  const CHAVE_PALETA = 'gf.paleta';
  const PALETAS = [
    { id: '', nome: 'Azul Serenity', barra: '#344B63', acento: '#6C9BCF', fundo: '#E8EFF5' },
    { id: 'sage', nome: 'Sage Green', barra: '#405B52', acento: '#83A995', fundo: '#E7EFEA' },
    { id: 'lavanda', nome: 'Graphite & Lavender', barra: '#414456', acento: '#A397C9', fundo: '#EEEAF5' },
    { id: 'areia', nome: 'Sand & Navy', barra: '#35465C', acento: '#C5A978', fundo: '#F1EDE5' },
    { id: 'teal', nome: 'Teal Breeze', barra: '#365B61', acento: '#72AAA5', fundo: '#E3F0EF' },
    { id: 'ardosia', nome: 'Soft Slate', barra: '#465467', acento: '#879DB5', fundo: '#E9EDF1' }
  ];
  const lerPaleta = () => { try { const v = localStorage.getItem(CHAVE_PALETA) || ''; return PALETAS.some(p => p.id === v) ? v : ''; } catch { return ''; } };
  const aplicarPaleta = v => {
    if (v) document.documentElement.setAttribute('data-paleta', v);
    else document.documentElement.removeAttribute('data-paleta');
  };
  let paleta = lerPaleta();
  aplicarPaleta(paleta);
  window.addEventListener('storage', e => { if (e.key === CHAVE_PALETA) { paleta = lerPaleta(); aplicarPaleta(paleta); marcarPaleta(); } });

  const paineis = [];
  function marcarPaleta() {
    paineis.forEach(p => p.querySelectorAll('[data-id]').forEach(b => {
      const sim = b.dataset.id === paleta;
      b.classList.toggle('sel', sim);
      b.setAttribute('aria-checked', String(sim));
    }));
  }
  function escolherPaleta(v) {
    paleta = v;
    try { if (v) localStorage.setItem(CHAVE_PALETA, v); else localStorage.removeItem(CHAVE_PALETA); } catch { /* sem armazenamento */ }
    aplicarPaleta(v); marcarPaleta();
    window.dispatchEvent(new CustomEvent('gf:tema', { detail: atual }));   // gráficos redesenham com o acento novo
  }

  window.gfPaleta = {
    lista: PALETAS,
    // botão "Cores" com um painel de escolha que abre acima dele
    botao(classe) {
      const caixa = document.createElement('div');
      caixa.className = 'paleta-caixa';
      const el = document.createElement('button');
      el.type = 'button'; el.className = classe;
      el.setAttribute('aria-haspopup', 'true'); el.setAttribute('aria-expanded', 'false');
      el.title = 'Cores do sistema';
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.9 0-.5-.2-.9-.5-1.3-.3-.3-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/></svg><span>Cores</span>';   // texto fixo deste arquivo
      const painel = document.createElement('div');
      painel.className = 'paleta-painel'; painel.hidden = true;
      painel.setAttribute('role', 'radiogroup'); painel.setAttribute('aria-label', 'Paleta de cores');
      const titulo = document.createElement('p'); titulo.className = 'paleta-titulo'; titulo.textContent = 'Cores do sistema';
      painel.appendChild(titulo);
      PALETAS.forEach(p => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'paleta-opcao'; b.dataset.id = p.id;
        b.setAttribute('role', 'radio');
        const amostra = document.createElement('span'); amostra.className = 'paleta-amostra';
        amostra.style.setProperty('--a-barra', p.barra); amostra.style.setProperty('--a-acento', p.acento); amostra.style.setProperty('--a-fundo', p.fundo);
        const nome = document.createElement('span'); nome.textContent = p.nome;
        b.append(amostra, nome);
        b.addEventListener('click', () => escolherPaleta(p.id));
        painel.appendChild(b);
      });
      const fechar = () => { painel.hidden = true; el.setAttribute('aria-expanded', 'false'); };
      el.addEventListener('click', e => {
        e.stopPropagation();
        painel.hidden = !painel.hidden; el.setAttribute('aria-expanded', String(!painel.hidden));
        if (!painel.hidden) painel.querySelector('.sel, .paleta-opcao')?.focus();
      });
      painel.addEventListener('click', e => e.stopPropagation());
      document.addEventListener('click', fechar);
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !painel.hidden) { fechar(); el.focus(); } });
      caixa.append(painel, el);
      paineis.push(painel); marcarPaleta();
      return caixa;
    }
  };

  // versão do sistema: elementos com data-versao ("curta" = só o número)
  let versao = null;
  function obterVersao() {
    if (!versao) versao = fetch('/api/versao').then(r => (r.ok ? r.json() : null)).catch(() => null);
    return versao;
  }
  async function preencherVersao(raiz) {
    const els = (raiz || document).querySelectorAll('[data-versao]');
    if (!els.length) return;
    const v = await obterVersao();
    if (!v || !v.versao) return;
    const data = v.data ? v.data.split('-').reverse().join('/') : '';
    els.forEach(el => {
      el.textContent = el.dataset.versao === 'curta' ? `v${v.versao}` : `Versão ${v.versao}` + (data ? ` · ${data}` : '');
      el.title = `GeFinance versão ${v.versao}` + (data ? `, compilada em ${data}` : '');
    });
  }
  window.gfVersao = { obter: obterVersao, preencher: preencherVersao };
  document.addEventListener('DOMContentLoaded', () => preencherVersao(document));

  // telas sem menu lateral (login etc.) ganham um botão no canto
  document.addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('script[src="menu.js"]')) {
      document.body.appendChild(window.gfTema.botao('tema-flutuante'));
    }
  });
})();
