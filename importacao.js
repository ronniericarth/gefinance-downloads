'use strict';

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const $ = id => document.getElementById(id);

/* ------------------------------------------------------------------ API */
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

const dataBR = iso => (iso ? iso.split('-').reverse().join('/') : '');

function mensagem(id, texto) {
  const el = $(id);
  el.textContent = texto;
  el.hidden = !texto;
}

/* ----------------------------------------------------------------- estado */
let contas = [];     // contas ativas (com saldo)
let linhas = [];     // { lanc, tr, chk, cat, sub }
let analise = null;
let opCats = [];
let opSubs = [];
const cacheCategorias = {};   // tipo -> { cats, subs }

// textos que mudam conforme o tipo escolhido
const TEXTOS = {
  despesas: {
    singular: 'despesa', plural: 'despesas', origem: 'débito', outro: 'crédito',
    dica: 'Só os débitos (saídas) do extrato viram despesas. Os créditos ficam de fora.',
    quitar: 'Quitar as despesas importadas (já lança a saída no fluxo de caixa, na data do extrato)',
    vazio: 'Este extrato não tem débitos (saídas) para importar como despesas.'
  },
  receitas: {
    singular: 'receita', plural: 'receitas', origem: 'crédito', outro: 'débito',
    dica: 'Só os créditos (entradas) do extrato viram receitas. Os débitos ficam de fora.',
    quitar: 'Quitar as receitas importadas (já lança a entrada no fluxo de caixa, na data do extrato)',
    vazio: 'Este extrato não tem créditos (entradas) para importar como receitas.'
  }
};

const tipoAtual = () => document.querySelector('input[name="tipoImp"]:checked').value;
const txt = () => TEXTOS[tipoAtual()];

async function carregarCategorias(tipo) {
  if (!cacheCategorias[tipo]) {
    const [cats, subs] = await Promise.all([
      api(`/api/cadastros/categorias-${tipo}`),
      api(`/api/cadastros/subcategorias-${tipo}`)
    ]);
    cacheCategorias[tipo] = { cats: cats.map(c => [c.id, c.nome]), subs: subs.map(s => [s.id, s.nome]) };
  }
  opCats = cacheCategorias[tipo].cats;
  opSubs = cacheCategorias[tipo].subs;
  $('bulkCat').value = $('bulkSub').value = '';   // outro tipo: não leva a escolha anterior
  preencher($('bulkCat'), opCats, 'Categoria…');
  preencher($('bulkSub'), opSubs, 'Subcategoria…');
}

function aplicarTextos() {
  const t = txt();
  $('dicaArquivo').textContent = t.dica;
  $('rotuloQuitar').textContent = t.quitar;
  $('textoImportar').textContent = `Importar ${t.plural} marcadas`;
}

