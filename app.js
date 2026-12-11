'use strict';

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const PCT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
               'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
                      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const COR = { receita: '#22c55e', despesa: '#ef4444', saldo: '#3b82f6', alerta: '#f59e0b' };
// categorias de despesa: tons distintos e equilibrados (o vermelho fica para "despesa" no resto da tela)
const PALETA = ['#6366f1', '#0ea5e9', '#14b8a6', '#f59e0b', '#ec4899', '#94a3b8'];

const $ = id => document.getElementById(id);
const css = nome => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();

const charts = {};
let ultimaRequisicao = 0;

/* ------------------------------------------------------------------ API */
async function api(url, opcoes) {
  const r = await fetch(url, opcoes);

  if (r.status === 401) {                 // sessão expirada / não logado
    location.replace('/login.html');
    throw new Error('Sessão expirada. Faça login novamente.');
  }
  if (!r.ok) {
    const msg = await r.text();
    throw new Error(msg || r.statusText);
  }
  return r.status === 204 ? null : r.json();
}

async function sair() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* segue para o login */ }
  location.replace('/login.html');
}

/* ------------------------------------------------------------ filtros */
function popularFiltros() {
  const hoje = new Date();

  $('selMes').innerHTML = MESES.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
  $('selMes').value = hoje.getMonth() + 1;

  const anos = [];
  for (let a = hoje.getFullYear() - 5; a <= hoje.getFullYear() + 1; a++) anos.push(a);
  $('selAno').innerHTML = anos.map(a => `<option value="${a}">${a}</option>`).join('');
  $('selAno').value = hoje.getFullYear();
}

async function carregarContas() {
  const sel = $('selConta');
  sel.innerHTML = '';
  sel.add(new Option('Todas as contas', 0));
  try {
    const contas = await api('/api/contas');
    contas.forEach(c => sel.add(new Option(c.nome, c.idConta)));
    sel.options[0].text = `Todas as contas (${contas.length})`;
  } catch (e) {
    mostrarAviso('Não foi possível carregar as contas: ' + e.message);
  }
}

function mostrarAviso(texto) {
  const el = $('aviso');
  el.textContent = texto;
  el.hidden = !texto;
}

/* --------------------------------------------------------- carregamento */
async function carregar() {
  const id = ++ultimaRequisicao;
  const mes = $('selMes').value;
  const ano = $('selAno').value;
  const conta = $('selConta').value || 0;

  document.body.classList.add('carregando');
  try {
    const d = await api(`/api/dashboard?mes=${mes}&ano=${ano}&conta=${conta}`);
    if (id !== ultimaRequisicao) return;   // chegou uma resposta mais nova, ignora esta

    mostrarAviso('');
    ultimoDash = d;
    textoPeriodo(mes, ano);
    renderIndicadores(d);
    renderAbertas(d);
    renderCartao(d);
    aparenciaGraficos();
    renderBarras(d.atual, d.anterior, d.receitasAbertas?.total || 0);
    renderCategorias(d.categorias);
    renderEvolucao(d.evolucao);
    renderLancamentos(d.lancamentos);
    renderContas(d.contas);
    carregarVencimentos(conta);
  } catch (e) {
    if (id === ultimaRequisicao) mostrarAviso('Não foi possível carregar o dashboard: ' + e.message);
  } finally {
    if (id === ultimaRequisicao) document.body.classList.remove('carregando');
  }
}

/* ------------------------------------------------------------ cards */
function pilula(el, texto, tom) {
  el.textContent = texto;
  el.className = 'pilula ' + (tom || '');
  el.hidden = !texto;
}

function textoPeriodo(mes, ano) {
  mes = Number(mes); ano = Number(ano);
  const ultimo = new Date(ano, mes, 0).getDate();
  const mm = String(mes).padStart(2, '0');
  $('txtPeriodo').textContent = `${MESES[mes - 1]} ${ano}`;
  $('txtIntervalo').textContent = `(01/${mm} a ${ultimo}/${mm}/${ano})`;
}

/* ---------------------------------------------- escolha do período (botão do topo) */
let anoPainel = new Date().getFullYear();

function desenharMeses() {
  const anos = [...$('selAno').options].map(o => Number(o.value));
  $('txtAno').textContent = anoPainel;
  $('btnAnoAnt').disabled = anoPainel <= Math.min(...anos);
  $('btnAnoProx').disabled = anoPainel >= Math.max(...anos);
  const grade = $('gradeMeses');
  grade.replaceChildren();
  MESES_CURTOS.forEach((m, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'secundario';
    b.dataset.semIcone = '';
    b.textContent = m;
    b.title = `${MESES[i]} de ${anoPainel}`;
    const escolhido = anoPainel === Number($('selAno').value) && i + 1 === Number($('selMes').value);
    if (escolhido) { b.classList.add('ativo'); b.setAttribute('aria-current', 'true'); }
    b.addEventListener('click', () => escolherPeriodo(i + 1, anoPainel));
    grade.appendChild(b);
  });
}

