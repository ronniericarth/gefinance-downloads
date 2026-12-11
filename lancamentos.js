'use strict';

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const $ = id => document.getElementById(id);

/* ------------------------------------------- despesas ou receitas (?tipo=) */
const TIPO = new URLSearchParams(location.search).get('tipo') === 'receitas' ? 'receitas' : 'despesas';
document.body.dataset.tipo = TIPO;   // as janelas de formulário usam a cor do tipo (despesa/receita)

const CFG = {
  despesas: {
    titulo: 'Despesas',
    singular: 'despesa',
    novo: 'Nova despesa',
    quitar: 'Pagar',
    quitada: 'Paga',
    pago: 'Pago',
    dicaPago: d => `Será lançada já paga em ${d} (data do vencimento), com a saída no fluxo de caixa.`,
    salvarPago: 'Salvar como paga',
    dataQuitacao: 'Data do pagamento',
    totalTitulo: 'Total de despesas',
    urlCat: '/api/cadastros/categorias-despesas',
    urlSub: '/api/cadastros/subcategorias-despesas'
  },
  receitas: {
    titulo: 'Receitas',
    singular: 'receita',
    novo: 'Nova receita',
    quitar: 'Receber',
    quitada: 'Recebida',
    pago: 'Recebido',
    dicaPago: d => `Será lançada já recebida em ${d} (data do vencimento), com a entrada no fluxo de caixa.`,
    salvarPago: 'Salvar como recebida',
    dataQuitacao: 'Data do recebimento',
    totalTitulo: 'Total de receitas',
    urlCat: '/api/cadastros/categorias-receitas',
    urlSub: '/api/cadastros/subcategorias-receitas'
  }
}[TIPO];

const URL_BASE = `/api/lancamentos/${TIPO}`;

/* ------------------------------------------------------------------ API */
class ErroApi extends Error {
  constructor(mensagem, status, codigo) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}

async function api(url, opcoes = {}) {
  const r = await fetch(url, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', ...(opcoes.headers ?? {}) }
  });

  if (r.status === 401) {
    location.replace('/login.html');
    throw new ErroApi('Sessão expirada. Faça login novamente.', 401);
  }
  if (!r.ok) {
    const texto = await r.text();
    let mensagem = texto || r.statusText;
    let codigo;
    try {
      const j = JSON.parse(texto);
      if (typeof j === 'string') mensagem = j;
      else if (j?.erro) { mensagem = j.erro; codigo = j.codigo; }
      else if (j?.title) mensagem = j.title;
    } catch { /* não era JSON */ }
    throw new ErroApi(mensagem, r.status, codigo);
  }
  return r.status === 204 ? null : r.json();
}

/* ------------------------------------------------------------- utilidades */
const dataBR = iso => (iso ? iso.split('-').reverse().join('/') : '');

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function aviso(id, texto) {
  const el = $(id);
  el.textContent = texto;
  el.hidden = !texto;
}

function preencher(select, itens, { vazio } = {}) {
  select.replaceChildren();
  if (vazio) select.add(new Option(vazio, ''));
  itens.forEach(([valor, texto]) => select.add(new Option(texto, valor)));
}

/* ------------------------------------------------------- dados auxiliares */
let contas = [];

async function carregarAuxiliares() {
  const [ct, cats, subs] = await Promise.all([
    api('/api/contas'), api(CFG.urlCat), api(CFG.urlSub)
  ]);
  contas = ct;
  const opContas = ct.map(c => [c.idConta, c.nome]);
  const opCats = cats.map(c => [c.id, c.nome]);
  const opSubs = subs.map(s => [s.id, s.nome]);

  preencher($('fConta'), opContas, { vazio: 'Todas' });
  preencher($('fCategoria'), opCats, { vazio: 'Todas' });
  preencher($('fSub'), opSubs, { vazio: 'Todas' });
  preencher($('lConta'), opContas);
  preencher($('qConta'), opContas);
  preencher($('lCategoria'), opCats);
  preencher($('lSub'), opSubs);
}

/* ------------------------------- cadastro rápido de categoria / subcategoria */
let novoCad = null;   // 'cat' | 'sub'

function abrirNovoCad(qual) {
  novoCad = qual;
  const ehCat = qual === 'cat';
  const tipo = TIPO === 'receitas' ? 'receita' : 'despesa';
  $('tituloNovoCad').textContent = ehCat ? `Nova categoria de ${tipo}` : `Nova subcategoria de ${tipo}`;
  $('rotuloNovoCad').textContent = ehCat ? 'Nome da categoria *' : 'Nome da subcategoria *';
  $('linkCadCompleto').href = `/cadastros.html?secao=${ehCat ? 'categorias' : 'subcategorias'}-${TIPO}`;
  $('ncNome').value = '';
  $('erroNovoCad').hidden = true;
  $('dlgNovoCad').showModal();
  $('ncNome').focus();
}

