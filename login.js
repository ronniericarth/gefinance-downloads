'use strict';

const $ = id => document.getElementById(id);

function mostrarErro(texto) {
  const el = $('erro');
  el.textContent = texto;
  el.hidden = !texto;
  if (texto) {   // um leve tremor no cartão chama a atenção para o erro
    const card = document.querySelector('.lc');
    card?.classList.remove('lc-tremer'); void card?.offsetWidth; card?.classList.add('lc-tremer');
  }
}

// texto do botão Entrar (o botão tem também a seta e o indicador de carregando)
function textoBotao(t) { $('btnEntrar').querySelector('.lc-entrar-txt').textContent = t; }
function carregando(sim) {
  $('btnEntrar').classList.toggle('carregando', sim);
  if (!bloqueadoAte) textoBotao(sim ? 'Entrando…' : 'Entrar');
}

// mostrar / esconder a senha
$('btnOlho').addEventListener('click', () => {
  const ver = $('senha').type === 'password';
  $('senha').type = ver ? 'text' : 'password';
  $('btnOlho').setAttribute('aria-pressed', String(ver));
  $('btnOlho').setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha');
  $('senha').focus();
});

// aviso de Caps Lock ligado enquanto digita a senha
const verCaps = e => { if (e.getModifierState) $('avisoCaps').hidden = !e.getModifierState('CapsLock'); };
$('senha').addEventListener('keydown', verCaps);
$('senha').addEventListener('keyup', verCaps);
$('senha').addEventListener('blur', () => { $('avisoCaps').hidden = true; });

/* Versão online no endereço único: a conta é escolhida aqui (e fica lembrada neste navegador). Nos outros
   casos (instalado no computador, ou conta aberta pelo endereço próprio) não existe esta escolha. */
let pedeConta = false;
const contaPronta = fetch('/api/conta').then(r => (r.ok ? r.json() : null)).catch(() => null).then(c => {
  if (!c || c.porEndereco) return;
  pedeConta = !c.conta;
  $('campoConta').hidden = !pedeConta;
  $('conta').required = pedeConta;
  $('contaEscolhida').hidden = pedeConta;
  $('lnkCadastroBloco').hidden = false;
  if (c.conta) {
    $('contaNome').textContent = c.empresa ? `${c.conta} (${c.empresa})` : c.conta;
    $('contaInicial').textContent = (c.empresa || c.conta).trim().charAt(0).toUpperCase();
  }
  else $('conta').focus();
});

$('btnTrocarConta').addEventListener('click', async () => {
  try { await fetch('/api/conta', { method: 'DELETE' }); } catch { /* segue */ }
  pedeConta = true;
  $('campoConta').hidden = false;
  $('conta').required = true;
  $('contaEscolhida').hidden = true;
  $('conta').value = '';
  $('conta').focus();
});

// grava a conta digitada antes de qualquer pedido que dependa dela; devolve false (e mostra o erro) se não existir
async function escolherConta() {
  await contaPronta;
  if (!pedeConta) return true;
  const conta = $('conta').value.trim().toLowerCase();
  if (!conta) { mostrarErro('Informe a sua conta.'); $('conta').focus(); return false; }
  const r = await fetch('/api/conta', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conta })
  });
  if (r.ok) return true;
  const corpo = await r.json().catch(() => null);
  mostrarErro(r.status === 429 ? 'Muitas tentativas. Aguarde um minuto e tente novamente.'
                               : (corpo?.erro ?? 'Não encontramos essa conta.'));
  $('conta').focus();
  return false;
}

for (const id of ['lnkEsqueci', 'lnkPrimeiro']) {
  $(id).addEventListener('click', async e => {
    e.preventDefault();
    mostrarErro('');
    if (await escolherConta()) location.href = '/esqueci-senha.html';
  });
}

// Instalação nova (sem nenhum usuário)? Vai para o primeiro acesso.
fetch('/api/setup/status').then(r => (r.ok ? r.json() : null)).then(st => {
  if (st && st.precisaConfigurar) location.replace('/primeiro-acesso.html');
}).catch(() => { /* segue no login */ });