function abrirPeriodo(abrir) {
  $('painelPeriodo').hidden = !abrir;
  $('btnPeriodo').setAttribute('aria-expanded', String(abrir));
  if (abrir) {
    anoPainel = Number($('selAno').value);
    desenharMeses();
    $('gradeMeses').querySelector('.ativo')?.focus();
  }
}

function escolherPeriodo(mes, ano) {
  $('selMes').value = mes;
  $('selAno').value = ano;
  abrirPeriodo(false);
  $('btnPeriodo').focus();
  carregar();
}

/* ------------------------------------------------------- novo lançamento */
function abrirMenuNovo(abrir) {
  $('menuNovo').hidden = !abrir;
  $('btnNovoLanc').setAttribute('aria-expanded', String(abrir));
  if (abrir) $('menuNovo').querySelector('a:not([hidden])')?.focus();
}

/* ---------------------------------------------- exportar (CSV que abre no Excel) */
let ultimoDash = null;

function exportarDashboard() {
  const d = ultimoDash;
  if (!d) return;
  const num = v => String(Math.round((Number(v) || 0) * 100) / 100).replace('.', ',');
  const cel = v => { const t = String(v ?? ''); return /[";\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const L = [];
  const mes = Number($('selMes').value), ano = Number($('selAno').value);
  L.push(['Dashboard Financeiro', `${MESES[mes - 1]} de ${ano}`, $('selConta').selectedOptions[0]?.text || '']);
  L.push([]);
  L.push(['Indicador', 'Valor']);
  L.push(['Receitas', num(d.atual.receitas)]);
  L.push(['Despesas', num(d.atual.despesas)]);
  L.push(['Saldo do período', num(d.atual.receitas - d.atual.despesas)]);
  L.push(['Receitas em aberto', num(d.receitasAbertas.total)]);
  L.push(['Despesas em aberto', num(d.despesasAbertas.total)]);
  if (d.cartao) L.push(['Cartão de crédito', num(d.cartao.total)]);
  if (!saldosOcultos) L.push(['Saldo atual (contas)', num(d.contas.reduce((s, c) => s + c.saldo, 0))]);
  if (!saldosOcultos && d.contas.length) {
    L.push([]); L.push(['Conta', 'Saldo atual']);
    d.contas.forEach(c => L.push([c.nome, num(c.saldo)]));
  }
  if (d.categorias.length) {
    L.push([]); L.push(['Categoria de despesa', 'Valor']);
    d.categorias.forEach(c => L.push([c.categoria, num(c.total)]));
  }
  if (d.lancamentos.length) {
    L.push([]); L.push(['Data', 'Descrição', 'Categoria', 'Tipo', 'Valor']);
    d.lancamentos.forEach(l => L.push([l.data.split('-').reverse().join('/'), l.descricao, l.categoria || '', l.tipo, num(l.valor)]));
  }
  const csv = '\ufeff' + L.map(l => l.map(cel).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `dashboard-${ano}-${String(mes).padStart(2, '0')}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function variacao(el, atual, anterior, maiorEhMelhor) {
  el.className = 'var';
  if (!anterior) {
    el.textContent = 'Sem movimento no mês anterior';
    return null;
  }
  const v = (atual - anterior) / Math.abs(anterior) * 100;
  const bom = maiorEhMelhor ? v >= 0 : v <= 0;
  // só a seta e o número ganham cor; o resto do texto fica neutro
  const num = document.createElement('span');
  num.className = 'num ' + (bom ? 'bom' : 'ruim');
  num.textContent = `${v >= 0 ? '▲' : '▼'} ${v >= 0 ? '+' : '-'}${PCT.format(Math.abs(v))}%`;
  el.replaceChildren(num, ' vs. mês anterior');
  return v;
}

function renderIndicadores(d) {
  const { atual, anterior } = d;
  const saldo = atual.receitas - atual.despesas;
  const saldoAnterior = anterior.receitas - anterior.despesas;

  $('vReceitas').textContent = BRL.format(atual.receitas);
  $('vDespesas').textContent = BRL.format(atual.despesas);
  $('vSaldo').textContent = BRL.format(saldo);
  $('vSaldo').classList.toggle('neg', saldo < 0);

  variacao($('varReceitas'), atual.receitas, anterior.receitas, true);
  const vDesp = variacao($('varDespesas'), atual.despesas, anterior.despesas, false);
  $('obsDespesas').hidden = !(vDesp < 0);
  $('obsDespesas').textContent = vDesp < 0 ? '(redução positiva)' : '';
  variacao($('varSaldo'), saldo, saldoAnterior, true);
  pilula($('pilulaSaldo'), atual.receitas || atual.despesas ? (saldo < 0 ? 'Déficit atual' : 'Superávit') : '', saldo < 0 ? 'ruim' : 'bom');

  // o que ainda vai entrar no mês (receitas em aberto com vencimento nele)
  const previsto = d.receitasAbertas?.total || 0;
  $('prevReceitas').hidden = !previsto;
  $('prevReceitas').textContent = previsto ? `+ ${BRL.format(previsto)} previsto` : '';
  const percPrev = atual.receitas + previsto > 0 ? atual.despesas / (atual.receitas + previsto) * 100 : 0;
  $('percPrevisto').hidden = !previsto;
  $('percPrevisto').textContent = previsto ? `Com receitas previstas: ${PCT.format(percPrev)}%` : '';

  const perc = atual.receitas > 0 ? atual.despesas / atual.receitas * 100 : 0;
  $('vPerc').textContent = PCT.format(perc) + '%';
  const barra = $('barraPerc');
  barra.style.width = Math.min(100, Math.max(0, perc)) + '%';
  barra.style.background = perc <= 70 ? COR.receita : perc <= 100 ? COR.alerta : COR.despesa;
}

const plural = (n, singular, pluralTxt) => `${n} ${n === 1 ? singular : pluralTxt}`;

function renderAbertas(d) {
  // Despesas em aberto (quitada = 'N')
  const a = d.despesasAbertas;
  $('vAbertoDesp').textContent = BRL.format(a.total);
  $('vAbertoDesp').classList.toggle('neg', a.vencido > 0);
  const infoD = $('infoAbertoDesp');
  if (a.quantidade === 0) pilula(infoD, 'Nenhuma despesa em aberto', 'bom');
  else if (a.vencido > 0) pilula(infoD, `${plural(a.quantidade, 'conta', 'contas')} · ${BRL.format(a.vencido)} vencido`, 'ruim');
  else pilula(infoD, `${plural(a.quantidade, 'conta', 'contas')} a vencer`, 'ruim-suave');

  // Receitas em aberto
  const r = d.receitasAbertas;
  $('vAbertoRec').textContent = BRL.format(r.total);
  const infoR = $('infoAbertoRec');
  if (r.quantidade === 0) pilula(infoR, 'Nenhuma receita em aberto', 'neutra');
  else if (r.vencido > 0) pilula(infoR, `${plural(r.quantidade, 'conta', 'contas')} · ${BRL.format(r.vencido)} em atraso`, 'alerta');
  else pilula(infoR, `${plural(r.quantidade, 'conta', 'contas')} a receber`, 'bom');
}

// Despesas com cartão: categorias com "Cartão"/"Cartões" no nome, por vencimento no mês
function renderCartao(d) {
  const c = d.cartao;
  if (!c) return;
  $('vCartao').textContent = BRL.format(c.total);
  const info = $('infoCartao');
  if (c.quantidade === 0) {
    info.textContent = d.cartaoAnterior ? 'Nenhuma no mês' : 'Categorias com "Cartão" no nome';
    info.className = 'var';
    info.title = 'Entram as despesas de categorias com "Cartão" ou "Cartões" no nome (ex.: "Cartão Nubank").';
    return;
  }
  info.title = '';
  if (c.aberto > 0) {
    info.textContent = `Fatura do mês · ${plural(c.quantidade, 'lançamento', 'lançamentos')}`;
    info.title = `${BRL.format(c.aberto)} em aberto`;
    info.className = 'var';
  } else variacao(info, c.total, d.cartaoAnterior, false);
}

/* ---------------------------------------------------------- gráficos */
// Valores curtos nos eixos ("R$ 12 mil"); o valor completo aparece na dica ao passar o mouse.
const BRL_CURTO = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });

// cor com transparência, a partir de #rrggbb
function alfa(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, ${a})`;
}

// degradê vertical (forte em cima, suave embaixo), refeito quando o gráfico muda de tamanho
function degrade(cor, topo, base) {
  return ctx => {
    const { chart } = ctx;
    const area = chart.chartArea;
    if (!area) return alfa(cor, topo);
    const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    g.addColorStop(0, alfa(cor, topo));
    g.addColorStop(1, alfa(cor, base));
    return g;
  };
}

function aparenciaGraficos() {
  if (typeof Chart === 'undefined') return;
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 12;
  Chart.defaults.color = css('--texto-suave');
  Chart.defaults.animation.duration = 700;
  Chart.defaults.animation.easing = 'easeOutQuart';
}

// dica (tooltip) no mesmo estilo nos três gráficos
function dica(rotulo) {
  const escuro = getComputedStyle(document.documentElement).colorScheme === 'dark';
  return {
    backgroundColor: escuro ? 'rgba(248, 250, 252, .97)' : 'rgba(15, 23, 42, .94)',
    titleColor: escuro ? '#0f172a' : '#f8fafc',
    bodyColor: escuro ? '#334155' : '#cbd5e1',
    borderColor: escuro ? 'rgba(15, 23, 42, .08)' : 'rgba(255, 255, 255, .08)',
    borderWidth: 1,
    padding: { x: 12, y: 10 },
    cornerRadius: 10,
    caretSize: 6,
    boxPadding: 6,
    usePointStyle: true,
    titleFont: { weight: '600', size: 13 },
    bodyFont: { size: 12 },
    titleMarginBottom: 6,
    callbacks: { label: rotulo }
  };
}

function recriar(chave, canvasId, config) {
  charts[chave]?.destroy();
  charts[chave] = new Chart($(canvasId), config);
}

function escalas() {
  return {
    x: {
      grid: { display: false },
      border: { display: false },
      ticks: { color: css('--texto-suave'), padding: 6, maxRotation: 0, autoSkipPadding: 8 }
    },
    y: {
      beginAtZero: true,
      border: { display: false, dash: [4, 4] },
      grid: { color: alfa(css('--texto-suave').startsWith('#') ? css('--texto-suave') : '#64748b', .16), drawTicks: false },
      ticks: { color: css('--texto-suave'), padding: 10, maxTicksLimit: 6, callback: v => BRL_CURTO.format(v) }
    }
  };
}

// escreve o valor (curto) em cima de cada barra
const rotuloBarras = {
  id: 'rotuloBarras',
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    chart.data.datasets.forEach((ds, i) => {
      const meta = chart.getDatasetMeta(i);
      if (meta.hidden) return;
      ctx.font = `${i === chart.data.datasets.length - 1 ? '600' : '500'} 11px ${Chart.defaults.font.family}`;
      ctx.fillStyle = i === chart.data.datasets.length - 1 ? css('--texto') : css('--texto-suave');
      meta.data.forEach((barra, j) => {
        const v = ds.data[j];
        if (v) ctx.fillText(BRL_CURTO.format(v), barra.x, barra.y - 6);
      });
    });
    ctx.restore();
  }
};

const MESES_LONGOS = MESES.map(m => m.toLowerCase());

function renderBarras(atual, anterior, previsto) {
  const mes = Number($('selMes').value);
  const mesAnt = mes === 1 ? 12 : mes - 1;
  const resultado = atual.receitas - atual.despesas;

  const resumo = $('resumoBarras');
  if (resumo) {
    resumo.replaceChildren();
    [['Receitas', atual.receitas, 'receita'], ['Despesas', atual.despesas, 'despesa'],
     ['Resultado', resultado, resultado < 0 ? 'despesa' : 'saldo']].forEach(([rotulo, valor, classe]) => {
      const div = document.createElement('div');
      div.className = 'resumo-item ' + classe;
      const s = document.createElement('span'); s.textContent = rotulo;
      const b = document.createElement('b'); b.textContent = BRL.format(valor);
      div.append(s, b);
      resumo.appendChild(div);
    });
  }

  // agrupado por mês: receitas (verde) e despesas (vermelho) lado a lado; o mês anterior fica mais claro.
  // No mês escolhido, uma barra tracejada mostra a receita prevista (recebida + em aberto), quando houver.
  const base = { borderRadius: 8, borderSkipped: false, maxBarThickness: 46, categoryPercentage: .7, barPercentage: .88, skipNull: true };
  const tom = (cor, ctx) => ctx.dataIndex === 0 ? alfa(cor, .35) : degrade(cor, 1, .72)(ctx);
  const datasets = [
    { ...base, label: 'Receitas', data: [anterior.receitas, atual.receitas], backgroundColor: ctx => tom(COR.receita, ctx), cor: COR.receita },
    { ...base, label: 'Despesas', data: [anterior.despesas, atual.despesas], backgroundColor: ctx => tom(COR.despesa, ctx), cor: COR.despesa }
  ];
  if (previsto > 0) {
    datasets.splice(1, 0, {
      ...base, label: 'Receita prevista', data: [null, atual.receitas + previsto],
      backgroundColor: alfa(COR.receita, .12), borderColor: alfa(COR.receita, .8), borderWidth: 1.5,
      borderDash: [5, 4], cor: COR.receita, tracejado: true
    });
  }
  recriar('barras', 'chBarras', {
    type: 'bar',
    data: { labels: [MESES[mesAnt - 1], MESES[mes - 1]], datasets },
    plugins: [rotuloBarras, barraTracejada],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 22 } },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top', align: 'end',
          labels: {
            usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 14,
            color: css('--texto-suave'),
            generateLabels: chart => chart.data.datasets.map((ds, i) => ({
              text: ds.label, datasetIndex: i, hidden: !chart.isDatasetVisible(i),
              fillStyle: ds.tracejado ? 'transparent' : ds.cor, strokeStyle: ds.cor, lineWidth: ds.tracejado ? 1.5 : 0,
              lineDash: ds.tracejado ? [3, 2] : [], fontColor: css('--texto-suave'), pointStyle: 'circle'
            }))
          }
        },
        tooltip: { ...dica(c => c.parsed.y == null ? null : ` ${c.dataset.label}: ${BRL.format(c.parsed.y)}`) }
      },
      scales: escalas()
    }
  });
}

