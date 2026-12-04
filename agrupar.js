'use strict';
/* Agrupar uma tabela por coluna, arrastando o título da coluna para a faixa acima dela (ou escolhendo na lista,
   para quem usa teclado ou tela de toque). Vários níveis: arrastar Categoria e depois Subcategoria agrupa por
   categoria e, dentro de cada uma, por subcategoria. Cada grupo mostra quantidade e total, e abre ou fecha.

   Uso:
     const grupos = gfAgrupar({
       chave: 'gf.agrupar.despesas',          // onde lembrar o agrupamento neste navegador
       faixa: elemento,                        // onde fica a faixa "arraste uma coluna aqui"
       cabecalho: theadTr,                     // <th data-agrupar="categoria"> são arrastáveis
       colunas: { categoria: { titulo: 'Categoria', valor: it => it.categoria }, ... },
       aoMudar: () => desenharTabela(),       // agrupamento mudou (e abrir/fechar, se não houver aoAlternar)
       aoAlternar: () => desenharTabela(),    // opcional: só abriu ou fechou um grupo
     });
     grupos.ativo()                -> há agrupamento?
     grupos.arvore(itens)          -> [{ chave, coluna, rotulo, nivel, itens, filhos }]
     grupos.aberto(caminho)        -> o grupo está aberto?
     grupos.alternar(caminho)      -> abre/fecha o grupo e redesenha
*/
(function () {
  const ler = chave => { try { return JSON.parse(localStorage.getItem(chave) || '[]'); } catch { return []; } };
  const gravar = (chave, v) => { try { localStorage.setItem(chave, JSON.stringify(v)); } catch { /* sem armazenamento */ } };
  const ordemTexto = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
  const TIPO_ARRASTO = 'application/x-gf-coluna';

  window.gfAgrupar = function (opcoes) {
    const { chave, faixa, cabecalho, colunas, aoMudar } = opcoes;
    const aoAlternar = opcoes.aoAlternar || aoMudar;
    let niveis = ler(chave).filter(c => colunas[c]);
    const fechados = new Set();

    /* ---------- faixa: chips dos níveis, lista para escolher e abrir/fechar todos ---------- */
    faixa.classList.add('faixa-agrupar');
    faixa.setAttribute('aria-label', 'Agrupamento da tabela');

    function desenharFaixa() {
      faixa.replaceChildren();
      if (!niveis.length) {
        const dica = document.createElement('span');
        dica.className = 'faixa-dica';
        dica.textContent = 'Arraste o título de uma coluna para cá para agrupar';
        faixa.appendChild(dica);
      } else {
        const rot = document.createElement('span');
        rot.className = 'faixa-rotulo';
        rot.textContent = 'Agrupado por';
        faixa.appendChild(rot);
        niveis.forEach((c, i) => {
          if (i > 0) {
            const seta = document.createElement('span');
            seta.className = 'faixa-seta';
            seta.setAttribute('aria-hidden', 'true');
            seta.textContent = '›';
            faixa.appendChild(seta);
          }
          const chip = document.createElement('span');
          chip.className = 'chip-grupo';
          chip.textContent = colunas[c].titulo;
          const x = document.createElement('button');
          x.type = 'button';
          x.className = 'chip-tirar';
          x.setAttribute('aria-label', `Desfazer o agrupamento por ${colunas[c].titulo}`);
          x.textContent = '×';
          x.addEventListener('click', () => tirar(c));
          chip.appendChild(x);
          faixa.appendChild(chip);
        });
      }

      // alternativa ao arrastar: teclado e tela de toque
      const sobrando = Object.keys(colunas).filter(c => !niveis.includes(c));
      if (sobrando.length) {
        const sel = document.createElement('select');
        sel.className = 'faixa-escolher';
        sel.setAttribute('aria-label', niveis.length ? 'Agrupar também por' : 'Agrupar por');
        const vazio = document.createElement('option');
        vazio.value = '';
        vazio.textContent = niveis.length ? '+ Agrupar também por…' : 'Agrupar por…';
        sel.appendChild(vazio);
        sobrando.forEach(c => {
          const o = document.createElement('option');
          o.value = c;
          o.textContent = colunas[c].titulo;
          sel.appendChild(o);
        });
        sel.addEventListener('change', () => { if (sel.value) acrescentar(sel.value); });
        faixa.appendChild(sel);
      }

      if (niveis.length) {
        const acoes = document.createElement('span');
        acoes.className = 'faixa-acoes';
        const b = (texto, fn) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'secundario mini';
          btn.textContent = texto;
          btn.addEventListener('click', fn);
          return btn;
        };
        acoes.append(
          b('Abrir todos', () => { fechados.clear(); aoAlternar(); }),
          b('Fechar todos', () => { ultimaArvore.forEach(function fechar(g) { fechados.add(g.caminho); g.filhos.forEach(fechar); }); aoAlternar(); }),
          b('Desagrupar', () => { niveis = []; fechados.clear(); salvar(); })
        );
        faixa.appendChild(acoes);
      }
    }

    function salvar() { gravar(chave, niveis); desenharFaixa(); marcarCabecalho(); aoMudar(); }
    function acrescentar(c) { if (colunas[c] && !niveis.includes(c)) { niveis.push(c); fechados.clear(); salvar(); } }
    function tirar(c) { niveis = niveis.filter(x => x !== c); fechados.clear(); salvar(); }

    /* ---------- arrastar o título da coluna ---------- */
    function marcarCabecalho() {
      cabecalho.querySelectorAll('th[data-agrupar]').forEach(th => {
        th.classList.toggle('agrupada', niveis.includes(th.dataset.agrupar));
      });
    }
    cabecalho.querySelectorAll('th[data-agrupar]').forEach(th => {
      if (!colunas[th.dataset.agrupar]) return;
      th.draggable = true;
      th.classList.add('arrastavel');
      th.title = 'Arraste para a faixa acima da tabela para agrupar por esta coluna';
      th.addEventListener('dragstart', e => {
        e.dataTransfer.setData(TIPO_ARRASTO, th.dataset.agrupar);
        e.dataTransfer.setData('text/plain', colunas[th.dataset.agrupar].titulo);
        e.dataTransfer.effectAllowed = 'copy';
        faixa.classList.add('esperando');
      });
      th.addEventListener('dragend', () => faixa.classList.remove('esperando', 'sobre'));
    });
    faixa.addEventListener('dragover', e => {
      if (!e.dataTransfer.types.includes(TIPO_ARRASTO)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      faixa.classList.add('sobre');
    });
    faixa.addEventListener('dragleave', e => { if (!faixa.contains(e.relatedTarget)) faixa.classList.remove('sobre'); });
    faixa.addEventListener('drop', e => {
      e.preventDefault();
      faixa.classList.remove('esperando', 'sobre');
      acrescentar(e.dataTransfer.getData(TIPO_ARRASTO));
    });

    /* ---------- árvore de grupos ---------- */
    let ultimaArvore = [];
    function arvore(itens, nivel = 0, prefixo = '') {
      if (nivel >= niveis.length) return [];
      const col = colunas[niveis[nivel]];
      const mapa = new Map();
      itens.forEach(it => {
        const v = col.valor(it);
        const rotulo = v === null || v === undefined || v === '' ? (col.vazio || '(sem valor)') : String(v);
        if (!mapa.has(rotulo)) mapa.set(rotulo, { ordem: col.ordem ? col.ordem(it) : rotulo, itens: [] });
        mapa.get(rotulo).itens.push(it);
      });
      const grupos = [...mapa.entries()].map(([rotulo, g]) => {
        const caminho = `${prefixo}${niveis[nivel]}=${rotulo}/`;
        return { caminho, coluna: col.titulo, rotulo, nivel, ordem: g.ordem, itens: g.itens, filhos: arvore(g.itens, nivel + 1, caminho) };
      });
      grupos.sort((a, b) => (typeof a.ordem === 'number' && typeof b.ordem === 'number')
        ? a.ordem - b.ordem : ordemTexto.compare(String(a.ordem), String(b.ordem)));
      if (nivel === 0) ultimaArvore = grupos;
      return grupos;
    }

    desenharFaixa();
    marcarCabecalho();

    return {
      ativo: () => niveis.length > 0,
      niveis: () => niveis.slice(),
      arvore,
      aberto: caminho => !fechados.has(caminho),
      alternar: caminho => { if (fechados.has(caminho)) fechados.delete(caminho); else fechados.add(caminho); aoAlternar(); },
    };
  };
})();
