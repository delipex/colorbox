// Desenha as folhas de sprites dos personagens fora da linha principal do jogo (não trava a tela).
importScripts('boneco.js');
onmessage = (ev) => {
  const { id, visual } = ev.data;
  try {
    const f = BONECO.folha(visual);
    postMessage({ id, w: f.w, h: f.h, data: f.data }, [f.data.buffer]);
  } catch (e) {
    postMessage({ id, erro: String(e) });
  }
};