// o Chart.js não tracejia a borda das barras: este plugin redesenha o contorno tracejado da "Receita prevista"
const barraTracejada = {
  id: 'barraTracejada',
  afterDatasetsDraw(chart) {
    const ctx = chart.ctx;
    chart.data.datasets.forEach((ds, i) => {
      if (!ds.tracejado || !chart.isDatasetVisible(i)) return;
      chart.getDatasetMeta(i).data.forEach((b, j) => {
        if (ds.data[j] == null) return;
        const { x, y, base, width } = b.getProps(['x', 'y', 'base', 'width'], true);
        ctx.save();
        ctx.setLineDash(ds.borderDash || [5, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = ds.borderColor;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x - width / 2, y, width, base - y, 8) : ctx.rect(x - width / 2, y, width, base - y);
        ctx.stroke();
        ctx.restore();
      });
    });
  }
};

function renderCategorias(categorias) {
  // 5 maiores categorias + "Outras"
  const labels = [];
  const valores = [];
  let outras = 0;
  categorias.forEach((c, i) => {
    if (i < 5) { labels.push(c.categoria); valores.push(c.total); }
    else outras += c.total;
  });
  if (outras > 0) { labels.push('Outras'); valores.push(outras); }
  const total = valores.reduce((s, v) => s + v, 0);
  const cores = labels.map((r, i) => r === 'Outras' ? PALETA[PALETA.length - 1] : PALETA[i]);

  $('vazioCat').hidden = labels.length > 0;
  $('centroRosca').hidden = !labels.length;
  $('vTotalCat').textContent = BRL.format(total);

  // legenda ao lado: cor, categoria, valor e participação; passar o mouse destaca a fatia
  const lista = $('legendaCat');
  lista.replaceChildren();
  labels.forEach((rotulo, i) => {
    const li = document.createElement('li');
    li.tabIndex = 0;
    const ponto = document.createElement('i'); ponto.style.background = cores[i];
    const nome = document.createElement('span'); nome.className = 'leg-nome'; nome.textContent = rotulo; nome.title = rotulo;
    const det = document.createElement('span'); det.className = 'leg-det';
    det.textContent = `${PCT.format(valores[i] / total * 100)}% · ${BRL.format(valores[i])}`;
    li.append(ponto, nome, det);
    const destacar = ligar => {
      const ch = charts.categorias;
      if (!ch) return;
      const ativos = ligar ? [{ datasetIndex: 0, index: i }] : [];
      ch.setActiveElements(ativos);
      ch.tooltip.setActiveElements(ativos, ligar ? ch.getDatasetMeta(0).data[i].tooltipPosition() : { x: 0, y: 0 });
      ch.update();
    };
    li.addEventListener('mouseenter', () => destacar(true));
    li.addEventListener('mouseleave', () => destacar(false));
    li.addEventListener('focus', () => destacar(true));
    li.addEventListener('blur', () => destacar(false));
    lista.appendChild(li);
  });

  recriar('categorias', 'chCategorias', {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: valores,
        backgroundColor: cores,
        hoverBackgroundColor: cores,
        borderColor: css('--superficie'),
        borderWidth: 3,
        borderRadius: 6,
        hoverOffset: 8,
        spacing: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '74%',
      layout: { padding: 10 },
      animation: { animateRotate: true, animateScale: false },
      plugins: {
        legend: { display: false },
        tooltip: dica(c => ` ${BRL.format(c.parsed)} · ${PCT.format(c.parsed / total * 100)}%`)
      }
    }
  });
}

