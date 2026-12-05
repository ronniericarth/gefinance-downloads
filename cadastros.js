'use strict';

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const $ = id => document.getElementById(id);

/* ------------------------------------------------------------------ API */
async function lerErro(r) {
  const texto = await r.text();
  try {
    const j = JSON.parse(texto);
    if (typeof j === 'string') return j;
    if (j?.erro) return j.erro;
    if (j?.title) return j.title;
  } catch { /* não era JSON */ }
  return texto || r.statusText;
}

async function api(url, opcoes = {}) {
  const r = await fetch(url, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', ...(opcoes.headers ?? {}) }
  });
  if (r.status === 401) {
    location.replace('/login.html');
    throw new Error('Sessão expirada. Faça login novamente.');
  }
  if (!r.ok) throw new Error(await lerErro(r));
  return r.status === 204 ? null : r.json();
}

/* ------------------------------------------------- definição dos cadastros */
const PCT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// faixa de cor pelo tamanho do percentual: quanto maior, mais forte
function faixaPercentual(p) {
  if (p >= 50) return 'muito-alto';
  if (p >= 25) return 'alto';
  if (p >= 10) return 'medio';
  return 'baixo';
}

function barraPercentual(td, item) {
  const p = item.percentual;
  if (p == null) {
    td.textContent = '–';
    td.title = item.ativa ? 'Saldo zerado ou negativo: fica fora do total disponível' : 'Conta inativa: fica fora do total disponível';
    td.classList.add('perc-fora');
    return;
  }
  const barra = document.createElement('span');
  barra.className = 'barra-perc ' + faixaPercentual(p);
  const preenchida = document.createElement('i');
  preenchida.style.width = Math.max(p, 1.5).toFixed(2) + '%';
  barra.appendChild(preenchida);
  const texto = document.createElement('span');
  texto.className = 'texto-perc';
  texto.textContent = PCT.format(p) + '%';
  td.title = `${PCT.format(p)}% do total disponível nas contas ativas`;
  td.append(barra, texto);
}

const simNao = v => (v ? 'Sim' : 'Não');
const textoAgencia = a => (a.descricao ? `${a.descricao} (${a.numero})` : a.numero);

const cadastroSimples = (titulo, url, rotulo, trocar, item) => ({
  titulo,
  item,     // [título ao incluir, título ao editar]
  url,
  trocar,   // endpoint que move todos os lançamentos para outro item (opcional)
  colunas: [['nome', rotulo]],
  campos: [{ nome: 'nome', rotulo, tipo: 'text', obrigatorio: true, max: 100 }]
});

