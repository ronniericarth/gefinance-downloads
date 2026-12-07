'use strict';
/*
 * Ícones automáticos nos botões de ação de todas as telas.
 * O ícone é escolhido pelo texto do botão (Salvar, Excluir, Exportar…). Botões que já têm ícone próprio
 * (svg ou imagem) não são mexidos, nem os marcados com data-sem-icone. Vale também para botões criados
 * depois (diálogos, linhas da tabela) e para os que trocam de texto (ex.: "Importar" → "Importando…").
 */
(function () {
  // traçado no estilo dos ícones do menu (24x24, linha)
  const D = {
    salvar:    '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>',
    cancelar:  '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    mais:      '<path d="M12 5v14"/><path d="M5 12h14"/>',
    ok:        '<path d="M20 6 9 17l-5-5"/>',
    editar:    '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    excluir:   '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    copiar:    '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    baixar:    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    importar:  '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    imprimir:  '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    limpar:    '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
    sair:      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    entrar:    '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
    chave:     '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    enviar:    '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    atualizar: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
    transferir:'<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    repetir:   '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    pasta:     '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    pastaNova: '<path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    disco:     '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    cartao:    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    celular:   '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
    olho:      '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    bloquear:  '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    escudo:    '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
    grafico:   '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    executar:  '<polygon points="6 3 20 12 6 21 6 3"/>',
    historico: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    seguir:    '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    estornar:  '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    quitar:    '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    novidades: '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/>',
    voltarSis: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    conversa:  '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    calendario:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>'
  };

  // texto do botão (sem acento, minúsculo) → ícone. A primeira regra que casar vale.
  const REGRAS = [
    [/^sair$|^encerrar sessao/, 'sair'],
    [/^entrar|^abrir sessao/, 'entrar'],
    [/^(cancelar|depois|fechar|continuar aqui)$/, 'cancelar'],
    [/^alterar senha|^trocar a minha senha|senha temporaria/, 'chave'],
    [/^salvar|^salvando/, 'salvar'],
    [/^copiar|^copiado|^selecione e copie/, 'copiar'],
    [/^nova pasta/, 'pastaNova'],
    [/^(cadastrar|criar|novo|nova|adicionar)\b/, 'mais'],
    [/^editar/, 'editar'],
    [/^(excluir|descartar)/, 'excluir'],
    [/^exportar|^gerar e baixar|^baixar/, 'baixar'],
    [/^importa/, 'importar'],
    [/^imprimir|^preparando/, 'imprimir'],
    [/^limpar/, 'limpar'],
    [/^enviar/, 'enviar'],
    [/^(atualizar|verificar agora)/, 'atualizar'],
    [/^transferir|^passar lancamentos/, 'transferir'],
    [/^(substituir|trocar)/, 'transferir'],
    [/^(repetir|copiar mes anterior)/, 'repetir'],
    [/^(procurar|usar a pasta|usar esta pasta|ir)\b|^procurar/, 'pasta'],
    [/^discos$/, 'disco'],
    [/^fazer backup/, 'disco'],
    [/^(quitar|pagar|receber).*selecionad|^quitar/, 'quitar'],
    [/^(assinar|pagar|abrindo o pagamento)/, 'cartao'],
    [/^instalar/, 'celular'],
    [/^mostrar todos|^somente visualizar/, 'olho'],
    [/^nenhum acesso/, 'bloquear'],
    [/^acesso total/, 'escudo'],
    [/^gerar/, 'grafico'],
    [/^executar/, 'executar'],
    [/^historico$/, 'historico'],
    [/^estornar/, 'estornar'],
    [/^lancar assim mesmo|^continuar/, 'seguir'],
    [/^novidades$/, 'novidades'],
    [/^voltar/, 'voltarSis'],
    [/^ver planos|^ver a assinatura/, 'cartao'],
    [/^falar no whatsapp/, 'conversa'],
    [/^relatorio/, 'grafico'],
    [/^(confirmar|aplicar|ativar|entendi|ok)\b/, 'ok']
  ];

  const NS = 'http://www.w3.org/2000/svg';
  const ALVOS = 'button, a.botao-link';
  const normal = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();

  function iconeDe(botao) {
    const t = normal(botao.textContent);
    if (!t || t.length > 60) return null;
    const r = REGRAS.find(([re]) => re.test(t));
    return r ? r[1] : null;
  }

  function decorar(botao) {
    if (!(botao instanceof HTMLButtonElement || botao.matches?.('a.botao-link'))) return;
    if (botao.hasAttribute('data-sem-icone') || botao.closest('[data-sem-icone]')) return;
    const atual = botao.querySelector(':scope > svg.icone-auto');
    // já tem ícone próprio: não mexe
    if (botao.querySelector('svg:not(.icone-auto), img')) { if (atual) atual.remove(); return; }
    const nome = iconeDe(botao);
    if (atual && atual.dataset.icone === nome) return;
    if (atual) atual.remove();
    if (!nome) { botao.classList.remove('com-icone-auto'); return; }
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'icone-auto');
    svg.dataset.icone = nome;
    svg.innerHTML = D[nome];   // texto fixo deste arquivo
    botao.prepend(svg);
    botao.classList.add('com-icone-auto');
  }

  function varrer(raiz) {
    if (raiz.nodeType !== 1) return;
    if (raiz.matches?.(ALVOS)) decorar(raiz);
    raiz.querySelectorAll?.(ALVOS).forEach(decorar);
  }

  let pendentes = new Set();
  let agendado = false;
  function agendar(no) {
    pendentes.add(no);
    if (agendado) return;
    agendado = true;
    queueMicrotask(() => {
      agendado = false;
      const lote = pendentes;
      pendentes = new Set();
      lote.forEach(n => { if (n.isConnected) varrer(n); });
    });
  }

  function iniciar() {
    varrer(document.body);
    new MutationObserver(lista => {
      for (const m of lista) {
        if (m.type === 'characterData') {
          const b = m.target.parentElement?.closest(ALVOS);
          if (b) agendar(b);
          continue;
        }
        if (m.target.nodeType === 1 && m.target.closest?.(ALVOS)) agendar(m.target.closest(ALVOS));
        m.addedNodes.forEach(n => { if (n.nodeType === 1) agendar(n); });
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
