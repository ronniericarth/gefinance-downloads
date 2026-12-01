'use strict';
// na versão online não há backup pelo cliente: quem abrir o endereço direto volta ao início
fetch('/api/licenca/status').then(r => (r.ok ? r.json() : null))
  .then(st => { if (st && st.edicao === 'Online') location.replace('/'); }).catch(() => {});
/* Sistema > Backup (só administrador): pasta e dias do backup, fazer agora e baixar. */

const $ = id => document.getElementById(id);
let dados = null;

async function api(url, opcoes = {}) {
  const r = await fetch(url, { ...opcoes, headers: { 'Content-Type': 'application/json', ...(opcoes.headers ?? {}) } });
  if (r.status === 401) { location.replace('/login.html'); throw new Error('Sessão expirada. Faça login novamente.'); }
  if (!r.ok) {
    const texto = await r.text();
    let msg = texto || r.statusText;
    try { const j = JSON.parse(texto); msg = typeof j === 'string' ? j : (j?.erro || j?.title || msg); } catch { /* texto */ }
    if (r.status === 403) msg = 'Somente o administrador pode configurar o backup.';
    throw new Error(msg);
  }
  return r.status === 204 ? null : r.json().catch(() => null);
}

function mensagem(id, texto) { const el = $(id); el.textContent = texto || ''; el.hidden = !texto; }

const dataBr = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const tamanho = b => b >= 1048576 ? (b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB'
                                 : Math.max(1, Math.round(b / 1024)).toLocaleString('pt-BR') + ' KB';

function linha(rotulo, valor, forte) {
  const div = document.createElement('div');
  const b = document.createElement('strong');
  b.textContent = rotulo + ': ';
  const s = document.createElement(forte ? 'b' : 'span');
  s.textContent = valor;
  div.append(b, s);
  return div;
}

function mostrar(d) {
  dados = d;
  const est = $('estado');
  est.replaceChildren();
  est.append(linha('Pasta em uso', d.pasta + (d.padrao ? ' (padrão da instalação)' : '')));
  est.append(linha('Guardados por', `${d.manterDias} dia${d.manterDias === 1 ? '' : 's'}`));
  const u = d.ultimo || {};
  est.append(linha('Último backup', u.em ? `${dataBr(u.em)}${u.arquivo ? ' — ' + u.arquivo.split(/[\\/]/).pop() : ''}` : 'nenhum registrado ainda'));
  if (u.erro) {
    const a = document.createElement('div');
    a.className = 'aviso';
    a.style.margin = '8px 0 0';
    a.textContent = u.erro;
    est.append(a);
  }
  if (d.padrao) {
    const a = document.createElement('div');
    a.style.marginTop = '6px';
    a.textContent = 'Atenção: a pasta padrão fica no mesmo disco dos dados. Se o disco falhar, os backups se perdem junto. ' +
                    'Escolha uma pasta em outro disco ou baixe os backups regularmente.';
    est.append(a);
  }

  $('pasta').value = d.padrao ? '' : d.pasta;
  $('pasta').placeholder = d.pastaPadrao;
  $('dias').value = d.manterDias;
  $('dicaPasta').textContent = d.sistema === 'windows'
    ? 'Exemplos: E:\\Backups GeFinance (HD externo) ou \\\\SERVIDOR\\Backups\\GeFinance (pasta de rede). ' +
      'Em pasta de rede, dê permissão de gravação a este computador.'
    : 'Exemplo: /media/backup/gefinance (disco montado). A pasta precisa permitir gravação pelo usuário gefinance.';

  $('btnAgora').hidden = !d.podeFazerAgora;
  const tb = $('lista');
  tb.replaceChildren();
  if (d.erroPasta || !d.arquivos.length) {
    const tr = tb.insertRow();
    const td = tr.insertCell();
    td.colSpan = 4; td.className = 'vazio-td';
    td.textContent = d.erroPasta || 'Nenhum backup nesta pasta ainda.';
    return;
  }
  d.arquivos.forEach(f => {
    const tr = tb.insertRow();
    tr.insertCell().textContent = f.nome;
    tr.insertCell().textContent = dataBr(f.data);
    const t = tr.insertCell(); t.className = 'dir'; t.textContent = tamanho(f.tamanho);
    const c = tr.insertCell(); c.className = 'acoes-linha';
    const a = document.createElement('a');
    a.href = '/api/backup/arquivo/' + encodeURIComponent(f.nome);
    a.textContent = 'Baixar';
    a.setAttribute('download', f.nome);
    c.append(a);
  });
}

async function carregar() {
  try { mostrar(await api('/api/backup')); }
  catch (e) { $('estado').textContent = e.message; }
}

/** Salva a pasta e os dias. Devolve a mensagem de erro, ou null se deu certo. */
async function salvar(pasta) {
  mensagem('erro', ''); mensagem('ok', '');
  const dias = parseInt($('dias').value, 10);
  if (!(dias >= 1 && dias <= 3650)) {
    const e = 'Informe por quantos dias guardar os backups (de 1 a 3650).';
    mensagem('erro', e);
    return e;
  }
  $('btnSalvar').disabled = $('btnPadrao').disabled = true;
  try {
    const r = await api('/api/backup', { method: 'PUT', body: JSON.stringify({ pasta, manterDias: dias }) });
    mensagem('ok', r.padrao ? 'Salvo. Os backups vão para a pasta padrão.' : `Salvo. Os próximos backups vão para ${r.pasta}.`);
    await carregar();
    return null;
  } catch (e) { mensagem('erro', e.message); return e.message; }
  finally { $('btnSalvar').disabled = $('btnPadrao').disabled = false; }
}

/* ---------- "Procurar…": escolher a pasta navegando pelos discos ---------- */
const ICONE_PASTA = '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>';
const ICONE_DISCO = '<line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/>';
const nav = { caminho: '', pai: null, sel: null };

function icone(svgTexto) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = svgTexto;   // texto fixo deste arquivo
  return s;
}