const ENTIDADES = {
  contas: {
    titulo: 'Contas',
    item: ['Nova conta', 'Editar conta'],
    url: '/api/gestao-contas',
    colunas: [
      ['nome', 'Nome'],
      ['numero', 'Número'],
      ['agencia', 'Agência'],
      ['saldo', 'Saldo atual', v => BRL.format(v), 'dir'],
      ['percentual', '% do total disponível', null, 'col-perc', barraPercentual],
      ['ativa', 'Ativa', simNao]
    ],
    filtroAtivas: true,
    // % de cada saldo sobre o total disponível (soma dos saldos positivos das contas ativas)
    preparar: lista => {
      const total = lista.reduce((s, c) => s + (c.ativa && c.saldo > 0 ? c.saldo : 0), 0);
      lista.forEach(c => { c.percentual = total > 0 && c.ativa && c.saldo > 0 ? c.saldo / total * 100 : null; });
      return total;
    },
    campos: [
      { nome: 'nome', rotulo: 'Nome', tipo: 'text', obrigatorio: true, max: 100 },
      { nome: 'numero', rotulo: 'Número da conta', tipo: 'text', obrigatorio: true, max: 30, meia: true },
      {
        nome: 'idAgencia', rotulo: 'Agência', tipo: 'select', obrigatorio: true, meia: true,
        opcoes: async () => (await api('/api/agencias')).map(a => [a.id, textoAgencia(a)]),
        rapido: 'agencias',   // botão "+" ao lado: cadastra a agência sem sair do formulário da conta
        vazio: 'Nenhuma agência cadastrada ainda: clique em + para cadastrar.'
      },
      { nome: 'saldoInicial', rotulo: 'Saldo inicial', tipo: 'number', moeda: 'sinal', obrigatorio: true, soNovo: true, meia: true },
      { nome: 'dataSaldo', rotulo: 'Data do saldo inicial', tipo: 'date', obrigatorio: true, soNovo: true, padrao: 'hoje', meia: true },
      { nome: 'ativa', rotulo: 'Conta ativa', tipo: 'checkbox', soEdicao: true }
    ]
  },

  agencias: {
    titulo: 'Agências',
    item: ['Nova agência', 'Editar agência'],
    singular: 'nova agência',
    textoOpcao: textoAgencia,
    url: '/api/agencias',
    colunas: [['numero', 'Número'], ['descricao', 'Descrição'], ['telefone', 'Telefone']],
    campos: [
      { nome: 'numero', rotulo: 'Número da agência', tipo: 'text', obrigatorio: true, max: 30, meia: true },
      { nome: 'descricao', rotulo: 'Descrição', tipo: 'text', obrigatorio: true, max: 100 },
      { nome: 'telefone', rotulo: 'Telefone', tipo: 'text', max: 14, meia: true }
    ]
  },

  'categorias-despesas': cadastroSimples('Categorias de despesas', '/api/cadastros/categorias-despesas', 'Nome da categoria', '/api/lancamentos/despesas/trocar-categoria', ['Nova categoria de despesa', 'Editar categoria de despesa']),
  'subcategorias-despesas': cadastroSimples('Subcategorias de despesas', '/api/cadastros/subcategorias-despesas', 'Nome da subcategoria', '/api/lancamentos/despesas/trocar-subcategoria', ['Nova subcategoria de despesa', 'Editar subcategoria de despesa']),
  'categorias-receitas': cadastroSimples('Categorias de receitas', '/api/cadastros/categorias-receitas', 'Nome da categoria', '/api/lancamentos/receitas/trocar-categoria', ['Nova categoria de receita', 'Editar categoria de receita']),
  'subcategorias-receitas': cadastroSimples('Subcategorias de receitas', '/api/cadastros/subcategorias-receitas', 'Nome da subcategoria', '/api/lancamentos/receitas/trocar-subcategoria', ['Nova subcategoria de receita', 'Editar subcategoria de receita']),

  usuarios: {
    titulo: 'Usuários',
    item: ['Novo usuário', 'Editar usuário'],
    soAdmin: true,
    url: '/api/usuarios',
    colunas: [
      ['nome', 'Nome'],
      ['usuario', 'Login'],
      ['email', 'E-mail'],
      ['ativo', 'Ativo', simNao],
      ['admin', 'Administrador', simNao]
    ],
    // botão extra por linha: gera e envia nova senha temporária
    acoesExtra: [{
      rotulo: 'Permissões',
      dica: 'O que este usuário pode ver, incluir, alterar e excluir',
      abrir: item => abrirPermissoes(item)
    }, {
      rotulo: 'Senha temporária',
      dica: 'Gera uma senha temporária e envia para o e-mail do usuário',
      url: item => `/api/usuarios/${item.id}/senha-temporaria`,
      confirmar: item => `Enviar uma nova senha temporária para ${item.email || 'o e-mail deste usuário'}?`
    }],
    campos: [
      { nome: 'nome', rotulo: 'Nome', tipo: 'text', obrigatorio: true, max: 100 },
      { nome: 'usuario', rotulo: 'Login', tipo: 'text', obrigatorio: true, max: 50, meia: true },
      { nome: 'documento', rotulo: 'Documento (CPF)', tipo: 'text', max: 15, meia: true },
      { nome: 'email', rotulo: 'E-mail', tipo: 'email', max: 120 },
      { nome: 'senha', rotulo: 'Senha (opcional — vazia, o sistema envia uma temporária por e-mail)', tipo: 'password', max: 100, dicaNovo: true },
      { nome: 'ativo', rotulo: 'Ativo', tipo: 'checkbox', padrao: true },
      { nome: 'admin', rotulo: 'Administrador (acesso total; gerencia usuários e permissões)', tipo: 'checkbox' }
    ]
  }
};

/* ------------------------------------------------------------------ estado */
let chaveAtual = null;
let entidade = null;
let itens = [];
let totalDisponivel = null;   // contas: soma dos saldos positivos das contas ativas
let editando = null;

/* ------------------------------------------------------------------- menu */
// Visual do menu: grupo, nome curto, descrição, ícone (traços simples) e cor de cada cadastro
const ICONES_CAD = {
  carteira: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path d="M21 12h-5a2 2 0 0 0 0 4h5Z"/><path d="M3 7h16"/>',
  banco: '<path d="M3 21h18"/><path d="M5 21V11"/><path d="M10 21V11"/><path d="M14 21V11"/><path d="M19 21V11"/><path d="M12 3 3 8v1h18V8Z"/>',
  etiqueta: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8Z"/><circle cx="7" cy="7" r="1.6"/>',
  arvore: '<path d="M21 6H9"/><path d="M21 12h-8"/><path d="M21 18h-8"/><path d="M4 4v10a2 2 0 0 0 2 2h3"/><path d="M4 8a2 2 0 0 0 2 2h3"/>',
  usuarios: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  mais: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  editar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trocar: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  excluir: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  chave: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>'
};

