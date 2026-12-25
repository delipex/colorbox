/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Desenha as folhas de sprites dos personagens fora da linha principal do jogo (não trava a tela).
// Manda primeiro o boneco parado (aparece em menos de 1 segundo) e depois a folha inteira, com o andar.
importScripts('boneco.js' + self.location.search, 'colecoes.js' + self.location.search);
onmessage = (ev) => {
  const { id, visual, golpe } = ev.data;
  try {
    if (golpe) { // os dois tempos do ataque, numa folha à parte
      const f = BONECO.folha(visual, BONECO.DIM_GOLPE, BONECO.GOLPES);
      postMessage({ id, w: f.w, h: f.h, data: f.data }, [f.data.buffer]);
      return;
    }
    const D = BONECO.DIM, DIRS = BONECO.DIRS, FASES = BONECO.FASES, NQ = FASES.length;
    const W = D.W * NQ, H = D.H * DIRS.length;
    const data = new Uint8ClampedArray(W * H * 4);
    const pintar = (q, col) => DIRS.forEach((d, lin) => {
      const img = q[d];
      for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
        const p = img.px[y * img.w + x]; if (!p) continue;
        const i = ((lin * D.H + y) * W + col * D.W + x) * 4;
        data[i] = p[0]; data[i + 1] = p[1]; data[i + 2] = p[2]; data[i + 3] = p[3];
      }
    });
    // 1) parado, copiado em todas as colunas (enquanto o andar não fica pronto, ele desliza parado)
    const parado = BONECO.quadros(visual, null);
    for (let col = 0; col < NQ; col++) pintar(parado, col);
    postMessage({ id, parcial: true, w: W, h: H, data: data.slice() });
    // 2) os quadros do andar
    FASES.forEach((fase, col) => { if (col > 0) pintar(BONECO.quadros(visual, fase), col); });
    postMessage({ id, w: W, h: H, data }, [data.buffer]);
  } catch (e) {
    postMessage({ id, erro: String(e) });
  }
};