document.querySelectorAll('[data-novo]').forEach(b =>
  b.addEventListener('click', () => abrirNovoCad(b.dataset.novo)));

$('formNovoCad').addEventListener('submit', async ev => {
  ev.preventDefault();
  ev.stopPropagation();   // não envia o formulário do lançamento que está por baixo
  const nome = $('ncNome').value.trim();
  const erro = $('erroNovoCad');
  if (!nome) { erro.textContent = 'Informe o nome.'; erro.hidden = false; return; }

  const ehCat = novoCad === 'cat';
  $('btnSalvarNovoCad').disabled = true;
  try {
    const novo = await api(ehCat ? CFG.urlCat : CFG.urlSub, { method: 'POST', body: JSON.stringify({ nome }) });
    // entra nas listas (formulário e filtro), em ordem alfabética, e fica selecionado no lançamento
    const inserir = (sel, selecionar) => {
      const op = new Option(novo.nome, novo.id);
      const depois = [...sel.options].find(o => o.value && o.text.localeCompare(novo.nome, 'pt-BR') > 0);
      sel.add(op, depois || null);
      if (selecionar) sel.value = String(novo.id);
    };
    inserir($(ehCat ? 'lCategoria' : 'lSub'), true);
    inserir($(ehCat ? 'fCategoria' : 'fSub'), false);
    $('dlgNovoCad').close();
    $(ehCat ? 'lCategoria' : 'lSub').focus();
  } catch (e) {
    erro.textContent = e.message;
    erro.hidden = false;
  } finally {
    $('btnSalvarNovoCad').disabled = false;
  }
});

/* -------------------------------------------------------------- listagem */
let itens = [];
const selecionados = new Map();   // id -> valor; mantida ao trocar de filtro (máx. 500 por lote)

function textoSituacao() {
  const s = $('fSituacao').value;
  return s === 'quitadas' ? 'Quitação' : 'Vencimento';
}

function atualizarRotulosData() {
  $('lblDe').textContent = textoSituacao() + ' de';
  $('lblAte').textContent = textoSituacao() + ' até';
}

async function carregar() {
  const q = new URLSearchParams({ situacao: $('fSituacao').value });
  if ($('fDe').value) q.set('de', $('fDe').value);
  if ($('fAte').value) q.set('ate', $('fAte').value);
  if ($('fConta').value) q.set('conta', $('fConta').value);
  if ($('fCategoria').value) q.set('categoria', $('fCategoria').value);
  if ($('fSub').value) q.set('subcategoria', $('fSub').value);
  if ($('fBusca').value.trim()) q.set('busca', $('fBusca').value.trim());

  try {
    aviso('avisoPagina', '');
    const d = await api(`${URL_BASE}?${q}`);
    itens = d.itens;
    // "Todas" com mais do que o limite: o servidor manda os mais antigos (quase sempre já pagos) e as pendentes
    // ficavam de fora, inclusive no agrupamento por Situação. Nesse caso busca as pendentes e as quitadas
    // separadamente: todas as pendentes (até o limite) + as quitadas mais recentes (até o limite).
    let infoTodas = '';
    if (q.get('situacao') === 'todas' && d.quantidade > d.limite) {
      const de = s => { const q2 = new URLSearchParams(q); q2.set('situacao', s); return api(`${URL_BASE}?${q2}`); };
      const [pend, quit] = await Promise.all([de('pendentes'), de('quitadas')]);
      itens = [...pend.itens, ...quit.itens].sort((a, b) => (a.vencimento || '').localeCompare(b.vencimento || '') || a.id - b.id);
      infoTodas = `Mostrando ${pend.quantidade > pend.limite ? `as ${pend.limite} primeiras` : `todas as ${pend.quantidade}`} pendentes ` +
        `e ${quit.quantidade > quit.limite ? `as ${quit.limite} quitadas mais recentes` : `as ${quit.quantidade} quitadas`}, de ${d.quantidade}. Use os filtros para refinar.`;
    }
    // quem foi quitado/estornado por outro caminho sai da seleção; o resto permanece
    itens.forEach(i => { if (i.quitada) selecionados.delete(i.id); });

    $('vTotal').textContent = BRL.format(d.total);
    $('vQuantidade').textContent = d.quantidade;
    $('vVencidas').textContent = d.vencidas;
    $('infoLimite').textContent = infoTodas || (d.quantidade > d.limite
      ? `Mostrando os ${d.limite} primeiros de ${d.quantidade}. Use os filtros para refinar.`
      : '');
    desenharTabela();
    atualizarLote();
  } catch (e) {
    aviso('avisoPagina', e.message);
  }
}