// Botão de ação da linha no mesmo estilo das listas de lançamentos (pílula colorida com ícone)
// Com muitas ações na linha (ex.: usuários), o botão fica redondo só com o ícone e o nome vai para a dica.
function estiloAcao(b, variante, icone) {
  const texto = b.textContent;
  const soIcone = (entidade?.acoesExtra?.length ?? 0) > 0;
  b.className = `acao acao-fixa acao-${variante}` + (soIcone ? ' so-icone' : '');
  b.replaceChildren(iconeCad(icone));
  if (soIcone) {
    b.setAttribute('aria-label', texto);
    if (!b.title) b.title = texto;
    else b.title = `${texto}: ${b.title}`;
  } else {
    const s = document.createElement('span');
    s.textContent = texto;
    b.appendChild(s);
  }
  return b;
}

const VISUAL = {
  contas:                   { grupo: 'Bancos',   nome: 'Contas',        dica: 'Contas bancárias e saldos',   icone: 'carteira', cor: 'azul' },
  agencias:                 { grupo: 'Bancos',   nome: 'Agências',      dica: 'Agências das contas',         icone: 'banco',    cor: 'indigo' },
  'categorias-despesas':    { grupo: 'Despesas', nome: 'Categorias',    dica: 'Como agrupar os gastos',      icone: 'etiqueta', cor: 'vermelho' },
  'subcategorias-despesas': { grupo: 'Despesas', nome: 'Subcategorias', dica: 'Detalhe de cada gasto',       icone: 'arvore',   cor: 'laranja' },
  'categorias-receitas':    { grupo: 'Receitas', nome: 'Categorias',    dica: 'Como agrupar as entradas',    icone: 'etiqueta', cor: 'verde' },
  'subcategorias-receitas': { grupo: 'Receitas', nome: 'Subcategorias', dica: 'Detalhe de cada entrada',     icone: 'arvore',   cor: 'teal' },
  usuarios:                 { grupo: 'Acesso',   nome: 'Usuários',      dica: 'Logins e permissões',         icone: 'usuarios', cor: 'roxo' }
};

function iconeCad(nome, classe) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (classe) svg.setAttribute('class', classe);
  svg.innerHTML = ICONES_CAD[nome] || '';   // texto fixo deste arquivo
  return svg;
}

function blocoIcone(v, classe = 'icone-cad') {
  const s = document.createElement('span');
  s.className = `${classe} cor-${v.cor}`;
  s.appendChild(iconeCad(v.icone));
  return s;
}

function montarMenu(ehAdmin) {
  const menu = $('menu');
  menu.replaceChildren();
  let grupoAtual = null;
  Object.entries(ENTIDADES).forEach(([chave, e]) => {
    if (e.soAdmin && !ehAdmin) return;
    const v = VISUAL[chave] || { grupo: '', nome: e.titulo, dica: '', icone: 'etiqueta', cor: 'azul' };

    if (v.grupo && v.grupo !== grupoAtual) {
      grupoAtual = v.grupo;
      const t = document.createElement('div');
      t.className = 'menu-cad-grupo';
      t.textContent = v.grupo;
      menu.appendChild(t);
    }

    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item-cad';
    b.dataset.chave = chave;
    b.title = e.titulo;
    const textos = document.createElement('span');
    textos.className = 'textos-cad';
    const nome = document.createElement('span');
    nome.className = 'nome-cad';
    nome.textContent = v.nome;
    const dica = document.createElement('small');
    dica.textContent = v.dica;
    textos.append(nome, dica);
    b.append(blocoIcone(v), textos);
    b.addEventListener('click', () => selecionar(chave));
    menu.appendChild(b);
  });

  // Acesso › Minha senha: todo usuário que abre os cadastros troca a própria senha por aqui
  if (grupoAtual !== 'Acesso') {
    const t = document.createElement('div');
    t.className = 'menu-cad-grupo';
    t.textContent = 'Acesso';
    menu.appendChild(t);
  }
  const vs = { nome: 'Minha senha', dica: 'Trocar a sua senha', icone: 'chave', cor: 'laranja' };
  const bs = document.createElement('button');
  bs.type = 'button';
  bs.className = 'item-cad';
  bs.title = 'Trocar a minha senha';
  const ts = document.createElement('span');
  ts.className = 'textos-cad';
  const ns = document.createElement('span');
  ns.className = 'nome-cad';
  ns.textContent = vs.nome;
  const ds = document.createElement('small');
  ds.textContent = vs.dica;
  ts.append(ns, ds);
  bs.append(blocoIcone(vs), ts);
  bs.addEventListener('click', abrirSenha);
  menu.appendChild(bs);
}

