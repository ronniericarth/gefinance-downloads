'use strict';

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const PCT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const $ = id => document.getElementById(id);

async function api(url, opcoes = {}) {
  const r = await fetch(url, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', ...(opcoes.headers ?? {}) }
  });
  if (r.status === 401) {
    location.replace('/login.html');
    throw new Error('Sessão expirada. Faça login novamente.');
  }
  if (!r.ok) {
    const texto = await r.text();
    let mensagem = texto || r.statusText;
    try {
      const j = JSON.parse(texto);
      if (typeof j === 'string') mensagem = j;
      else if (j?.erro) mensagem = j.erro;
      else if (j?.title) mensagem = j.title;
    } catch { /* não era JSON */ }
    throw new Error(mensagem);
  }
  return r.status === 204 ? null : r.json();
}

function mensagem(id, texto) {
  const el = $(id);
  el.textContent = texto;
  el.hidden = !texto;
}

let catalogo = [];
let atual = null;       // relatório selecionado (definição)
let resultado = null;   // último resultado gerado
let grafico = null;

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dataBR = s => (s ? s.split('-').reverse().join('/') : '');

function preencher(select, itens, vazio) {
  select.replaceChildren();
  if (vazio !== undefined) select.add(new Option(vazio, '0'));
  itens.forEach(([v, t]) => select.add(new Option(t, v)));
}

/* --------------------------------------------------------------- formatação */
function formatar(valor, tipo) {
  if (valor === null || valor === undefined || valor === '') return tipo === 'percentual' ? '–' : '';
  switch (tipo) {
    case 'moeda': return BRL.format(valor);
    case 'percentual': return PCT.format(valor) + '%';
    case 'data': return dataBR(valor);
    case 'numero': return String(valor);
    default: return String(valor);
  }
}

const alinhaDireita = t => t === 'moeda' || t === 'percentual' || t === 'numero';

function td(texto, tipo, classe) {
  const c = document.createElement('td');
  c.textContent = texto;
  const cls = [];
  if (alinhaDireita(tipo)) cls.push('dir');
  if (classe) cls.push(classe);
  if (cls.length) c.className = cls.join(' ');
  return c;
}