// faixa suave atrás do mês escolhido no filtro
const destaqueMes = {
  id: 'destaqueMes',
  beforeDatasetsDraw(chart, _args, opcoes) {
    const i = opcoes.indice;
    const x = chart.scales.x;
    if (i == null || i < 0 || !x) return;
    const largura = x.width / chart.data.labels.length;
    const { top, bottom } = chart.chartArea;
    const ctx = chart.ctx;
    ctx.save();
    ctx.fillStyle = opcoes.cor;
    const centro = x.getPixelForValue(i);
    const r = 8, l = centro - largura / 2 + 3, w = largura - 6;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(l, top, w, bottom - top, r) : ctx.rect(l, top, w, bottom - top);
    ctx.fill();
    if (opcoes.rotulo) {
      // "em andamento" no alto da faixa do mês corrente
      ctx.font = `600 11px ${Chart.defaults.font.family}`;
      ctx.fillStyle = css('--texto-suave');
      ctx.textAlign = centro + 60 > chart.chartArea.right ? 'right' : 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(opcoes.rotulo, ctx.textAlign === 'right' ? l + w - 4 : centro, top + 6);
    }
    ctx.restore();
  }
};

function renderEvolucao(evolucao) {
  // No ano corrente, os meses que ainda não chegaram ficam em branco em vez de despencar para zero.
  const hoje = new Date();
  const ano = Number($('selAno').value);
  const ultimoMes = ano === hoje.getFullYear() ? hoje.getMonth() : ano > hoje.getFullYear() ? -1 : 11;
  const corte = (v, i) => (i > ultimoMes && !v ? null : v);
  const emAndamento = ano === hoje.getFullYear() ? hoje.getMonth() : -1;

  const superficie = css('--superficie');
  const serie = (rotulo, cor, valores, preenche) => ({
    label: rotulo,
    data: valores.map(corte),
    borderColor: cor,
    borderWidth: 2.5,
    backgroundColor: cor,
    fill: preenche,
    pointRadius: 0,
    pointHoverRadius: 6,
    pointHitRadius: 12,
    pointBackgroundColor: cor,
    pointHoverBorderColor: superficie,
    pointHoverBorderWidth: 3,
    tension: 0.38,
    cubicInterpolationMode: 'monotone',
    spanGaps: false,
    // o trecho que chega ao mês em andamento fica tracejado: o valor ainda vai mudar
    segment: { borderDash: s => (s.p1DataIndex === emAndamento ? [5, 4] : undefined) }
  });

  const mesSel = Number($('selMes').value) - 1;
  recriar('evolucao', 'chEvolucao', {
    type: 'line',
    data: {
      labels: MESES_CURTOS,
      datasets: [
        // a área entre as linhas mostra o resultado de cada mês: verde quando sobrou, vermelho quando faltou
        serie('Receitas', COR.receita, evolucao.map(e => e.receitas),
              { target: 1, above: alfa(COR.receita, .16), below: alfa(COR.despesa, .16) }),
        serie('Despesas', COR.despesa, evolucao.map(e => e.despesas),
              { target: 'origin', above: degrade(COR.despesa, .10, 0) })
      ]
    },
    plugins: [destaqueMes],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        destaqueMes: { indice: mesSel, cor: alfa('#64748b', .08), rotulo: mesSel === emAndamento ? 'Em andamento' : '' },
        legend: {
          position: 'top', align: 'end',
          labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 14, color: css('--texto-suave') }
        },
        tooltip: {
          ...dica(c => ` ${c.dataset.label}: ${BRL.format(c.parsed.y)}`),
          callbacks: {
            title: itens => `${MESES[itens[0].dataIndex]} de ${ano}`,
            label: c => ` ${c.dataset.label}: ${BRL.format(c.parsed.y)}`,
            labelColor: c => ({ backgroundColor: c.dataset.borderColor, borderColor: c.dataset.borderColor }),
            footer: itens => {
              if (itens.length < 2) return '';
              const r = (itens[0].parsed.y || 0) - (itens[1].parsed.y || 0);
              return `Resultado: ${BRL.format(r)}`;
            }
          },
          footerFont: { weight: '600', size: 12 },
          footerColor: getComputedStyle(document.documentElement).colorScheme === 'dark' ? '#0f172a' : '#f8fafc',
          footerMarginTop: 8
        }
      },
      scales: escalas()
    }
  });
}