/* ---------------------------------------------------------- minha senha */
function abrirSenha() {
  $('formSenha').reset();
  ['erroSenha', 'okSenha'].forEach(id => { $(id).hidden = true; });
  $('dlgSenha').showModal();
  $('sAtual').focus();
}

function avisoSenha(id, texto) {
  $(id).textContent = texto;
  $(id).hidden = !texto;
}

async function salvarSenha(ev) {
  ev.preventDefault();
  avisoSenha('erroSenha', '');
  avisoSenha('okSenha', '');
  const atual = $('sAtual').value, nova = $('sNova').value, conf = $('sConf').value;
  if (!atual || !nova) return avisoSenha('erroSenha', 'Preencha a senha atual e a nova senha.');
  if (nova.length < 8) return avisoSenha('erroSenha', 'A nova senha deve ter pelo menos 8 caracteres.');
  if (nova !== conf) return avisoSenha('erroSenha', 'A confirmação não confere com a nova senha.');
  if (nova === atual) return avisoSenha('erroSenha', 'A nova senha deve ser diferente da atual.');

  $('btnSalvarSenha').disabled = true;
  try {
    // chamada própria: senha atual errada responde 401 e não pode mandar para o login
    const r = await fetch('/api/auth/senha', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senhaAtual: atual, novaSenha: nova })
    });
    if (!r.ok) {
      const texto = await r.text();
      let msg = texto || r.statusText;
      try { const j = JSON.parse(texto); msg = typeof j === 'string' ? j : (j?.erro || j?.title || msg); } catch { /* texto */ }
      throw new Error(msg);
    }
    $('formSenha').reset();
    avisoSenha('okSenha', 'Senha alterada com sucesso.');
  } catch (e) {
    avisoSenha('erroSenha', e.message);
  } finally {
    $('btnSalvarSenha').disabled = false;
  }
}

async function selecionar(chave) {
  chaveAtual = chave;
  entidade = ENTIDADES[chave];
  document.querySelectorAll('#menu button').forEach(b =>
    b.classList.toggle('ativo', b.dataset.chave === chave));
  const v = VISUAL[chave];
  const titulo = $('tituloPainel');
  titulo.replaceChildren();
  if (v) titulo.appendChild(blocoIcone(v, 'icone-cad grande'));
  const txt = document.createElement('span');
  txt.textContent = entidade.titulo;
  titulo.appendChild(txt);
  avisoPainel('');
  $('pesquisa').value = '';
  $('soAtivas').checked = false;
  $('rotSoAtivas').hidden = !entidade.filtroAtivas;
  await carregar();
}

/* ------------------------------------------------- pesquisa e "somente ativas" */
const semAcento = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// texto que a linha mostra, coluna a coluna (é nele que a pesquisa procura)
function textoDaLinha(item) {
  return semAcento(entidade.colunas.map(([campo, , formatar]) => {
    const v = item[campo];
    if (v == null || campo === 'percentual') return '';
    return formatar ? formatar(v) : String(v);
  }).join(' '));
}

function itensVisiveis() {
  const termos = semAcento($('pesquisa').value).split(/\s+/).filter(Boolean);
  const soAtivas = entidade.filtroAtivas && $('soAtivas').checked;
  return itens.filter(item => {
    if (soAtivas && !item.ativa) return false;
    if (!termos.length) return true;
    const texto = textoDaLinha(item);
    return termos.every(t => texto.includes(t));
  });
}

function avisoPainel(texto, ok = false) {
  const el = $('avisoPainel');
  el.className = ok ? 'aviso ok' : 'aviso';
  el.textContent = texto;
  el.hidden = !texto;
}

/* ----------------------------------------------------------------- tabela */
async function carregar() {
  try {
    itens = await api(entidade.url);
    totalDisponivel = entidade.preparar ? entidade.preparar(itens) : null;
    desenharTabela();
  } catch (e) {
    avisoPainel(e.message);
  }
}