/* ------------------------------------------------------------------- tabela */
function desenharTabela(r) {
  const thead = $('thead'), tbody = $('tbody'), tfoot = $('tfoot');
  thead.replaceChildren(); tbody.replaceChildren(); tfoot.replaceChildren();

  const cabecalho = document.createElement('tr');
  r.colunas.forEach(c => {
    const th = document.createElement('th');
    th.textContent = c.rotulo;
    if (alinhaDireita(c.tipo)) th.className = 'dir';
    cabecalho.appendChild(th);
  });
  thead.appendChild(cabecalho);

  const grupos = r.agrupar;                  // campos de agrupamento
  const somar = r.somar;
  const rotuloPorCampo = Object.fromEntries(r.colunas.map(c => [c.campo, c.rotulo]));
  const visiveis = r.colunas.filter(c => !grupos.includes(c.campo));   // campos de grupo viram cabeçalho de seção
  // tabela plana: mantemos todas as colunas quando não há grupos
  const colunas = grupos.length ? visiveis : r.colunas;

  if (grupos.length) {
    // refaz cabeçalho sem as colunas de grupo
    cabecalho.replaceChildren();
    colunas.forEach(c => {
      const th = document.createElement('th');
      th.textContent = c.rotulo;
      if (alinhaDireita(c.tipo)) th.className = 'dir';
      cabecalho.appendChild(th);
    });
  }

  const soma = () => Object.fromEntries(somar.map(s => [s, 0]));
  let aberto = null;           // { chave: [valores dos grupos], totais: [por nível] }

  function linhaSubtotal(nivel, rotulo, totais) {
    const tr = document.createElement('tr');
    tr.className = 'subtotal';
    tr.style.fontWeight = '600';
    colunas.forEach((c, i) => {
      if (i === 0) tr.appendChild(td('Subtotal ' + rotulo, 'texto'));
      else if (somar.includes(c.campo)) tr.appendChild(td(formatar(totais[c.campo], c.tipo), c.tipo, Number(totais[c.campo]) < 0 ? 'neg' : ''));
      else tr.appendChild(td('', c.tipo));
    });
    return tr;
  }

  function linhaCabecalhoGrupo(nivel, texto) {
    const tr = document.createElement('tr');
    tr.className = 'grupo';
    const c = document.createElement('td');
    c.colSpan = colunas.length;
    c.textContent = (rotuloPorCampo[grupos[nivel]] ?? '') + ': ' + texto;
    c.style.fontWeight = '600';
    c.style.paddingLeft = (nivel * 16 + 8) + 'px';
    c.style.background = 'var(--fundo)';
    tr.appendChild(c);
    return tr;
  }

  function fecharGrupos(ateNivel) {
    // fecha do nível mais profundo até ateNivel (inclusive)
    for (let n = grupos.length - 1; n >= ateNivel; n--) {
      tbody.appendChild(linhaSubtotal(n, aberto.chave[n], aberto.totais[n]));
    }
  }

  r.linhas.forEach(l => {
    if (grupos.length) {
      const chave = grupos.map(g => l[g] ?? '');
      let mudou = -1;
      if (!aberto) mudou = 0;
      else {
        for (let n = 0; n < grupos.length; n++) {
          if (chave[n] !== aberto.chave[n]) { mudou = n; break; }
        }
      }
      if (mudou >= 0) {
        if (aberto) fecharGrupos(mudou);
        const totais = aberto ? aberto.totais.slice() : grupos.map(soma);
        for (let n = mudou; n < grupos.length; n++) {
          totais[n] = soma();
          tbody.appendChild(linhaCabecalhoGrupo(n, chave[n]));
        }
        aberto = { chave, totais };
      }
      somar.forEach(s => aberto.totais.forEach(t => { t[s] += Number(l[s]) || 0; }));
    }

    const tr = document.createElement('tr');
    colunas.forEach(c => {
      const classe = (c.tipo === 'moeda' || c.tipo === 'percentual') && Number(l[c.campo]) < 0 ? 'neg' : '';
      tr.appendChild(td(formatar(l[c.campo], c.tipo), c.tipo, classe));
    });
    // linhas "Diferença" do quadro mensal em destaque
    if (l.origem === 'Diferença') tr.style.fontWeight = '600';
    tbody.appendChild(tr);
  });

  if (aberto) fecharGrupos(0);

  // total geral
  const chavesTotais = Object.keys(r.totais);
  if (chavesTotais.length) {
    const tr = document.createElement('tr');
    tr.style.fontWeight = '700';
    colunas.forEach((c, i) => {
      if (i === 0) tr.appendChild(td(r.rotuloTotal || 'TOTAL GERAL', 'texto'));
      else if (r.totais[c.campo] !== undefined) {
        const v = r.totais[c.campo];
        tr.appendChild(td(formatar(v, c.tipo), c.tipo, (c.tipo === 'moeda' || c.tipo === 'percentual') && Number(v) < 0 ? 'neg' : ''));
      }
      else tr.appendChild(td('', c.tipo));
    });
    tfoot.appendChild(tr);
  }

  if (!r.linhas.length) {
    const tr = document.createElement('tr');
    const c = document.createElement('td');
    c.colSpan = colunas.length;
    c.className = 'vazio-td';
    c.textContent = 'Nenhum registro encontrado para os filtros informados.';
    tr.appendChild(c);
    tbody.appendChild(tr);
  }
}

