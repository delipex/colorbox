/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE: ícones em pixel no lugar dos emojis do aparelho, que mudam de um celular para outro.
// O texto continua com o emoji por baixo (quem lê a tela em voz alta não perde nada); só o desenho muda.
// A figura é arte/ui/fx.png, feita por arte/icones-fx.js, na ordem de LISTA.
const ICONES = (() => {
  const LISTA = 'espadas caveira grupo energia escudo chama cadeado olho cego estouro aviso gema livro pergaminho mira vida floco frasco gelo moeda brilho passos sangue agua espiral raiz sol carta trofeu caixa picareta proibido tonto reflexo copias vapor fonte bandeira bota presente mochila girar martelo pinheiro baixa ampulheta pocao mao festa'.split(' ');
  const MAPA = {
    '👁‍🗨': 'cego', '⚔': 'espadas', '☠': 'caveira', '🤝': 'grupo', '⚡': 'energia', '🛡': 'escudo', '🔥': 'chama', '🔒': 'cadeado', '👁': 'olho', '💥': 'estouro', '⚠': 'aviso', '💎': 'gema',
    '📖': 'livro', '📚': 'livro', '📜': 'pergaminho', '📋': 'pergaminho', '🎯': 'mira', '💚': 'vida', '❄': 'floco', '🧪': 'frasco', '🧊': 'gelo', '🪙': 'moeda', '✨': 'brilho', '📏': 'passos',
    '🩸': 'sangue', '💧': 'agua', '🌀': 'espiral', '🌿': 'raiz', '☀': 'sol', '✉': 'carta', '🏆': 'trofeu', '📦': 'caixa', '⛏': 'picareta', '⛔': 'proibido', '💫': 'tonto', '✴': 'reflexo', '👥': 'copias',
    '♨': 'vapor', '🌫': 'vapor', '⛲': 'fonte', '🚩': 'bandeira', '🥾': 'bota', '🎁': 'presente', '🎒': 'mochila', '🔄': 'girar', '🛠': 'martelo', '🔨': 'martelo', '🎄': 'pinheiro', '⬇': 'baixa', '⏳': 'ampulheta', '👋': 'mao', '🎉': 'festa',
  };
  const partes = Object.keys(MAPA).join('|'), TEM = new RegExp(partes), CORTE = new RegExp('((?:' + partes + ')\\uFE0F?)');
  const limpo = (txt) => String(txt).split(CORTE).filter((_, i) => i % 2 === 0).join('').replace(/ {2,}/g, ' ').trim();
  // nomes desenhados dentro do mapa: caveira e espadas ficam na cor da letra; o resto sai
  const tela = (txt) => String(txt).split(CORTE).map((t, i) => i % 2 === 0 ? t : /[⚔☠]/.test(t) ? t[0] + '\uFE0E' : '').join('').replace(/ {2,}/g, ' ').trim();
  // aviso do chat: o ✦ só entra quando a mensagem ainda não começa com um símbolo
  const comMarca = (txt) => new RegExp('^\\s*(?:✦|★|☆|✔|✓|' + partes + ')').test(txt) ? String(txt) : '✦ ' + txt;
  // só no navegador: troca o que já está na tela e o que aparecer depois
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return { LISTA, MAPA, limpo, tela, comMarca };
  const FORA = { TEXTAREA: 1, OPTION: 1, SCRIPT: 1, STYLE: 1, 'PX-I': 1 };
  function troca(no) {
    const pai = no.parentNode, txt = no.nodeValue;
    if (!pai || FORA[pai.nodeName] || !TEM.test(txt)) return;
    const caixa = document.createElement('px-t');
    txt.split(CORTE).forEach((t, i) => {
      if (!t) return;
      if (i % 2 === 0) { caixa.append(t); return; }
      const ic = document.createElement('px-i');
      ic.style.setProperty('--i', LISTA.indexOf(MAPA[t.replace('\uFE0F', '')])); ic.textContent = t; caixa.append(ic);
    });
    pai.replaceChild(caixa, no);
  }
  function pintar(raiz) {
    if (raiz.nodeType === 3) { troca(raiz); return; }
    if (raiz.nodeType !== 1 || FORA[raiz.nodeName] || !TEM.test(raiz.textContent)) return;
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), nos = [];
    while (w.nextNode()) nos.push(w.currentNode);
    nos.forEach(troca);
  }
  const ligar = () => {
    pintar(document.body);
    new MutationObserver((mudou) => { for (const m of mudou) { if (m.type === 'characterData') troca(m.target); else m.addedNodes.forEach(pintar); } }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.body && document.readyState !== 'loading') ligar(); else document.addEventListener('DOMContentLoaded', ligar);
  return { LISTA, MAPA, limpo, tela, comMarca };
})();