function desenharTabela() {
  const thead = $('thead');
  const tbody = $('tbody');
  thead.replaceChildren();
  tbody.replaceChildren();

  const trh = document.createElement('tr');
  entidade.colunas.forEach(([campo, rotulo, , classe]) => {
    const th = document.createElement('th');
    th.textContent = rotulo;
    if (classe) th.className = classe;
    if (campo === 'percentual' && totalDisponivel != null) th.title = `Total disponível: ${BRL.format(totalDisponivel)}`;
    trh.appendChild(th);
  });
  const thAcoes = document.createElement('th');
  thAcoes.className = 'dir';
  thAcoes.textContent = 'Ações';
  trh.appendChild(thAcoes);
  thead.appendChild(trh);

  const lista = itensVisiveis();
  if (!lista.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = entidade.colunas.length + 1;
    td.className = 'vazio-td';
    td.textContent = !itens.length ? 'Nenhum registro cadastrado'
      : $('pesquisa').value.trim() ? 'Nenhum cadastro encontrado para esta pesquisa'
      : 'Nenhuma conta ativa cadastrada';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  lista.forEach(item => {
    const tr = document.createElement('tr');

    entidade.colunas.forEach(([campo, , formatar, classe, desenhar]) => {
      const td = document.createElement('td');
      const valor = item[campo];
      if (classe) td.className = classe;
      if (desenhar) desenhar(td, item);
      else td.textContent = valor == null ? '' : (formatar ? formatar(valor) : String(valor));
      if (campo === 'saldo' && valor < 0) td.classList.add('neg');
      tr.appendChild(td);
    });

    const tdAcoes = document.createElement('td');
    tdAcoes.className = 'dir acoes-linha';

    const bEditar = document.createElement('button');
    bEditar.type = 'button';
    bEditar.className = 'secundario mini';
    bEditar.textContent = 'Editar';
    bEditar.dataset.perm = 'cadastros.editar';
    bEditar.addEventListener('click', () => abrirForm(item));
    estiloAcao(bEditar, 'editar', 'editar');

    const bExcluir = document.createElement('button');
    bExcluir.type = 'button';
    bExcluir.className = 'perigo mini';
    bExcluir.textContent = 'Excluir';
    bExcluir.dataset.perm = 'cadastros.excluir';
    bExcluir.addEventListener('click', () => excluir(item));
    estiloAcao(bExcluir, 'excluir', 'excluir');

    const botoes = [bEditar];
    if (entidade.trocar) {
      const bTrocar = document.createElement('button');
      bTrocar.type = 'button';
      bTrocar.className = 'secundario mini';
      bTrocar.textContent = 'Substituir';
      bTrocar.title = 'Passar todos os lançamentos deste item para outro';
      bTrocar.dataset.perm = (entidade.trocar.includes('/receitas/') ? 'receitas' : 'despesas') + '.editar';
      bTrocar.addEventListener('click', () => abrirTroca(item));
      estiloAcao(bTrocar, 'trocar', 'trocar');
      botoes.push(bTrocar);
    }
    (entidade.acoesExtra ?? []).forEach(a => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'secundario mini';
      b.textContent = a.rotulo;
      if (a.dica) b.title = a.dica;
      if (a.abrir) estiloAcao(b, 'permissoes', 'escudo');
      else estiloAcao(b, 'senha', 'email');
      if (a.abrir) {   // abre uma tela própria (ex.: permissões)
        b.addEventListener('click', () => a.abrir(item));
        botoes.push(b);
        return;
      }
      b.addEventListener('click', async () => {
        if (!await confirmar({ titulo: a.rotulo, mensagem: a.confirmar(item) })) return;
        b.disabled = true;
        try {
          avisoPainel('');
          const r = await api(a.url(item), { method: 'POST' });
          avisoPainel(r?.mensagem ?? 'Concluído.', true);
        } catch (e) {
          avisoPainel(e.message);
        } finally {
          b.disabled = false;
        }
      });
      botoes.push(b);
    });
    botoes.push(bExcluir);
    tdAcoes.append(...botoes);
    tr.appendChild(tdAcoes);
    tbody.appendChild(tr);
  });
}

/* ------------------------------------------------- permissões do usuário */
const ROTULO_ACAO = { ver: 'Ver', incluir: 'Incluir', editar: 'Alterar', excluir: 'Excluir' };
let permUsuario = null;   // { id, nome, admin, modulos: [...] }

async function abrirPermissoes(item) {
  avisoPainel('');
  try {
    permUsuario = await api(`/api/usuarios/${item.id}/permissoes`);
  } catch (e) {
    return avisoPainel(e.message);
  }
  $('tituloPerm').textContent = `Permissões de ${permUsuario.nome}`;
  $('avisoAdminPerm').hidden = !permUsuario.admin;
  document.querySelectorAll('.atalhos-perm button').forEach(b => { b.disabled = permUsuario.admin; });
  $('btnSalvarPerm').disabled = permUsuario.admin;
  $('erroPerm').hidden = true;
  desenharPermissoes();
  $('dlgPerm').showModal();
}