/* ----------------------------------------------------------- tabelas */
function linha(celulas) {
  const tr = document.createElement('tr');
  celulas.forEach(([texto, classe]) => {
    const td = document.createElement('td');
    td.textContent = texto;               // textContent: evita injeção de HTML vindo do banco
    if (classe) td.className = classe;
    tr.appendChild(td);
  });
  return tr;
}

function linhaVazia(colunas, texto) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = colunas;
  td.className = 'vazio-td';
  td.textContent = texto;
  tr.appendChild(td);
  return tr;
}

const dataBR = iso => iso.split('-').reverse().join('/');

function renderLancamentos(lista) {
  const tbody = $('tbLancamentos');
  tbody.replaceChildren();
  if (!lista.length) {
    tbody.appendChild(linhaVazia(5, 'Nenhum lançamento no período'));
    return;
  }
  lista.forEach(l => {
    const tr = linha([
      [dataBR(l.data)],
      [l.descricao, 'texto-longo'],
      [l.categoria || '–', 'suave texto-longo'],
      [''],
      [BRL.format(l.valor), 'dir']
    ]);
    const p = document.createElement('span');
    pilula(p, l.tipo, l.tipo === 'Receita' ? 'bom' : 'ruim');
    tr.children[3].appendChild(p);
    tbody.appendChild(tr);
  });
}