async function analisar() {
  const arquivo = $('arquivo').files[0];
  mensagem('avisoPagina', '');
  $('areaImportacao').hidden = true;
  if (!arquivo) return;
  if (arquivo.size > 10 * 1024 * 1024) return mensagem('avisoPagina', 'Arquivo muito grande (máximo de 10 MB).');

  try {
    // o arquivo vai como corpo bruto (sem multipart). faturaForcada: escolha do usuário na caixa "Fatura de cartão"
    const f = faturaForcada === null ? '' : `&fatura=${faturaForcada}`;
    analise = await api(`/api/importacao/ofx/analisar?tipo=${tipoAtual()}${f}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: arquivo
    });
    montarTela();
  } catch (e) {
    mensagem('avisoPagina', e.message);
  }
}

let faturaForcada = null;   // null = o sistema detecta; true/false = escolhido na tela (vale para o arquivo atual)

let tipoAnterior = 'despesas';
async function trocarTipo() {
  const classificadas = linhas.some(l => l.cat.value || l.sub.value);
  if (!$('areaImportacao').hidden && classificadas &&
      !await confirmar({
        tipo: 'atencao', titulo: 'Trocar o tipo?',
        mensagem: 'As categorias que você já escolheu nesta tela serão descartadas.',
        ok: 'Trocar assim mesmo',
      })) {
    document.querySelector(`input[name="tipoImp"][value="${tipoAnterior}"]`).checked = true;
    return;
  }
  tipoAnterior = tipoAtual();
  try { localStorage.setItem('gf.ofxTipo', tipoAnterior); } catch { /* sem armazenamento */ }
  mensagem('okPagina', '');
  aplicarTextos();
  try {
    await carregarCategorias(tipoAnterior);
  } catch (e) {
    return mensagem('avisoPagina', 'Não foi possível carregar as categorias: ' + e.message);
  }
  if ($('arquivo').files[0]) await analisar();   // o mesmo arquivo, agora com o outro tipo
}
document.querySelectorAll('input[name="tipoImp"]').forEach(r => r.addEventListener('change', trocarTipo));

function preencher(select, itens, vazio) {
  const atual = select.value;
  select.replaceChildren();
  if (vazio) select.add(new Option(vazio, ''));
  // cadastro rápido direto no grid (só para quem pode incluir cadastros): logo no topo, à vista mesmo com listas longas
  const especie = select.dataset.especie;
  if (especie && podeCadastrar) {
    const op = new Option(especie === 'cat' ? '＋ Nova categoria…' : '＋ Nova subcategoria…', NOVO);
    op.className = 'op-novo';
    select.add(op);
  }
  itens.forEach(([v, t]) => select.add(new Option(t, v)));
  if (atual && atual !== NOVO && [...select.options].some(o => o.value === atual)) select.value = atual;
}

/* ------------------------------------- cadastro rápido de categoria/subcategoria */
const NOVO = '__novo__';
let podeCadastrar = false;
let selectNovo = null;        // o select que pediu o cadastro
let valorAntes = '';          // para voltar se cancelar

const semAcento = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

document.addEventListener('change', e => {
  const s = e.target;
  if (!s.matches?.('select[data-especie]')) return;
  // guarda a última escolha de verdade, para voltar a ela se o cadastro for cancelado
  if (s.value !== NOVO) { s.dataset.antes = s.value; return; }
  selectNovo = s;
  valorAntes = s.dataset.antes || '';
  const cat = s.dataset.especie === 'cat';
  const t = txt();
  $('tituloNovoCad').textContent = cat ? `Nova categoria de ${t.singular}` : `Nova subcategoria de ${t.singular}`;
  $('rotuloNovoCad').textContent = cat ? 'Nome da categoria' : 'Nome da subcategoria';
  $('nomeNovoCad').value = '';
  mensagem('erroNovoCad', '');
  $('dlgNovoCad').showModal();
  $('nomeNovoCad').focus();
});

$('dlgNovoCad').addEventListener('close', () => {
  // fechou sem cadastrar (Cancelar ou Esc): volta o que estava escolhido
  if (selectNovo && selectNovo.value === NOVO) selectNovo.value = valorAntes;
  selectNovo = null;
});
$('btnCancelarNovoCad').addEventListener('click', () => $('dlgNovoCad').close());

$('formNovoCad').addEventListener('submit', async ev => {
  ev.preventDefault();
  if (!selectNovo) return $('dlgNovoCad').close();
  const nome = $('nomeNovoCad').value.trim().replace(/\s+/g, ' ');
  if (!nome) return mensagem('erroNovoCad', 'Informe o nome.');
  if (nome.length > 100) return mensagem('erroNovoCad', 'O nome deve ter no máximo 100 caracteres.');

  const tipo = tipoAtual();
  const cat = selectNovo.dataset.especie === 'cat';
  const cache = cacheCategorias[tipo];
  const lista = cat ? cache.cats : cache.subs;

  // já existe com esse nome? usa o existente em vez de duplicar
  const igual = lista.find(([, n]) => semAcento(n) === semAcento(nome));
  if (igual) {
    selectNovo.value = String(igual[0]);
    selectNovo.dataset.antes = selectNovo.value;
    selectNovo.classList.remove('campo-erro');
    $('dlgNovoCad').close();
    mensagem('okPagina', `"${igual[1]}" já estava cadastrada e foi selecionada.`);
    return;
  }

  $('btnSalvarNovoCad').disabled = true;
  try {
    const novo = await api(`/api/cadastros/${cat ? 'categorias' : 'subcategorias'}-${tipo}`, {
      method: 'POST', body: JSON.stringify({ nome })
    });
    lista.push([novo.id, novo.nome]);
    lista.sort((a, b) => a[1].localeCompare(b[1], 'pt-BR', { sensitivity: 'base' }));
    if (cat) opCats = lista; else opSubs = lista;

    // atualiza todas as listas da tela (linhas e "Aplicar às marcadas"), mantendo o que já estava escolhido
    const alvo = selectNovo;
    document.querySelectorAll(`select[data-especie="${cat ? 'cat' : 'sub'}"]`).forEach(sel => {
      const vazio = sel.options[0]?.value === '' ? sel.options[0].text : null;
      if (sel === alvo) sel.value = '';
      preencher(sel, lista, vazio);
    });
    alvo.value = String(novo.id);
    alvo.dataset.antes = alvo.value;
    alvo.classList.remove('campo-erro');
    $('dlgNovoCad').close();
    mensagem('okPagina', `${cat ? 'Categoria' : 'Subcategoria'} "${novo.nome}" cadastrada.`);
  } catch (e) {
    mensagem('erroNovoCad', e.message);
  } finally {
    $('btnSalvarNovoCad').disabled = false;
  }
});

/* -------------------------------------------------------- arquivo OFX */
$('arquivo').addEventListener('change', () => {
  mensagem('okPagina', '');
  faturaForcada = null;
  $('filtroDe').value = $('filtroAte').value = '';   // arquivo novo: começa mostrando tudo
  analisar();
});

// fatura de cartão: o sinal dos valores muda (positivo = compra), então o arquivo é lido de novo
$('chkFatura').addEventListener('change', () => {
  faturaForcada = $('chkFatura').checked;
  analisar();
});
document.querySelectorAll('input[name="dataFatura"]').forEach(r => r.addEventListener('change', () => {
  if (r.checked && r.value === 'vencimento' && !$('dataVencimento').value) $('dataVencimento').focus();
}));
const usarVencimento = () =>
  !$('blocoFatura').hidden && $('chkFatura').checked &&
  document.querySelector('input[name="dataFatura"]:checked').value === 'vencimento';

function montarTela() {
  const a = analise;
  const periodo = a.dataInicial && a.dataFinal ? `${dataBR(a.dataInicial)} a ${dataBR(a.dataFinal)}` : 'não informado';
  const origem = a.fatura ? (tipoAtual() === 'despesas' ? 'compra' : 'pagamento/crédito') : txt().origem;
  const outro = a.fatura ? (tipoAtual() === 'despesas' ? 'pagamento/crédito' : 'compra') : txt().outro;
  $('infoExtrato').textContent =
    `${a.fatura ? 'Fatura' : 'Extrato'} ${a.formato || 'OFX'} · ` +
    (a.conta ? `Conta ${a.conta} · ` : '') + (a.agencia ? `Agência ${a.agencia} · ` : '') +
    `Período ${periodo} · ` +
    (a.saldoFinal != null ? `Saldo do extrato ${BRL.format(a.saldoFinal)} · ` : '') +
    (a.vencimento ? `Vencimento ${dataBR(a.vencimento)} · ` : '') +
    `${a.lancamentos.length} ${origem}(s)` +
    (a.ignorados ? ` · ${a.ignorados} ${outro}(s) fora desta importação` : '') +
    (a.avisos?.length ? ' · ' + a.avisos.join(' · ') : '');

  // fatura de cartão (só CSV/PDF: o OFX já informa o tipo de cada lançamento)
  const ehOfx = (a.formato || 'OFX') === 'OFX';
  $('blocoFatura').hidden = ehOfx;
  $('chkFatura').checked = !!a.fatura;
  $('opcoesDataFatura').hidden = !a.fatura;
  if (a.fatura && a.vencimento && !$('dataVencimento').value) $('dataVencimento').value = a.vencimento;
  if (a.fatura && faturaForcada === null) $('chkQuitar').checked = false;   // compras do cartão: quitadas ao pagar a fatura

  preencher($('selConta'), contas.map(c => [c.id, `${c.numero} / ${c.nome}`]), 'Selecione…');
  if (a.contaSugerida) $('selConta').value = a.contaSugerida;
  mostrarSaldos();

  desenharTabela();
  $('areaImportacao').hidden = false;
  mensagem('erroImportar', '');
}

function mostrarSaldos() {
  const c = contas.find(x => String(x.id) === $('selConta').value);
  $('infoSaldos').textContent = c
    ? `Saldo no sistema: ${BRL.format(c.saldo)}` + (analise.saldoFinal != null ? ` · saldo no extrato: ${BRL.format(analise.saldoFinal)}` : '')
    : '';
}
$('selConta').addEventListener('change', mostrarSaldos);

/* ---------------------------------------------------------------- tabela */
function celula(texto, classe) {
  const td = document.createElement('td');
  td.textContent = texto;
  if (classe) td.className = classe;
  return td;
}

function criarSelect(opcoes, vazio, especie) {
  const s = document.createElement('select');
  if (especie) s.dataset.especie = especie;
  preencher(s, opcoes, vazio);
  return s;
}

function desenharTabela() {
  const tbody = $('tbody');
  tbody.replaceChildren();
  linhas = [];

  if (!analise.lancamentos.length) {
    const tr = document.createElement('tr');
    const td = celula(txt().vazio, 'vazio-td');
    td.colSpan = 7;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  analise.lancamentos.forEach(l => {
    const tr = document.createElement('tr');
    const tdChk = document.createElement('td');
    tdChk.className = 'chk';

    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.setAttribute('aria-label', 'Importar este lançamento');
    chk.checked = !l.jaImportado;
    chk.disabled = l.jaImportado;
    chk.addEventListener('change', atualizarResumo);
    tdChk.appendChild(chk);

    const cat = criarSelect(opCats, 'Categoria…', 'cat');
    const sub = criarSelect(opSubs, 'Subcategoria…', 'sub');
    cat.disabled = sub.disabled = l.jaImportado;

    const tdCat = document.createElement('td'); tdCat.appendChild(cat);
    const tdSub = document.createElement('td'); tdSub.appendChild(sub);

    const tdSit = document.createElement('td');
    const selo = document.createElement('span');
    selo.className = 'selo ' + (l.jaImportado ? 'neutro' : 'ok');
    selo.textContent = l.jaImportado ? 'Já importado' : 'Novo';
    tdSit.appendChild(selo);

    tr.append(tdChk, celula(dataBR(l.data)), celula(l.historico), celula(BRL.format(l.valor), 'dir'), tdCat, tdSub, tdSit);
    if (l.jaImportado) tr.classList.add('linha-dup');
    tbody.appendChild(tr);
    linhas.push({ lanc: l, tr, chk, cat, sub });
  });

  aplicarFiltro();   // mantém o período escolhido (ex.: ao trocar o tipo, o arquivo é lido de novo)
}

/* ------------------------------------------------- filtro de período */
// Esconde as linhas fora do período; marcação e categorias de cada linha são mantidas.
// Só as linhas visíveis entram em "marcar todos", "aplicar às marcadas" e na importação.
function noPeriodo(l) {
  const d = (l.lanc.data || '').slice(0, 10);
  const de = $('filtroDe').value, ate = $('filtroAte').value;
  return (!de || d >= de) && (!ate || d <= ate);
}
const visiveis = () => linhas.filter(l => !l.tr.hidden);

function aplicarFiltro() {
  const de = $('filtroDe').value, ate = $('filtroAte').value;
  const invertido = de && ate && de > ate;
  linhas.forEach(l => { l.tr.hidden = !invertido && !noPeriodo(l); });
  const ativo = !!(de || ate);
  $('btnLimparFiltro').hidden = !ativo;
  $('infoFiltro').textContent = invertido
    ? 'A data inicial é maior que a final.'
    : ativo ? `${visiveis().length} de ${linhas.length} lançamento(s) no período` : '';
  let vazio = $('tbody').querySelector('tr.sem-resultado');
  if (ativo && linhas.length && !visiveis().length) {
    if (!vazio) {
      vazio = document.createElement('tr');
      vazio.className = 'sem-resultado';
      const td = celula('Nenhum lançamento neste período.', 'vazio-td');
      td.colSpan = 7;
      vazio.appendChild(td);
      $('tbody').appendChild(vazio);
    }
  } else if (vazio) vazio.remove();
  atualizarResumo();
}
['filtroDe', 'filtroAte'].forEach(id => $(id).addEventListener('change', aplicarFiltro));
$('btnLimparFiltro').addEventListener('click', () => {
  $('filtroDe').value = $('filtroAte').value = '';
  aplicarFiltro();
});

function marcadas() {
  return visiveis().filter(l => l.chk.checked && !l.lanc.jaImportado);
}

function atualizarResumo() {
  const m = marcadas();
  const total = m.reduce((s, l) => s + l.lanc.valor, 0);
  const filtrado = $('filtroDe').value || $('filtroAte').value;
  $('resumoMarcadas').textContent = `${m.length} marcada(s)${filtrado ? ' no período' : ''} · ${BRL.format(total)}`;

  const habilitadas = visiveis().filter(l => !l.lanc.jaImportado);
  const todos = $('chkTodos');
  todos.disabled = habilitadas.length === 0;
  todos.checked = habilitadas.length > 0 && m.length === habilitadas.length;
  todos.indeterminate = m.length > 0 && m.length < habilitadas.length;
}

$('chkTodos').addEventListener('change', () => {
  const marcar = $('chkTodos').checked;
  visiveis().forEach(l => { if (!l.lanc.jaImportado) l.chk.checked = marcar; });
  atualizarResumo();
});

// aplica categoria/subcategoria escolhidas em todas as linhas marcadas
$('btnAplicar').addEventListener('click', () => {
  const cat = $('bulkCat').value;
  const sub = $('bulkSub').value;
  if (!cat && !sub) return mensagem('erroImportar', 'Escolha uma categoria e/ou subcategoria para aplicar.');
  mensagem('erroImportar', '');
  marcadas().forEach(l => {
    if (cat) { l.cat.value = cat; l.cat.dataset.antes = cat; }
    if (sub) { l.sub.value = sub; l.sub.dataset.antes = sub; }
    l.cat.classList.remove('campo-erro');
    l.sub.classList.remove('campo-erro');
  });
});

/* ------------------------------------------------------------- importar */
$('btnImportar').addEventListener('click', async () => {
  mensagem('erroImportar', '');
  mensagem('okPagina', '');

  const conta = Number($('selConta').value) || null;
  if (!conta) return mensagem('erroImportar', 'Selecione a conta de destino.');

  const m = marcadas();
  if (!m.length) return mensagem('erroImportar', 'Nenhum lançamento marcado.');

  let faltando = 0;
  m.forEach(l => {
    const semCat = !l.cat.value;
    const semSub = !l.sub.value;
    l.cat.classList.toggle('campo-erro', semCat);
    l.sub.classList.toggle('campo-erro', semSub);
    if (semCat || semSub) faltando++;
  });
  if (faltando) {
    return mensagem('erroImportar',
      `Defina categoria e subcategoria nas ${faltando} linha(s) destacadas (ou desmarque-as).`);
  }

  const vencimento = usarVencimento() ? $('dataVencimento').value : null;
  if (usarVencimento() && !vencimento) return mensagem('erroImportar', 'Informe a data de vencimento da fatura (ou escolha a data de cada compra).');

  const quitar = $('chkQuitar').checked;
  const total = m.reduce((s, l) => s + l.lanc.valor, 0);
  const nomeConta = $('selConta').selectedOptions[0].textContent;
  const t = txt();
  if (!await confirmar({
    titulo: `Importar ${m.length} ${t.singular}(s)?`,
    mensagem: `Vão para a conta "${nomeConta}".`,
    destaque: BRL.format(total),
    detalhe: quitar ? 'Serão quitadas e já entram no fluxo de caixa.' : 'Ficarão pendentes, para quitar depois.',
    ok: 'Importar',
  })) return;

  $('btnImportar').disabled = true;
  try {
    const r = await api('/api/importacao/ofx/confirmar', {
      method: 'POST',
      body: JSON.stringify({
        tipo: tipoAtual(),
        idConta: conta,
        quitar,
        itens: m.map(l => ({
          idOfx: l.lanc.idOfx,
          data: vencimento || l.lanc.data,
          historico: vencimento && vencimento !== l.lanc.data ? `${l.lanc.historico} (compra em ${dataBR(l.lanc.data)})` : l.lanc.historico,
          valor: l.lanc.valor,
          idCategoria: Number(l.cat.value),
          idTipo: Number(l.sub.value)
        }))
      })
    });

    mensagem('okPagina',
      `${r.importadas} ${t.singular}(s) importada(s)` + (r.quitadas ? ` e quitada(s)` : '') +
      (r.duplicadas ? `. ${r.duplicadas} já existia(m) e foi(ram) ignorada(s)` : '') + '.');

    $('areaImportacao').hidden = true;
    $('arquivo').value = '';
    $('dataVencimento').value = '';
    faturaForcada = null;
    await carregarContas();   // saldos atualizados
  } catch (e) {
    mensagem('erroImportar', e.message);
  } finally {
    $('btnImportar').disabled = false;
  }
});

/* -------------------------------------------------------------------- início */
async function carregarContas() {
  const todas = await api('/api/gestao-contas');
  contas = todas.filter(c => c.ativa);
}

async function sair() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* segue */ }
  location.replace('/login.html');
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const eu = await api('/api/auth/me');
    $('nomeUsuario').textContent = eu.nome;
  } catch {
    return;   // api() já redirecionou para o login
  }
  $('btnSair').addEventListener('click', sair);

  // só os tipos em que o usuário pode incluir
  await gf.sessao;
  podeCadastrar = gf.pode('cadastros', 'incluir');
  const radio = t => document.querySelector(`input[name="tipoImp"][value="${t}"]`);
  ['despesas', 'receitas'].forEach(t => {
    const ok = gf.pode(t, 'incluir');
    radio(t).disabled = !ok;
    radio(t).closest('label').classList.toggle('desabilitada', !ok);
    if (!ok) radio(t).closest('label').title = `Sem permissão para incluir ${t}`;
  });

  // lembra o último tipo usado neste navegador
  let salvo = null;
  try { salvo = localStorage.getItem('gf.ofxTipo'); } catch { /* sem armazenamento */ }
  if (salvo === 'receitas' && !radio('receitas').disabled) radio('receitas').checked = true;
  if (radio('despesas').disabled && !radio('receitas').disabled) radio('receitas').checked = true;
  if (radio('despesas').disabled && radio('receitas').disabled) {
    $('arquivo').disabled = true;
    mensagem('avisoPagina', 'Seu usuário não pode incluir despesas nem receitas, então não há o que importar. Fale com o administrador.');
  }
  tipoAnterior = tipoAtual();
  aplicarTextos();

  try {
    await Promise.all([carregarCategorias(tipoAnterior), carregarContas()]);
  } catch (e) {
    mensagem('avisoPagina', 'Não foi possível carregar contas e categorias: ' + e.message);
  }
});
