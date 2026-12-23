/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// o jogo mudou de nome: leva as preferências guardadas no aparelho para o nome novo e apaga o arquivo antigo de imagens
try {
  for (const g of [localStorage, sessionStorage]) for (const k of Object.keys(g)) if (/^prizmax[_:]/.test(k)) {
    const novo = k.replace('prizmax', 'kromatike'); if (g.getItem(novo) === null) g.setItem(novo, g.getItem(k)); g.removeItem(k);
  }
  indexedDB.deleteDatabase('prizmax-folhas');
} catch (_) {}