/* ------------------------------------------------------ próximos vencimentos */
const DIA = 86400000;
function diasAte(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(a, m - 1, d) - hoje) / DIA);
}

function etiquetaVenc(dias) {
  const s = document.createElement('span');
  s.className = 'etiqueta ' + (dias < 0 ? 'vencida' : dias === 0 ? 'hoje' : 'breve');
  s.textContent = dias < 0 ? `Vencida há ${-dias} dia(s)` : dias === 0 ? 'Vence hoje' : `Em ${dias} dia(s)`;
  return s;
}

async function carregarVencimentos(conta) {
  const tbody = $('tbVenc');
  try {
    const r = await api(`/api/vencimentos?dias=7&conta=${conta || 0}`);
    const rs = r.resumo;
    const resumo = $('resumoVenc');
    resumo.replaceChildren();
    const item = (rotulo, valor, extra, neg) => {
      const span = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = valor;
      if (neg) b.className = 'neg';
      span.append(rotulo + ' ', b, extra ? ' ' + extra : '');
      resumo.appendChild(span);
    };
    item('A pagar:', BRL.format(rs.aPagar), `(${rs.qtdPagar})`);
    if (rs.vencidoPagar > 0) item('vencido a pagar:', BRL.format(rs.vencidoPagar), '', true);
    item('A receber:', BRL.format(rs.aReceber), `(${rs.qtdReceber})`);
    if (rs.vencidoReceber > 0) item('vencido a receber:', BRL.format(rs.vencidoReceber), '', true);

    tbody.replaceChildren();
    if (!r.itens.length) {
      tbody.appendChild(linhaVazia(6, 'Nada vencido nem vencendo nos próximos 7 dias'));
      return;
    }
    r.itens.forEach(v => {
      const rec = v.tipo === 'receitas';
      const tr = linha([
        [dataBR(v.vencimento)],
        [''],
        [''],
        [v.descricao],
        [v.conta],
        [(rec ? '+ ' : '') + BRL.format(v.valor), rec ? 'dir receita' : 'dir']
      ]);
      tr.children[1].appendChild(etiquetaVenc(diasAte(v.vencimento)));
      const tp = document.createElement('span');
      pilula(tp, rec ? 'A receber' : 'A pagar', rec ? 'bom' : 'ruim');
      tr.children[2].appendChild(tp);
      tr.className = 'clicavel';
      tr.title = 'Abrir ' + (v.tipo === 'receitas' ? 'receitas' : 'despesas');
      tr.addEventListener('click', () => { location.href = `/lancamentos.html?tipo=${v.tipo}`; });
      tbody.appendChild(tr);
    });
    if (rs.qtdPagar + rs.qtdReceber > r.itens.length) {
      const tr = linhaVazia(6, `Mostrando ${r.itens.length} de ${rs.qtdPagar + rs.qtdReceber}. Veja todos no relatório por faixa de vencimento.`);
      tbody.appendChild(tr);
    }
  } catch (e) {
    tbody.replaceChildren(linhaVazia(6, 'Não foi possível carregar os vencimentos: ' + e.message));
  }
}