function atualizarBotoesPastas() {
  $('btnEscolher').disabled = !(nav.sel || nav.caminho);
  $('btnSubir').disabled = nav.pai === null;
  $('btnNovaPasta').disabled = !nav.caminho;
}

async function abrirPasta(caminho) {
  mensagem('erroPastas', '');
  $('novaPastaLinha').hidden = true;
  const ul = $('listaPastas');
  ul.replaceChildren();
  let r;
  try { r = await api('/api/backup/pastas?caminho=' + encodeURIComponent(caminho || '')); }
  catch (e) { mensagem('erroPastas', e.message); return; }
  nav.caminho = r.caminho || ''; nav.pai = r.pai ?? null; nav.sel = null;
  estadoPasta(r);
  $('endereco').value = nav.caminho;
  $('endereco').placeholder = nav.caminho ? '' : 'Discos deste computador';
  if (r.erro && !r.liberar) mensagem('erroPastas', r.erro);   // com comando para liberar, a explicação abaixo já basta
  if (!r.itens.length) {
    const li = document.createElement('li');
    li.className = 'vazia';
    li.textContent = r.erro ? '' : (nav.caminho ? 'Nenhuma subpasta. Você pode usar esta pasta ou criar uma nova.' : 'Nenhum disco encontrado.');
    if (li.textContent) ul.append(li);
  }
  r.itens.forEach(it => {
    const li = document.createElement('li');
    li.className = it.tipo === 'pasta' ? 'pasta' : 'disco';
    li.setAttribute('role', 'option');
    li.tabIndex = 0;
    const nome = document.createElement('span');
    nome.textContent = it.nome;
    li.append(icone(it.tipo === 'pasta' ? ICONE_PASTA : ICONE_DISCO), nome);
    if (it.detalhe) { const d = document.createElement('span'); d.className = 'det'; d.textContent = it.detalhe; li.append(d); }
    li.title = it.tipo === 'pasta' ? 'Clique para selecionar; dois cliques para abrir' : 'Dois cliques para abrir';
    li.addEventListener('click', () => {
      ul.querySelectorAll('li.sel').forEach(x => x.classList.remove('sel'));
      li.classList.add('sel'); nav.sel = it.caminho; atualizarBotoesPastas();
    });
    li.addEventListener('dblclick', () => abrirPasta(it.caminho));
    li.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); abrirPasta(it.caminho); } });
    ul.append(li);
  });
  atualizarBotoesPastas();
}

/* o serviço consegue gravar na pasta aberta? (no Linux as pastas pessoais são privadas e precisam ser liberadas) */
function estadoPasta(r) {
  const bloco = $('estadoPasta');
  const liberar = $('liberarPasta');
  const cmd = (r.liberar || '').replace(/^.*?rode:\s*/, '');
  if (!r.caminho || (r.erro && !cmd)) { bloco.hidden = true; return; }
  bloco.hidden = false;
  bloco.classList.toggle('pode', !!r.gravavel);
  bloco.classList.toggle('nao', !r.gravavel);
  liberar.hidden = !cmd;
  if (cmd) {
    $('comandoLiberar').textContent = cmd;
    $('btnCopiarComando').textContent = 'Copiar';
    $('estadoPastaTexto').textContent = (r.erro ? 'Esta pasta é sua e, por isso, é privada: ' : '') +
      'o GeFinance ainda não tem acesso a ela. Abra o Terminal, rode o comando abaixo e tente de novo. ' +
      'Ele libera só esta pasta e não muda o dono dela.';
  } else {
    $('estadoPastaTexto').textContent = r.gravavel
      ? 'O GeFinance pode gravar os backups nesta pasta.'
      : 'O GeFinance ainda não pode gravar nesta pasta.';
  }
}