/* ------------------------------------------------ exportar a lista filtrada (CSV que abre no Excel) */
function celulaCsv(v) {
  let t = v === null || v === undefined ? '' : String(v);
  // evita que o Excel execute fórmulas vindas de descrições
  if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = "'" + t;
  return /[";\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

function textoDoSelect(id) {
  const s = $(id);
  return s.value ? (s.options[s.selectedIndex]?.text || '') : '';
}

function exportarLista() {
  if (!itens.length) { aviso('avisoPagina', `Nenhuma ${CFG.singular} na lista para exportar.`); return; }
  const num = v => (v === null || v === undefined ? '' : String(v).replace('.', ','));
  const filtros = [`Situação: ${textoDoSelect('fSituacao')}`];
  if ($('fDe').value || $('fAte').value) filtros.push(`Vencimento: ${dataBR($('fDe').value) || '...'} a ${dataBR($('fAte').value) || '...'}`);
  [['fConta', 'Conta'], ['fCategoria', 'Categoria'], ['fSub', 'Subcategoria']].forEach(([id, rot]) => {
    const t = textoDoSelect(id); if (t) filtros.push(`${rot}: ${t}`);
  });
  if ($('fBusca').value.trim()) filtros.push(`Documento: ${$('fBusca').value.trim()}`);

  const linhas = [[CFG.titulo], [filtros.join(' · ')]];
  if ($('infoLimite').textContent) linhas.push([$('infoLimite').textContent]);
  linhas.push([]);
  linhas.push(['Vencimento', 'Conta', 'Categoria', 'Subcategoria', 'Documento', 'Valor', 'Situação', CFG.dataQuitacao]);
  const ordenados = [...itens].sort((a, b) => (a.vencimento || '').localeCompare(b.vencimento || '') || a.id - b.id);
  let total = 0;
  ordenados.forEach(it => {
    total += Number(it.valor) || 0;
    linhas.push([dataBR(it.vencimento), it.conta, it.categoria, it.subcategoria, it.numeroDoc, num(it.valor),
      situacaoDe(it), it.quitada ? dataBR(it.dataQuitacao) : '']);
  });
  linhas.push(['TOTAL', '', '', '', `${ordenados.length} lançamento(s)`, num(Math.round(total * 100) / 100), '', '']);

  const csv = '\ufeff' + linhas.map(l => l.map(celulaCsv).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${TIPO}-${hojeISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function celula(texto, classe) {
  const td = document.createElement('td');
  td.textContent = texto;
  if (classe) td.className = classe;
  return td;
}

// Ícones dos botões de ação (traços simples, herdam a cor do botão)
const ICONES = {
  pagar: '<path d="M20 6 9 17l-5-5"/>',
  receber: '<path d="M20 6 9 17l-5-5"/>',
  editar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  replicar: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  excluir: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  estornar: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>'
};

// variante: pagar | editar | replicar | excluir | estornar. soIcone: botão redondo com o nome na dica
function botao(texto, variante, aoClicar, acao, soIcone = false) {
  const b = document.createElement('button');
  b.type = 'button';
  if (acao) b.dataset.perm = `${TIPO}.${acao}`;   // escondido sem permissão (guarda.js)
  b.className = `acao acao-${variante}` + (soIcone ? ' so-icone' : '');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICONES[variante] || '';   // texto fixo deste arquivo
  b.appendChild(svg);
  b.title = texto;                    // dica (também quando a tabela estreita esconde o texto)
  if (soIcone) {
    b.setAttribute('aria-label', texto);
  } else {
    const s = document.createElement('span');
    s.textContent = texto;
    b.appendChild(s);
  }
  b.addEventListener('click', aoClicar);
  return b;
}

function selo(texto, classe) {
  const s = document.createElement('span');
  s.className = `selo ${classe}`;
  s.textContent = texto;
  return s;
}

/* ------------------------------------------------ agrupar por coluna (agrupar.js) */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
               'outubro', 'novembro', 'dezembro'];
const situacaoDe = it => (it.quitada ? CFG.quitada : it.vencida ? 'Vencida' : 'Pendente');
let grupos = null;   // criado ao abrir a página

function criarAgrupamento() {
  grupos = window.gfAgrupar({
    chave: `gf.agrupar.${TIPO}`,
    faixa: $('faixaAgrupar'),
    cabecalho: $('cabecalhoTabela'),
    colunas: {
      mes: {
        titulo: 'Mês de vencimento',
        valor: it => (it.vencimento ? `${MESES[Number(it.vencimento.slice(5, 7)) - 1]} de ${it.vencimento.slice(0, 4)}` : ''),
        ordem: it => (it.vencimento || '').slice(0, 7),
        vazio: '(sem vencimento)'
      },
      conta: { titulo: 'Conta', valor: it => it.conta, vazio: '(sem conta)' },
      categoria: { titulo: 'Categoria', valor: it => it.categoria, vazio: '(sem categoria)' },
      subcategoria: { titulo: 'Subcategoria', valor: it => it.subcategoria, vazio: '(sem subcategoria)' },
      situacao: { titulo: 'Situação', valor: situacaoDe, ordem: it => (it.quitada ? 2 : it.vencida ? 0 : 1) }
    },
    aoMudar: () => { if (!mostrarTodasAoAgruparSituacao()) desenharTabela(); }
  });
  agrupandoSituacao = grupos.niveis().includes('situacao');
}

// Agrupar por Situação só faz sentido vendo todas as situações: com o filtro padrão (Pendentes) aparecia um
// grupo só. Ao passar a agrupar por Situação, o filtro vai para "Todas" (quem quiser, volta o filtro depois).
let agrupandoSituacao = false;
function mostrarTodasAoAgruparSituacao() {
  const agora = grupos.niveis().includes('situacao');
  const entrou = agora && !agrupandoSituacao;
  agrupandoSituacao = agora;
  if (!entrou || $('fSituacao').value === 'todas') return false;
  $('fSituacao').value = 'todas';
  atualizarRotulosData();
  carregar();
  return true;
}

// linha de título de um grupo: abre e fecha, com a quantidade e o total do grupo
function linhaGrupo(g) {
  const aberto = grupos.aberto(g.caminho);
  const tr = document.createElement('tr');
  tr.className = `linha-grupo nivel-${g.nivel}` + (aberto ? '' : ' fechado');
  const td = document.createElement('td');
  td.colSpan = 9;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'grupo-alternar';
  btn.setAttribute('aria-expanded', String(aberto));
  btn.style.setProperty('--nivel', g.nivel);
  const seta = document.createElement('span');
  seta.className = 'grupo-seta';
  seta.setAttribute('aria-hidden', 'true');
  const nome = document.createElement('span');
  nome.className = 'grupo-nome';
  const col = document.createElement('small');
  col.textContent = g.coluna;
  const rot = document.createElement('strong');
  rot.textContent = g.rotulo;
  nome.append(col, rot);
  const qtd = document.createElement('span');
  qtd.className = 'grupo-qtd';
  qtd.textContent = `${g.itens.length} ${g.itens.length === 1 ? CFG.singular : CFG.titulo.toLowerCase()}`;
  const vencidas = g.itens.filter(i => !i.quitada && i.vencida).length;
  const venc = document.createElement('span');
  venc.className = 'grupo-vencidas';
  venc.textContent = vencidas ? `${vencidas} vencida${vencidas > 1 ? 's' : ''}` : '';
  const total = document.createElement('span');
  total.className = 'grupo-total';
  total.textContent = BRL.format(g.itens.reduce((s, i) => s + i.valor, 0));
  btn.append(seta, nome, qtd, venc, total);
  btn.addEventListener('click', () => grupos.alternar(g.caminho));
  td.appendChild(btn);
  tr.appendChild(td);
  return tr;
}

function desenharGrupos(tbody, lista) {
  lista.forEach(g => {
    tbody.appendChild(linhaGrupo(g));
    if (!grupos.aberto(g.caminho)) return;
    if (g.filhos.length) desenharGrupos(tbody, g.filhos);
    else g.itens.forEach(it => tbody.appendChild(linhaItem(it)));
  });
}

function desenharTabela() {
  const tbody = $('tbody');
  tbody.replaceChildren();

  if (!itens.length) {
    const tr = document.createElement('tr');
    const td = celula(`Nenhuma ${CFG.singular} encontrada`, 'vazio-td');
    td.colSpan = 9;
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  if (grupos && grupos.ativo()) desenharGrupos(tbody, grupos.arvore(itens));
  else itens.forEach(it => tbody.appendChild(linhaItem(it)));
}

function linhaItem(it) {
    const tr = document.createElement('tr');

    const tdChk = document.createElement('td');
    tdChk.className = 'chk';
    tdChk.dataset.perm = `${TIPO}.editar`;   // seleção serve para quitar em lote
    if (!it.quitada) {
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = selecionados.has(it.id);
      chk.setAttribute('aria-label', 'Selecionar');
      chk.addEventListener('change', () => {
        if (chk.checked) selecionados.set(it.id, it.valor); else selecionados.delete(it.id);
        atualizarLote();
      });
      tdChk.appendChild(chk);
    }

    tr.append(
      tdChk,
      celula(dataBR(it.vencimento)),
      celula(it.conta),
      celula(it.categoria),
      celula(it.subcategoria),
      celula(it.numeroDoc),
      celula(BRL.format(it.valor), 'dir')
    );

    const tdSit = document.createElement('td');
    if (it.quitada) {
      tdSit.append(selo(`${CFG.quitada} em ${dataBR(it.dataQuitacao)}`, 'ok'));
    } else if (it.vencida) {
      tdSit.append(selo('Vencida', 'ruim'));
    } else {
      tdSit.append(selo('Pendente', 'neutro'));
    }
    tr.appendChild(tdSit);

    const tdAcoes = document.createElement('td');
    tdAcoes.className = 'dir acoes-linha';
    if (it.quitada) {
      tdAcoes.append(botao('Estornar', 'estornar', () => estornar(it), 'editar'));
    } else {
      tdAcoes.append(
        botao(CFG.quitar, 'pagar', () => abrirQuitar(it), 'editar'),
        botao('Editar', 'editar', () => abrirLanc(it), 'editar', true),
        botao('Replicar', 'replicar', () => abrirReplicar(it), 'incluir', true),
        botao('Excluir', 'excluir', () => excluir(it), 'excluir', true)
      );
    }
    tr.appendChild(tdAcoes);
    return tr;
}

/* ------------------------------------------------------ novo / editar */
let editando = null;

// Saldo atual da conta escolhida (soma do fluxo de caixa), atualizado ao abrir o formulário
function mostrarSaldoConta() {
  const el = $('lSaldo');
  const c = contas.find(x => String(x.idConta) === $('lConta').value);
  el.className = 'var';
  if (!c) { el.textContent = ''; return; }
  el.textContent = `Saldo atual da conta: ${BRL.format(c.saldo)}`;
  el.classList.add(c.saldo < 0 ? 'ruim' : 'bom');
}
$('lConta').addEventListener('change', mostrarSaldoConta);

async function atualizarSaldosContas() {
  try {
    contas = await api('/api/contas');
    mostrarSaldoConta();
  } catch { /* mantém o último saldo conhecido */ }
}

function abrirLanc(item) {
  editando = item ?? null;
  aviso('erroLanc', '');
  $('tituloLanc').textContent = item ? `Editar ${CFG.singular}` : CFG.novo;

  $('lConta').value = item ? item.idConta : ($('fConta').value || ($('lConta').options[0]?.value ?? ''));
  $('lCategoria').value = item ? item.idCategoria : ($('fCategoria').value || ($('lCategoria').options[0]?.value ?? ''));
  $('lSub').value = item ? item.idTipo : ($('lSub').options[0]?.value ?? '');
  $('lDoc').value = item ? item.numeroDoc : '';
  $('lValor').value = item ? item.valor : '';
  $('lVenc').value = item ? item.vencimento : hojeISO();

  // situação só na inclusão (para quitar um lançamento existente, use o botão Pagar/Receber da lista)
  $('campoSituacao').hidden = !!item;
  $('lSituacao').value = 'pendente';
  $('opPago').textContent = CFG.pago;
  const podeQuitar = window.gf ? gf.pode(TIPO, 'editar') : true;
  $('opPago').disabled = !podeQuitar;
  $('lSituacao').title = podeQuitar ? '' : `Sem permissão para lançar ${CFG.singular} já quitada`;
  atualizarSituacao();

  mostrarSaldoConta();
  atualizarSaldosContas();
  $('dlgLanc').showModal();
  $('lValor').focus();
}

function atualizarSituacao() {
  const pago = !editando && $('lSituacao').value === 'pago';
  const dica = $('dicaSituacao');
  dica.hidden = !pago;
  if (pago) {
    const v = $('lVenc').value;
    dica.textContent = CFG.dicaPago(v ? v.split('-').reverse().join('/') : 'data do vencimento');
  }
  $('btnSalvarLanc').textContent = pago ? CFG.salvarPago : 'Salvar';
}
$('lSituacao').addEventListener('change', atualizarSituacao);
$('lVenc').addEventListener('change', atualizarSituacao);

$('formLanc').addEventListener('submit', async e => {
  e.preventDefault();
  aviso('erroLanc', '');

  const corpo = {
    idConta: Number($('lConta').value) || null,
    idCategoria: Number($('lCategoria').value) || null,
    idTipo: Number($('lSub').value) || null,
    numeroDoc: $('lDoc').value.trim(),
    valor: $('lValor').value === '' ? null : Number($('lValor').value),
    vencimento: $('lVenc').value
  };
  if (!editando && $('lSituacao').value === 'pago') corpo.pago = true;

  if (!corpo.idConta) return aviso('erroLanc', 'Selecione uma conta.');
  if (!corpo.idCategoria) return aviso('erroLanc', 'Selecione uma categoria.');
  if (!corpo.idTipo) return aviso('erroLanc', 'Selecione uma subcategoria.');
  if (!corpo.valor || corpo.valor <= 0) return aviso('erroLanc', 'Informe o valor.');
  if (!corpo.vencimento) return aviso('erroLanc', 'Informe o vencimento.');

  $('btnSalvarLanc').disabled = true;
  try {
    const enviar = () => api(editando ? `${URL_BASE}/${editando.id}` : URL_BASE, {
      method: editando ? 'PUT' : 'POST',
      body: JSON.stringify(corpo)
    });
    try {
      await enviar();
    } catch (err) {
      // despesa já paga maior que o saldo da conta: pergunta antes de prosseguir (igual à quitação)
      if (err.codigo === 'saldo_insuficiente' && await confirmar({
        tipo: 'atencao', titulo: 'Saldo insuficiente', mensagem: err.message, ok: 'Lançar assim mesmo',
      })) {
        corpo.confirmarSaldoInsuficiente = true;
        await enviar();
      } else throw err;
    }
    $('dlgLanc').close();
    await carregar();
  } catch (err) {
    if (err.codigo !== 'saldo_insuficiente') aviso('erroLanc', err.message);
  } finally {
    $('btnSalvarLanc').disabled = false;
  }
});

/* ------------------------------------------------------- quitação em lote */
const LIMITE_LOTE = 500;

function totalSelecionado() {
  return [...selecionados.values()].reduce((soma, v) => soma + v, 0);
}

function selecionadasVisiveis() {
  return itens.filter(i => !i.quitada && selecionados.has(i.id)).length;
}

function atualizarLote() {
  const pendentes = itens.filter(i => !i.quitada);
  const visiveis = selecionadasVisiveis();
  const fora = selecionados.size - visiveis;

  $('barraLote').hidden = selecionados.size === 0;
  $('textoLote').textContent =
    `${selecionados.size} selecionada(s) · ${BRL.format(totalSelecionado())}` +
    (fora > 0 ? ` (${fora} fora do filtro atual)` : '');
  $('btnLote').textContent = `${CFG.quitar} selecionadas`;

  const todos = $('chkTodos');
  todos.disabled = pendentes.length === 0;
  todos.checked = pendentes.length > 0 && visiveis === pendentes.length;
  todos.indeterminate = visiveis > 0 && visiveis < pendentes.length;
}

// Marca/desmarca todas as pendentes que estão na tela (as selecionadas em outros filtros são preservadas)
function alternarTodos() {
  const marcar = $('chkTodos').checked;
  itens.filter(i => !i.quitada).forEach(i => {
    if (marcar) selecionados.set(i.id, i.valor); else selecionados.delete(i.id);
  });
  desenharTabela();
  atualizarLote();
}

function abrirLote() {
  if (!selecionados.size) return;
  aviso('erroLote', '');
  const fora = selecionados.size - selecionadasVisiveis();

  $('tituloLote').textContent = `${CFG.quitar} selecionadas`;
  $('lblLData').textContent = CFG.dataQuitacao + ' *';
  $('resumoLote').textContent =
    `${selecionados.size} lançamento(s), total de ${BRL.format(totalSelecionado())}.` +
    (fora > 0 ? ` ${fora} deles não aparecem no filtro atual.` : '');
  $('lData').value = hojeISO();
  $('dlgLote').showModal();
}

$('formLote').addEventListener('submit', async e => {
  e.preventDefault();
  aviso('erroLote', '');
  if (!$('lData').value) return aviso('erroLote', 'Informe a data.');

  const ids = [...selecionados.keys()];
  if (ids.length > LIMITE_LOTE)
    return aviso('erroLote', `Selecione no máximo ${LIMITE_LOTE} lançamentos por vez (há ${ids.length}).`);

  const dataTxt = $('lData').value.split('-').reverse().join('/');
  if (!await confirmar({
    titulo: `${CFG.quitar} ${ids.length} lançamento(s)?`,
    mensagem: `Na data de ${dataTxt}.`,
    destaque: BRL.format(totalSelecionado()),
    ok: CFG.quitar,
  })) return;

  $('btnConfirmarLote').disabled = true;
  try {
    const r = await api(`${URL_BASE}/lote/quitar`, {
      method: 'POST',
      body: JSON.stringify({ ids, data: $('lData').value })
    });
    $('dlgLote').close();
    selecionados.clear();
    await carregar();
    if (r.ignoradas > 0)
      await avisar({
        titulo: 'Quitação concluída',
        mensagem: `${r.quitadas} quitado(s) e ${r.ignoradas} ignorado(s), por já não estarem pendentes.`,
      });
  } catch (err) {
    aviso('erroLote', err.message);
  } finally {
    $('btnConfirmarLote').disabled = false;
  }
});

/* ---------------------------------------------------------------- excluir */
async function excluir(item) {
  if (!await confirmar({
    tipo: 'perigo', titulo: 'Excluir este lançamento?',
    mensagem: 'Ele sai da lista e do fluxo de caixa, e não dá para desfazer.',
    destaque: `${item.categoria ?? 'Lançamento'} · ${BRL.format(item.valor)}`, ok: 'Excluir',
  })) return;
  try {
    await api(`${URL_BASE}/${item.id}`, { method: 'DELETE' });
    await carregar();
  } catch (e) {
    aviso('avisoPagina', e.message);
  }
}

/* ------------------------------------------------------ quitar / estornar */
let quitando = null;

function abrirQuitar(item) {
  quitando = item;
  aviso('erroQuitar', '');
  $('tituloQuitar').textContent = `${CFG.quitar} ${CFG.singular}`;
  $('lblQData').textContent = CFG.dataQuitacao + ' *';
  $('resumoQuitar').textContent =
    `${item.categoria} · ${item.subcategoria} · vencimento ${dataBR(item.vencimento)}`;
  $('qData').value = hojeISO();
  $('qValor').value = item.valor;
  $('qConta').value = item.idConta;
  $('dlgQuitar').showModal();
}

async function enviarQuitacao(confirmarSaldo) {
  await api(`${URL_BASE}/${quitando.id}/quitar`, {
    method: 'POST',
    body: JSON.stringify({
      data: $('qData').value,
      valor: Number($('qValor').value),
      idConta: Number($('qConta').value),
      confirmarSaldoInsuficiente: confirmarSaldo
    })
  });
}

$('formQuitar').addEventListener('submit', async e => {
  e.preventDefault();
  aviso('erroQuitar', '');

  if (!$('qData').value) return aviso('erroQuitar', 'Informe a data.');
  if (!(Number($('qValor').value) > 0)) return aviso('erroQuitar', 'Valor não informado.');

  const valorFmt = BRL.format(Number($('qValor').value));
  if (!await confirmar({
    titulo: CFG.quitar === 'Pagar' ? 'Confirmar o pagamento?' : 'Confirmar o recebimento?',
    mensagem: `Na data de ${$('qData').value.split('-').reverse().join('/')}.`,
    destaque: valorFmt, ok: CFG.quitar,
  })) return;

  $('btnConfirmarQuitar').disabled = true;
  try {
    try {
      await enviarQuitacao(false);
    } catch (err) {
      // despesa maior que o saldo da conta: pergunta antes de prosseguir
      if (err.codigo === 'saldo_insuficiente' && await confirmar({
        tipo: 'atencao', titulo: 'Saldo insuficiente', mensagem: err.message, ok: `${CFG.quitar} assim mesmo`,
      })) await enviarQuitacao(true);
      else throw err;
    }
    $('dlgQuitar').close();
    await carregar();
  } catch (err) {
    if (err.codigo !== 'saldo_insuficiente') aviso('erroQuitar', err.message);
  } finally {
    $('btnConfirmarQuitar').disabled = false;
  }
});

async function estornar(item) {
  const acao = TIPO === 'despesas' ? 'do pagamento' : 'do recebimento';
  if (!await confirmar({
    tipo: 'atencao', titulo: `Estornar ${acao.replace('do ', 'o ')}?`,
    mensagem: 'O lançamento volta a ficar pendente e sai do fluxo de caixa.',
    destaque: BRL.format(item.valor), ok: 'Estornar',
  })) return;
  try {
    await api(`${URL_BASE}/${item.id}/estornar`, { method: 'POST' });
    await carregar();
  } catch (e) {
    aviso('avisoPagina', e.message);
  }
}

/* ---------------------------------------------------------------- replicar */
let replicando = null;

function abrirReplicar(item) {
  replicando = item;
  aviso('erroReplicar', '');
  $('resumoReplicar').textContent =
    `${item.categoria} · ${item.subcategoria} · ${BRL.format(item.valor)} · vencimento ${dataBR(item.vencimento)}`;
  $('rQtd').value = '';
  atualizarPrevia();
  $('dlgReplicar').showModal();
  $('rQtd').focus();
}

function atualizarPrevia() {
  const q = Number($('rQtd').value);
  if (!(q >= 1)) { $('previaReplicar').textContent = ''; return; }
  $('previaReplicar').textContent =
    `Serão criadas ${q} parcela(s), com vencimento todo mês. O lançamento atual vira a parcela 1/${q + 1}.`;
}
$('rQtd').addEventListener('input', atualizarPrevia);

$('formReplicar').addEventListener('submit', async e => {
  e.preventDefault();
  aviso('erroReplicar', '');
  const quantidade = Number($('rQtd').value);
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 120)
    return aviso('erroReplicar', 'Informe uma quantidade de 1 a 120.');

  $('btnConfirmarReplicar').disabled = true;
  try {
    await api(`${URL_BASE}/${replicando.id}/replicar`, {
      method: 'POST',
      body: JSON.stringify({ quantidade })
    });
    $('dlgReplicar').close();
    await carregar();
  } catch (err) {
    aviso('erroReplicar', err.message);
  } finally {
    $('btnConfirmarReplicar').disabled = false;
  }
});

/* -------------------------------------------------------------------- início */
document.querySelectorAll('[data-fechar]').forEach(b =>
  b.addEventListener('click', () => $(b.dataset.fechar).close()));

async function sair() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* segue */ }
  location.replace('/login.html');
}

document.addEventListener('DOMContentLoaded', async () => {
  document.title = `GeFinance – ${CFG.titulo}`;
  $('tituloPagina').textContent = CFG.titulo;
  $('tituloTotal').textContent = CFG.totalTitulo;
  $('btnNovo').textContent = CFG.novo;

  document.querySelectorAll('.nav a').forEach(a =>
    a.classList.toggle('ativo', a.getAttribute('href') === `/lancamentos.html?tipo=${TIPO}`));

  try {
    const eu = await api('/api/auth/me');
    $('nomeUsuario').textContent = eu.nome;
  } catch {
    return;   // api() já redirecionou para o login
  }
  $('btnSair').addEventListener('click', sair);

  try {
    await carregarAuxiliares();
  } catch (e) {
    aviso('avisoPagina', 'Não foi possível carregar contas e categorias: ' + e.message);
  }

  // a tela sempre abre sem agrupamento e com as pendentes: o agrupamento vale só enquanto a tela está aberta
  try { localStorage.removeItem(`gf.agrupar.${TIPO}`); } catch { /* sem armazenamento */ }
  criarAgrupamento();
  atualizarRotulosData();
  ['fSituacao', 'fDe', 'fAte', 'fConta', 'fCategoria', 'fSub'].forEach(id =>
    $(id).addEventListener('change', () => {
      if (id === 'fSituacao') atualizarRotulosData();
      carregar();
    }));

  $('btnExportar').addEventListener('click', exportarLista);
  $('btnLimpar').addEventListener('click', () => {
    $('fSituacao').value = 'pendentes';
    ['fDe', 'fAte', 'fConta', 'fCategoria', 'fSub', 'fBusca'].forEach(id => { $(id).value = ''; });
    atualizarRotulosData();
    carregar();
  });
  $('btnNovo').addEventListener('click', () => abrirLanc(null));
  let esperaBusca;
  $('fBusca').addEventListener('input', () => { clearTimeout(esperaBusca); esperaBusca = setTimeout(carregar, 350); });
  $('chkTodos').addEventListener('change', alternarTodos);
  $('btnLote').addEventListener('click', abrirLote);
  $('btnLimparSelecao').addEventListener('click', () => { selecionados.clear(); desenharTabela(); atualizarLote(); });

  carregar();

  // vindo do "+ Novo lançamento" do dashboard: já abre o formulário (e limpa o parâmetro do endereço)
  const q = new URLSearchParams(location.search);
  if (q.get('novo') === '1' && (!window.gf || (await gf.sessao, gf.pode(TIPO, 'incluir')))) {
    q.delete('novo');
    history.replaceState(null, '', `${location.pathname}?${q}`);
    abrirLanc(null);
  }
});