// Já está logado? Vai direto para o dashboard (ou para a troca de senha, se for obrigatória).
fetch('/api/auth/me').then(r => (r.ok ? r.json() : null)).then(eu => {
  if (eu) location.replace(eu.trocarSenha ? '/trocar-senha.html' : '/');
});

$('formLogin').addEventListener('submit', async e => {
  e.preventDefault();
  mostrarErro('');
  if (bloqueadoAte) return;
  // o formulário não usa a validação do navegador (o balão sairia em inglês): confere aqui
  const vazio = ['usuario', 'senha'].find(id => !$(id).value.trim());
  if (vazio) { mostrarErro('Informe o usuário e a senha.'); $(vazio).focus(); return; }
  $('btnEntrar').disabled = true;
  carregando(true);

  try {
    if (!(await escolherConta())) return;
    const r = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario: $('usuario').value, senha: $('senha').value })
    });

    if (r.ok) {
      const corpo = await r.json().catch(() => null);
      try { sessionStorage.setItem('gf.alertaVenc', '1'); } catch { /* sem armazenamento */ }   // aviso de vencimentos (menu.js)
      // endereço novo a cada entrada: nenhuma cópia guardada da página inicial (de antes da conta) serve aqui
      saindo = true;   // mantém o "Entrando…" até a página trocar
      location.replace(corpo?.trocarSenha ? '/trocar-senha.html' : '/?entrou=' + Date.now());
      return;
    }
    if (r.status === 429) {
      const corpo = await r.json().catch(() => null);
      const segundos = Number(corpo?.segundos ?? r.headers.get('Retry-After') ?? 60);
      aguardarDesbloqueio(corpo?.erro ?? 'Muitas tentativas. Aguarde e tente novamente.', segundos);
      return;
    } else if (r.status === 401) {
      const corpo = await r.json().catch(() => null);
      mostrarErro(corpo?.erro ?? 'Usuário ou senha inválidos.');
    } else {
      mostrarErro('Não foi possível entrar. Tente novamente.');
    }
    $('senha').value = '';
    $('senha').focus();
  } catch {
    mostrarErro('Falha de conexão com o servidor.');
  } finally {
    if (saindo) return;   // eslint-disable-line no-unsafe-finally
    carregando(false);
    if (!bloqueadoAte) $('btnEntrar').disabled = false;
  }
});

// Bloqueio por senha errada: o botão fica parado e um relógio mostra quanto falta.
let bloqueadoAte = 0, relogio = 0, saindo = false;
function aguardarDesbloqueio(mensagem, segundos) {
  bloqueadoAte = Date.now() + Math.max(1, segundos) * 1000;
  $('senha').value = '';
  $('btnEntrar').disabled = true;
  clearInterval(relogio);
  const passo = () => {
    const resta = Math.ceil((bloqueadoAte - Date.now()) / 1000);
    if (resta <= 0) {
      clearInterval(relogio);
      bloqueadoAte = 0;
      $('btnEntrar').disabled = false;
      textoBotao('Entrar');
      mostrarErro('');
      return;
    }
    const mm = Math.floor(resta / 60), ss = String(resta % 60).padStart(2, '0');
    textoBotao(`Tente de novo em ${mm}:${ss}`);
  };
  mostrarErro(mensagem);
  passo();
  relogio = setInterval(passo, 1000);
}

// demonstração online: mostra o usuário e a senha de teste e entra com um clique
fetch('/api/demonstracao').then(r => (r.ok ? r.json() : null)).then(d => {
  if (!d || !d.ativa) return;
  $('demoUsuario').textContent = d.usuario;
  $('demoSenha').textContent = d.senha;
  $('caixaDemo').hidden = false;
  document.querySelector('.links')?.setAttribute('hidden', '');
  $('btnDemo').addEventListener('click', () => {
    $('usuario').value = d.usuario;
    $('senha').value = d.senha;
    $('formLogin').requestSubmit();
  });
}).catch(() => { /* fora da demonstração */ });