function abrirSeletor() {
  $('dicaPastas').textContent = dados?.sistema === 'windows'
    ? 'Dois cliques abrem uma pasta. Para pasta de rede, digite o caminho no campo acima (ex.: \\\\SERVIDOR\\Backups) — letras de unidade de rede (Z:) não aparecem para o serviço do GeFinance.'
    : 'Dois cliques abrem uma pasta. HDs externos costumam aparecer em /run/media ou /media.';
  $('dlgPastas').showModal();
  const atual = $('pasta').value.trim() || dados?.pasta || '';
  abrirPasta(atual);
}

async function criarPasta() {
  const nome = $('nomeNovaPasta').value.trim();
  if (!nome) { $('nomeNovaPasta').focus(); return; }
  try {
    const r = await api('/api/backup/pastas', { method: 'POST', body: JSON.stringify({ caminho: nav.caminho, nome }) });
    await abrirPasta(nav.caminho);
    const li = [...$('listaPastas').children].find(x => x.querySelector('span')?.textContent === nome);
    if (li) { li.click(); li.scrollIntoView({ block: 'nearest' }); } else nav.sel = r.caminho;
    atualizarBotoesPastas();
  } catch (e) { mensagem('erroPastas', e.message); }
}

function ligarSeletor() {
  $('btnProcurar').addEventListener('click', abrirSeletor);
  $('btnSubir').addEventListener('click', () => { if (nav.pai !== null) abrirPasta(nav.pai); });
  $('btnDiscos').addEventListener('click', () => abrirPasta(''));
  $('btnIr').addEventListener('click', () => abrirPasta($('endereco').value.trim()));
  $('endereco').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); abrirPasta($('endereco').value.trim()); } });
  $('btnNovaPasta').addEventListener('click', () => {
    $('novaPastaLinha').hidden = false; $('nomeNovaPasta').value = 'Backups GeFinance'; $('nomeNovaPasta').select();
  });
  $('btnCancelarNova').addEventListener('click', () => { $('novaPastaLinha').hidden = true; });
  $('btnCriarPasta').addEventListener('click', criarPasta);
  $('nomeNovaPasta').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); criarPasta(); } });
  $('btnCopiarComando').addEventListener('click', async ev => {
    try {
      await navigator.clipboard.writeText($('comandoLiberar').textContent);
      ev.target.textContent = 'Copiado';
      setTimeout(() => { ev.target.textContent = 'Copiar'; }, 2000);
    } catch { ev.target.textContent = 'Selecione e copie'; }
  });
  $('btnCancelarPastas').addEventListener('click', () => $('dlgPastas').close());
  $('btnEscolher').addEventListener('click', async () => {
    const escolhida = nav.sel || nav.caminho;
    if (!escolhida) return;
    mensagem('erroPastas', '');
    const b = $('btnEscolher');
    b.disabled = true;
    const erro = await salvar(escolhida);
    b.disabled = false;
    if (erro) {
      await abrirPasta(escolhida);
      // quando há comando para liberar a pasta, ele já explica tudo; senão, mostra o erro
      if ($('liberarPasta').hidden) mensagem('erroPastas', erro);
      return;
    }
    $('pasta').value = escolhida;
    $('dlgPastas').close();
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  ligarSeletor();
  try { $('nomeUsuario').textContent = (await api('/api/auth/me')).nome; } catch { return; }
  $('btnSair').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* segue */ }
    location.replace('/login.html');
  });
  $('formBackup').addEventListener('submit', ev => { ev.preventDefault(); salvar($('pasta').value.trim()); });
  $('btnPadrao').addEventListener('click', () => { $('pasta').value = ''; salvar(''); });
  $('btnAgora').addEventListener('click', async () => {
    mensagem('erroAgora', ''); mensagem('okAgora', '');
    const b = $('btnAgora');
    b.disabled = true; b.textContent = 'Fazendo backup…';
    try {
      const r = await api('/api/backup/agora', { method: 'POST' });
      mensagem('okAgora', `Backup feito: ${r.nome} (${tamanho(r.tamanho)}).`);
      await carregar();
    } catch (e) { mensagem('erroAgora', e.message); }
    finally { b.disabled = false; b.textContent = 'Fazer backup agora'; }
  });
  carregar();
});