/* ------------------------------------------------------------------ gráfico */
function desenharGrafico(g) {
  if (grafico) { grafico.destroy(); grafico = null; }
  $('relGrafico').hidden = !g;
  if (!g || typeof Chart === 'undefined') { $('relGrafico').hidden = true; return; }

  const multi = g.series.length > 1;
  const cfg = {
    type: g.tipo,
    data: {
      labels: g.rotulos,
      datasets: g.series.map(s => ({
        label: s.nome,
        data: s.valores,
        backgroundColor: s.cor,
        borderColor: s.cor,
        borderWidth: g.tipo === 'line' ? 2 : 0,
        pointBackgroundColor: s.cor,
        pointBorderColor: s.cor,
        tension: .25,
        borderRadius: g.tipo === 'bar' ? 4 : 0
      }))
    },
    options: {
      indexAxis: g.horizontal ? 'y' : 'x',
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: multi },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${BRL.format(g.horizontal ? c.parsed.x : c.parsed.y)}` } }
      },
      scales: {
        [g.horizontal ? 'x' : 'y']: { beginAtZero: true, ticks: { callback: v => BRL.format(v) } }
      }
    }
  };
  grafico = new Chart($('cvs'), cfg);
}

/* ------------------------------------------------------------- parâmetros */
function paramsAtuais() {
  const p = new URLSearchParams();
  const usa = atual.parametros;
  if (usa.includes('periodo')) { p.set('de', $('fDe').value); p.set('ate', $('fAte').value); }
  if (usa.includes('ano')) p.set('ano', $('fAno').value);
  if (usa.includes('horizonte')) p.set('dias', $('fDias').value);
  if (usa.includes('situacao')) p.set('situacao', $('fSit').value);
  if (usa.includes('conta')) p.set('conta', $('fConta').value);
  if (usa.some(x => x.startsWith('categoria'))) p.set('categoria', $('fCat').value);
  if (usa.some(x => x.startsWith('subcategoria'))) {
    p.set('categoria', $('fCat').value);
    p.set('subcategoria', $('fSub').value);
  }
  return p;
}

function ajustarFiltros() {
  const usa = atual.parametros;
  const visivel = {
    periodo: usa.includes('periodo'),
    ano: usa.includes('ano'),
    horizonte: usa.includes('horizonte'),
    situacao: usa.includes('situacao'),
    conta: usa.includes('conta'),
    categoria: usa.some(x => x.startsWith('categoria') || x.startsWith('subcategoria')),
    subcategoria: usa.some(x => x.startsWith('subcategoria'))
  };
  document.querySelectorAll('[data-p]').forEach(el => { el.hidden = !visivel[el.dataset.p]; });
  $('descRel').textContent = atual.descricao;
}

async function trocarRelatorio() {
  atual = catalogo.find(c => c.codigo === $('fRel').value);
  resultado = null;
  $('resultado').hidden = true;
  $('btnExportar').disabled = true;
  $('btnImprimir').disabled = true;
  mensagem('avisoPagina', '');

  if (atual.link) { location.href = atual.link; return; }

  ajustarFiltros();

  // categorias/subcategorias seguem a família do relatório (despesas ou receitas)
  const fam = atual.parametros.map(x => x.split(':')[1]).find(Boolean);
  if (fam) {
    try {
      const [cats, subs] = await Promise.all([
        api(`/api/cadastros/categorias-${fam}`),
        api(`/api/cadastros/subcategorias-${fam}`)
      ]);
      preencher($('fCat'), cats.map(c => [c.id, c.nome]), 'Todas');
      preencher($('fSub'), subs.map(s => [s.id, s.nome]), 'Todas');
    } catch (e) {
      mensagem('avisoPagina', 'Não foi possível carregar categorias: ' + e.message);
    }
  }
}

/* ------------------------------------------------------------------ gerar */
async function gerar() {
  mensagem('avisoPagina', '');
  if (!atual || atual.link) return;
  const usa = atual.parametros;
  if (usa.includes('periodo') && (!$('fDe').value || !$('fAte').value))
    return mensagem('avisoPagina', 'Informe o período (data inicial e final).');
  if (usa.includes('ano') && !$('fAno').value)
    return mensagem('avisoPagina', 'Informe o ano.');

  $('btnGerar').disabled = true;
  try {
    resultado = await api(`/api/relatorios/${encodeURIComponent(atual.codigo)}?${paramsAtuais()}`);
    $('relTitulo').textContent = resultado.titulo;
    $('relSub').textContent = resultado.subtitulo;
    mensagem('relAviso', resultado.truncado
      ? 'Resultado limitado às primeiras 5.000 linhas. Refine o período ou os filtros; os totais consideram tudo.'
      : '');
    desenharGrafico(resultado.grafico);
    desenharTabela(resultado);
    $('relRodape').textContent =
      `Emitido em ${new Date().toLocaleString('pt-BR')} · ${resultado.linhas.length} linha(s)`;
    $('resultado').hidden = false;
    $('btnExportar').disabled = !resultado.linhas.length;
    $('btnImprimir').disabled = false;
  } catch (e) {
    mensagem('avisoPagina', e.message);
  } finally {
    $('btnGerar').disabled = false;
  }
}

/* -------------------------------------------------------------------- CSV */
function celulaCsv(v) {
  let t = v === null || v === undefined ? '' : String(v);
  // evita que o Excel execute fórmulas vindas de descrições
  if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = "'" + t;
  return /[";\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

function exportarCsv() {
  if (!resultado) return;
  const r = resultado;
  const num = v => (v === null || v === undefined ? '' : String(v).replace('.', ','));
  const val = (c, v) => (c.tipo === 'data' ? dataBR(v)
    : (c.tipo === 'moeda' || c.tipo === 'percentual') ? num(v) : v);

  const linhas = [];
  linhas.push([r.titulo]);
  linhas.push([r.subtitulo]);
  linhas.push([]);
  linhas.push(r.colunas.map(c => c.rotulo));
  r.linhas.forEach(l => linhas.push(r.colunas.map(c => val(c, l[c.campo]))));
  if (Object.keys(r.totais).length) {
    linhas.push(r.colunas.map((c, i) => (i === 0 ? (r.rotuloTotal || 'TOTAL GERAL') : (r.totais[c.campo] !== undefined ? val(c, r.totais[c.campo]) : ''))));
  }

  const csv = '﻿' + linhas.map(l => l.map(celulaCsv).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${atual.codigo}-${iso(new Date())}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------------------------------------------ início */
async function sair() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* segue */ }
  location.replace('/login.html');
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const eu = await api('/api/auth/me');
    $('nomeUsuario').textContent = eu.nome;
  } catch {
    return;
  }
  $('btnSair').addEventListener('click', sair);

  const hoje = new Date();
  $('fDe').value = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  $('fAte').value = iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0));
  $('fAno').value = hoje.getFullYear();

  try {
    const [cat, contas] = await Promise.all([api('/api/relatorios'), api('/api/gestao-contas')]);
    catalogo = cat;
    preencher($('fConta'), contas.filter(c => c.ativa).map(c => [c.id, `${c.numero} / ${c.nome}`]), 'Todas');

    // select agrupado por tema
    const sel = $('fRel');
    const grupos = [...new Set(catalogo.map(c => c.grupo))];
    grupos.forEach(g => {
      const og = document.createElement('optgroup');
      og.label = g;
      catalogo.filter(c => c.grupo === g).forEach(c => og.appendChild(new Option(c.titulo, c.codigo)));
      sel.appendChild(og);
    });
  } catch (e) {
    return mensagem('avisoPagina', 'Não foi possível carregar os relatórios: ' + e.message);
  }

  $('fRel').addEventListener('change', trocarRelatorio);
  $('btnGerar').addEventListener('click', gerar);
  $('btnExportar').addEventListener('click', exportarCsv);
  $('btnImprimir').addEventListener('click', () => window.print());

  const inicial = new URLSearchParams(location.search).get('r');
  if (inicial && catalogo.some(c => c.codigo === inicial)) $('fRel').value = inicial;
  await trocarRelatorio();
});