/* ----------------------------------------- ocultar/exibir saldos das contas */
const OLHO_ABERTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const OLHO_FECHADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
const MASCARA = 'R$ ••••••';

let saldosOcultos = false;
try { saldosOcultos = localStorage.getItem('gf.ocultarSaldos') === '1'; } catch { /* sem armazenamento */ }
let ultimasContas = [];

const moedaSaldo = v => (saldosOcultos ? MASCARA : BRL.format(v));

function atualizarBotoesOlho() {
  document.querySelectorAll('.olho').forEach(b => {
    b.innerHTML = saldosOcultos ? OLHO_FECHADO : OLHO_ABERTO;
    b.setAttribute('aria-pressed', String(saldosOcultos));
    const rotulo = saldosOcultos ? 'Exibir saldos' : 'Ocultar saldos';
    b.setAttribute('aria-label', rotulo);
    b.title = rotulo;
  });
}

function alternarSaldos() {
  saldosOcultos = !saldosOcultos;
  try { localStorage.setItem('gf.ocultarSaldos', saldosOcultos ? '1' : '0'); } catch { /* sem armazenamento */ }
  atualizarBotoesOlho();
  renderContas(ultimasContas);
}

function renderContas(contas) {
  ultimasContas = contas;
  const tbody = $('tbContas');
  tbody.replaceChildren();

  let total = 0;
  contas.forEach(c => {
    total += c.saldo;
    tbody.appendChild(linha([
      [c.nome],
      [moedaSaldo(c.saldo), (saldosOcultos ? 'dir saldo-oculto' : (c.saldo < 0 ? 'dir neg' : 'dir'))]
    ]));
  });
  if (!contas.length) tbody.appendChild(linhaVazia(2, 'Nenhuma conta ativa'));

  $('vSaldoContas').textContent = moedaSaldo(total);
  $('vSaldoContas').classList.toggle('neg', !saldosOcultos && total < 0);
  $('vSaldoContas').classList.toggle('saldo-oculto', saldosOcultos);
  $('infoSaldoContas').textContent =
    `${plural(contas.length, 'conta ativa', 'contas ativas')} • Consolidado`;
}