function desenharPermissoes() {
  const tbody = $('tbPerm');
  tbody.replaceChildren();
  permUsuario.modulos.forEach(m => {
    const tr = document.createElement('tr');
    const tdNome = document.createElement('td');
    tdNome.textContent = m.nome;
    tr.appendChild(tdNome);
    ['ver', 'incluir', 'editar', 'excluir'].forEach(acao => {
      const td = document.createElement('td');
      td.className = 'centro';
      if (m.acoes.includes(acao)) {
        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = permUsuario.admin || m[acao];
        chk.disabled = permUsuario.admin;
        chk.setAttribute('aria-label', `${ROTULO_ACAO[acao]} – ${m.nome}`);
        chk.addEventListener('change', () => {
          m[acao] = chk.checked;
          // incluir/alterar/excluir pressupõem ver; sem ver, nada mais
          if (acao !== 'ver' && chk.checked && m.acoes.includes('ver')) m.ver = true;
          if (acao === 'ver' && !chk.checked) ['incluir', 'editar', 'excluir'].forEach(a => { m[a] = false; });
          desenharPermissoes();
        });
        td.appendChild(chk);
      } else {
        td.textContent = '–';
        td.classList.add('nao-se-aplica');
        td.title = 'Não se aplica a esta área';
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
}

document.querySelectorAll('.atalhos-perm button').forEach(b => b.addEventListener('click', () => {
  const qual = b.dataset.atalho;
  permUsuario.modulos.forEach(m => m.acoes.forEach(a => {
    m[a] = qual === 'tudo' || (qual === 'ver' && a === 'ver');
  }));
  desenharPermissoes();
}));

$('btnCancelarPerm').addEventListener('click', () => $('dlgPerm').close());

$('formPerm').addEventListener('submit', async ev => {
  ev.preventDefault();
  $('btnSalvarPerm').disabled = true;
  try {
    await api(`/api/usuarios/${permUsuario.id}/permissoes`, {
      method: 'PUT',
      body: JSON.stringify({
        modulos: permUsuario.modulos.map(m => ({
          codigo: m.codigo, ver: !!m.ver, incluir: !!m.incluir, editar: !!m.editar, excluir: !!m.excluir
        }))
      })
    });
    $('dlgPerm').close();
    avisoPainel(`Permissões de ${permUsuario.nome} salvas. Valem a partir da próxima ação do usuário.`, true);
  } catch (e) {
    $('erroPerm').textContent = e.message;
    $('erroPerm').hidden = false;
  } finally {
    $('btnSalvarPerm').disabled = false;
  }
});

async function excluir(item) {
  if (!await confirmar({
    tipo: 'perigo', titulo: 'Excluir este registro?',
    mensagem: 'O registro sai da lista e não dá para desfazer.',
    destaque: item.nome ?? item.descricao ?? '', ok: 'Excluir',
  })) return;
  try {
    avisoPainel('');
    await api(`${entidade.url}/${item.id}`, { method: 'DELETE' });
    await carregar();
  } catch (e) {
    avisoPainel(e.message);
  }
}

/* ------------------------------------------------------------- formulário */
function hojeISO() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function erroForm(texto) {
  const el = $('erroForm');
  el.textContent = texto;
  el.hidden = !texto;
}

async function abrirForm(item) {
  editando = item ?? null;
  erroForm('');
  $('tituloForm').textContent = entidade.item
    ? entidade.item[item ? 1 : 0]
    : (item ? `Editar – ${entidade.titulo}` : `Novo – ${entidade.titulo}`);

  const cont = $('campos');
  cont.replaceChildren();

  try {
    for (const c of entidade.campos) {
      if (c.soNovo && item) continue;
      if (c.soEdicao && !item) continue;

      const obrigatorio = c.obrigatorio === true || (c.obrigatorio === 'novo' && !item);

      const wrap = document.createElement('div');
      wrap.className = (c.tipo === 'checkbox' ? 'campo check' : 'campo') + (c.meia ? ' meia' : '');

      const label = document.createElement('label');
      label.htmlFor = 'f_' + c.nome;
      label.textContent = c.rotulo + (obrigatorio ? ' *' : '');

      let input;
      let elemento = null;   // o que vai no formulário (o select sozinho, ou select + botão "+")
      let dicaVazio = null;  // aviso quando a lista está vazia
      if (c.tipo === 'select') {
        input = document.createElement('select');
        const opcoes = await c.opcoes();
        opcoes.forEach(([v, t]) => input.add(new Option(t, v)));
        if (item) input.value = item[c.nome];
        if (c.rapido && ENTIDADES[c.rapido]) {
          const linha = document.createElement('div');
          linha.className = 'com-botao';
          const mais = document.createElement('button');
          mais.type = 'button';
          mais.className = 'secundario btn-mais';
          mais.textContent = '+';
          mais.dataset.perm = 'cadastros.incluir';
          const rotuloRapido = `Cadastrar ${ENTIDADES[c.rapido].singular || 'novo item'}`;
          mais.title = rotuloRapido;
          mais.setAttribute('aria-label', rotuloRapido);
          mais.addEventListener('click', () => abrirRapido(c.rapido, input, dicaVazio));
          linha.append(input, mais);
          elemento = linha;
        }
        if (c.vazio) {
          dicaVazio = document.createElement('small');
          dicaVazio.className = 'var';
          dicaVazio.textContent = c.vazio;
          dicaVazio.hidden = opcoes.length > 0;
        }
      } else {
        input = document.createElement('input');
        input.type = c.tipo;
        if (c.max) input.maxLength = c.max;
        if (c.tipo === 'number') input.step = '0.01';
        if (c.moeda !== undefined) {   // valor em reais com máscara (efeitos.js); "-" deixa negativo
          input.dataset.moeda = c.moeda;
          window.gfMoeda?.aplicar(input);
        }

        if (c.tipo === 'checkbox') {
          input.checked = item ? !!item[c.nome] : !!c.padrao;
        } else if (c.tipo === 'password') {
          input.autocomplete = 'new-password';
          input.placeholder = item ? 'Deixe em branco para manter a atual' : 'Deixe em branco para enviar uma senha temporária';
        } else if (item) {
          input.value = item[c.nome] ?? '';
        } else if (c.padrao === 'hoje') {
          input.value = hojeISO();
        }
      }
      input.id = 'f_' + c.nome;
      input.name = c.nome;
      input.required = obrigatorio;

      // checkbox: caixa à esquerda do rótulo
      if (c.tipo === 'checkbox') wrap.append(input, label);
      else wrap.append(label, elemento || input);
      if (c.tipo === 'select' && dicaVazio) wrap.appendChild(dicaVazio);
      cont.appendChild(wrap);
    }
  } catch (e) {
    avisoPainel(e.message);
    return;
  }

  $('dlg').showModal();
  cont.querySelector('input:not([type=checkbox]), select')?.focus();
}

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  erroForm('');

  const corpo = {};
  for (const c of entidade.campos) {
    if (c.soNovo && editando) continue;
    if (c.soEdicao && !editando) continue;

    const input = $('f_' + c.nome);
    const obrigatorio = c.obrigatorio === true || (c.obrigatorio === 'novo' && !editando);
    let v;

    if (c.tipo === 'checkbox') v = input.checked;
    else if (c.tipo === 'number') v = input.value === '' ? null : Number(input.value);
    else if (c.tipo === 'select') v = Number(input.value);
    else if (c.tipo === 'password') v = input.value === '' ? null : input.value;
    else v = input.value.trim();

    if (obrigatorio && (v === null || v === '' || Number.isNaN(v))) {
      erroForm(`Preencha o campo "${c.rotulo}".`);
      input.focus();
      return;
    }
    corpo[c.nome] = v;
  }

  $('btnSalvar').disabled = true;
  try {
    await api(editando ? `${entidade.url}/${editando.id}` : entidade.url, {
      method: editando ? 'PUT' : 'POST',
      body: JSON.stringify(corpo)
    });
    $('dlg').close();
    await carregar();
  } catch (err) {
    erroForm(err.message);
  } finally {
    $('btnSalvar').disabled = false;
  }
});

$('btnCancelar').addEventListener('click', () => $('dlg').close());
$('btnNovo').addEventListener('click', () => abrirForm(null));
$('pesquisa').addEventListener('input', () => desenharTabela());
$('soAtivas').addEventListener('change', () => desenharTabela());

/* ----------------------------------- cadastro rápido (ex.: agência na conta) */
let rapido = null;   // { chave, select, dicaVazio }

function abrirRapido(chave, select, dicaVazio) {
  const ent = ENTIDADES[chave];
  rapido = { chave, select, dicaVazio };
  $('tituloRapido').textContent = `Cadastrar ${ent.singular || ent.titulo}`;
  $('erroRapido').hidden = true;
  const cont = $('camposRapido');
  cont.replaceChildren();
  ent.campos.forEach(c => {
    const wrap = document.createElement('div');
    wrap.className = 'campo';
    const label = document.createElement('label');
    label.htmlFor = 'r_' + c.nome;
    label.textContent = c.rotulo + (c.obrigatorio ? ' *' : '');
    const input = document.createElement('input');
    input.type = c.tipo;
    input.id = 'r_' + c.nome;
    if (c.max) input.maxLength = c.max;
    wrap.append(label, input);
    cont.appendChild(wrap);
  });
  $('dlgRapido').showModal();
  cont.querySelector('input')?.focus();
}

$('formRapido').addEventListener('submit', async ev => {
  ev.preventDefault();
  ev.stopPropagation();   // não envia o formulário que está por baixo
  const ent = ENTIDADES[rapido.chave];
  const erro = $('erroRapido');
  const corpo = {};
  for (const c of ent.campos) {
    const v = $('r_' + c.nome).value.trim();
    if (c.obrigatorio && !v) {
      erro.textContent = `Preencha o campo "${c.rotulo}".`;
      erro.hidden = false;
      $('r_' + c.nome).focus();
      return;
    }
    corpo[c.nome] = v;
  }
  $('btnSalvarRapido').disabled = true;
  try {
    const novo = await api(ent.url, { method: 'POST', body: JSON.stringify(corpo) });
    const texto = ent.textoOpcao ? ent.textoOpcao(novo) : (novo.nome || novo.descricao || String(novo.id));
    // entra na lista em ordem alfabética e fica selecionada
    const sel = rapido.select;
    const depois = [...sel.options].find(o => o.text.localeCompare(texto, 'pt-BR') > 0);
    sel.add(new Option(texto, novo.id), depois || null);
    sel.value = String(novo.id);
    if (rapido.dicaVazio) rapido.dicaVazio.hidden = true;
    $('dlgRapido').close();
    sel.focus();
    if (chaveAtual === rapido.chave) await carregar();
  } catch (e) {
    erro.textContent = e.message;
    erro.hidden = false;
  } finally {
    $('btnSalvarRapido').disabled = false;
  }
});

$('btnCancelarRapido').addEventListener('click', () => $('dlgRapido').close());
$('linkRapidoCompleto').addEventListener('click', ev => {
  ev.preventDefault();
  const chave = rapido?.chave;
  $('dlgRapido').close();
  $('dlg').close();
  if (chave) selecionar(chave);
});

/* ------------------------------------------------------------- substituir */
let trocando = null;

function erroTroca(texto) {
  const el = $('erroTroca');
  el.textContent = texto;
  el.hidden = !texto;
}

function abrirTroca(item) {
  const outros = itens.filter(i => i.id !== item.id);
  if (!outros.length) {
    avisoPainel('Não há outro item para receber os lançamentos.');
    return;
  }
  trocando = item;
  erroTroca('');
  $('resumoTroca').textContent =
    `Todos os lançamentos (pendentes e quitados) de "${item.nome}" passarão para o item escolhido. ` +
    'Depois você pode excluir "' + item.nome + '".';
  const sel = $('tDestino');
  sel.replaceChildren();
  outros.forEach(o => sel.add(new Option(o.nome, o.id)));
  $('dlgTrocar').showModal();
}

$('formTrocar').addEventListener('submit', async e => {
  e.preventDefault();
  erroTroca('');
  const destino = Number($('tDestino').value);
  const nomeDestino = $('tDestino').selectedOptions[0].textContent;
  if (!await confirmar({
    tipo: 'atencao', titulo: 'Passar os lançamentos?',
    mensagem: `Todos os lançamentos de "${trocando.nome}" passam para "${nomeDestino}".`,
    detalhe: 'Os valores e as datas não mudam, só a classificação.', ok: 'Passar lançamentos',
  })) return;

  $('btnConfirmarTroca').disabled = true;
  try {
    const r = await api(entidade.trocar, {
      method: 'POST',
      body: JSON.stringify({ origem: trocando.id, destino })
    });
    $('dlgTrocar').close();
    await avisar({ titulo: 'Pronto', mensagem: `${r.atualizados} lançamento(s) atualizado(s).` });
  } catch (err) {
    erroTroca(err.message);
  } finally {
    $('btnConfirmarTroca').disabled = false;
  }
});
$('btnCancelarTroca').addEventListener('click', () => $('dlgTrocar').close());

/* -------------------------------------------------------------------- início */
async function sair() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* segue */ }
  location.replace('/login.html');
}

document.addEventListener('DOMContentLoaded', async () => {
  let eu;
  try {
    eu = await api('/api/auth/me');
  } catch {
    return;   // api() já redirecionou para o login
  }
  $('nomeUsuario').textContent = eu.nome;
  $('btnSair').addEventListener('click', sair);

  montarMenu(!!eu.admin);
  $('formSenha').addEventListener('submit', salvarSenha);
  $('btnFecharSenha').addEventListener('click', () => $('dlgSenha').close());
  // ?secao=categorias-despesas (vindo do "+" das telas de lançamento) abre direto a seção
  const secao = new URLSearchParams(location.search).get('secao');
  selecionar(secao && ENTIDADES[secao] && !ENTIDADES[secao].soAdmin ? secao : 'contas');
});
