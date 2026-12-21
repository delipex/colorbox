// Desenha as folhas de sprites dos personagens fora da linha principal do jogo (não trava a tela).
// Manda primeiro o boneco parado (aparece em menos de 1 segundo) e depois a folha inteira, com o andar.
importScripts('boneco.js' + self.location.search, 'colecoes.js' + self.location.search);
onmessage = (ev) => {
  const { id, visual } = ev.data;
  try {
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