/* -------------------------------------------------------------- início */
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const eu = await api('/api/auth/me');
    $('nomeUsuario').textContent = eu.nome;
  } catch {
    return;   // api() já redirecionou para o login
  }

  atualizarBotoesOlho();
  document.querySelectorAll('.olho').forEach(b => b.addEventListener('click', alternarSaldos));

  popularFiltros();
  await carregarContas();

  ['selConta', 'selMes', 'selAno'].forEach(id => $(id).addEventListener('change', carregar));
  textoPeriodo($('selMes').value, $('selAno').value);

  // período
  $('btnPeriodo').addEventListener('click', e => { e.stopPropagation(); abrirPeriodo($('painelPeriodo').hidden); });
  $('btnAnoAnt').addEventListener('click', () => { anoPainel--; desenharMeses(); });
  $('btnAnoProx').addEventListener('click', () => { anoPainel++; desenharMeses(); });
  $('btnMesAtual').addEventListener('click', () => { const h = new Date(); escolherPeriodo(h.getMonth() + 1, h.getFullYear()); });

  // novo lançamento: escolhe receita ou despesa
  $('btnNovoLanc').addEventListener('click', e => { e.stopPropagation(); abrirMenuNovo($('menuNovo').hidden); });
  if (window.gf) {
    await gf.sessao;
    const pode = ['receitas', 'despesas'].filter(t => gf.pode(t, 'incluir'));
    if (!pode.length) $('btnNovoLanc').closest('.novo-caixa').hidden = true;
  }

  // fecha os painéis ao clicar fora ou com Esc
  document.addEventListener('click', e => {
    if (!$('painelPeriodo').hidden && !e.target.closest('.periodo-caixa')) abrirPeriodo(false);
    if (!$('menuNovo').hidden && !e.target.closest('.novo-caixa')) abrirMenuNovo(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!$('painelPeriodo').hidden) { abrirPeriodo(false); $('btnPeriodo').focus(); }
    if (!$('menuNovo').hidden) { abrirMenuNovo(false); $('btnNovoLanc').focus(); }
  });

  $('btnExportarDash').addEventListener('click', exportarDashboard);
  window.addEventListener('gf:tema', carregar);   // redesenha os gráficos com as cores do novo tema
  $('btnSair').addEventListener('click', sair);

  carregar();
});
