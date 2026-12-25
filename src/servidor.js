/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Ponte entre o jogo e o servidor.
// Online: manda a ação para a Edge Function "jogo", que confere e grava no banco.
// Offline (?offline): roda as mesmas ações aqui mesmo, só para testar.

// A função roda na mesma região do banco (EUA). Sem isso ela roda em São Paulo e cada ação
// atravessa o caminho até o banco três vezes. Se a região sair do ar, volta para a automática.
const FUNCAO_JOGO = {
  nome: 'jogo?forceFunctionRegion=us-east-1',
  conferir(erro) {
    if (erro?.name === 'FunctionsRelayError' || [502, 503, 504].includes(erro?.context?.status)) this.nome = 'jogo';
  },
  // Um toque só, no lobby: o servidor já fica ligado quando a primeira ação chegar. Não lê nem grava nada.
  acordar(url) {
    if (this.acordada) return;
    this.acordada = true;
    fetch(`${url}/functions/v1/${this.nome}`, { method: 'OPTIONS' }).catch(() => {});
  },
};

const SERVIDOR = {
  // Chave deste lugar (muda a cada abertura da página). O servidor só atende a última que entrou.
  sessao: crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => n.toString(16).padStart(8, '0')).join('-'),
  perdeuPosse: false,

  // A conta foi aberta em outro lugar: para o jogo aqui, sem gravar nada por cima, e avisa.
  outroLugar(rede) {
    if (this.perdeuPosse) return;
    this.perdeuPosse = true;
    let mesmoAparelho = false;
    try { mesmoAparelho = localStorage.getItem('kromatike_sessao') !== this.sessao; } catch (_) { /* sem armazenamento */ }
    rede?.largar?.(mesmoAparelho);
    window.jogo?.loop?.sleep?.();
    const modal = document.createElement('div');
    modal.className = 'modal-detalhe-item outro-lugar';
    modal.setAttribute('role', 'alertdialog');
    modal.innerHTML = `<div class="detalhe-caixa pronta"><h2>Conta aberta em outro lugar</h2>
      <p>Você entrou no jogo em outro aparelho ou em outra aba, então este lugar foi fechado. Seu progresso está salvo.</p>
      <small>Não foi você? Entre por aqui e troque a senha em “Esqueci a senha”.</small>
      <div class="detalhe-acoes"><button type="button" class="destaque">Jogar por aqui</button></div></div>`;
    modal.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(modal);
    modal.querySelector('button').focus({ preventScroll: true });
  },

  contextoLocal(cena) {
    const chaveLocal = `${cena.zona}:${cena.sementeDungeon || 0}:${cena.faixaDungeon || 0}`;
    if (!cena._listasLocais || cena._listasLocais.chave !== chaveLocal) {
      cena._listasLocais = { chave: chaveLocal, zona: cena.zona, monstros: listaMonstros(cena.mapa, cena.zona, cena.sementeDungeon || 0, cena.faixaDungeon || 0), veios: listaVeios(cena.mapa, cena.zona) };
    }
    const { monstros, veios } = cena._listasLocais;
    return {
      zonas: { [cena.zona]: { mapa: cena.mapa, monstros, veios } }, agora: Date.now(), rnd: Math.random,
      novaSemente: () => Math.floor(Math.random() * 4294967296),
    };
  },

  sincronizarPersonagem(cena, nivelAntes) {
    if (!cena || !cena.personagem) return;
    // no meio de uma viagem, a região nova é a que a viagem guardou, não a da ficha antiga
    const g = cena.atravessando && cena.registry?.get('personagem');
    cena.registry?.set('personagem', g ? { ...cena.personagem, zona: g.zona, x: g.x, y: g.y } : cena.personagem);
    if (cena.meuNome && cena.meuNome.scene) {
      cena.meuNome.setText(`${cena.personagem.nome} · Nv ${cena.personagem.nivel}`);
    }
    if (cena.personagem.nivel !== nivelAntes) {
      cena.atualizarRotulosMonstros?.();
      cena.rede?.atualizarNivel?.(cena.personagem.nivel);
    }
    cena.atualizarHud?.();
  },

  // Fim da luta: se a conexão falhar, manda de novo. O servidor reconhece a mesma luta e não premia duas vezes.
  async finalizarLuta(cena, jogadas, tentativas = 4) {
    const semente = cena.sementeLuta;
    let r;
    for (let i = 0; i < tentativas; i++) {
      if (i) await new Promise((ok) => setTimeout(ok, 800 * 2 ** (i - 1)));
      r = await this.acao(cena, 'finalizarCombate', { jogadas, semente });
      if (!r.erro || !r.tentar || this.perdeuPosse) return r;
    }
    return r;
  },

  // Devolve { resposta } ou { erro, tentar }; tentar = a falha foi no caminho, não uma recusa. Em caso de sucesso, cena.personagem já vem atualizado.
  async acao(cena, acao, dados = {}) {
    const nivelAntes = cena?.personagem?.nivel;
    if (this.perdeuPosse) return { erro: 'Sua conta entrou em outro lugar.' };
    if (!cena.rede) {
      if(acao==='engastar')Object.assign(cena.personagem,{zona:cena.zona,x:cena.pos.x,y:cena.pos.y});
      const r = ACOES.executar(cena.personagem, acao, dados, { ...this.contextoLocal(cena), ...(acao === 'reino' ? { reino: REINO_COR.contaDeTeste(cena.personagem) } : {}) });
      if (!r.erro) this.sincronizarPersonagem(cena, nivelAntes);
      return r.erro ? { erro: r.erro } : { resposta: r.resposta };
    }
    try {
      const chamada = cena.rede.sb.functions.invoke(FUNCAO_JOGO.nome, { body: { acao, dados, personagem: cena.personagem.id, sessao: this.sessao } });
      const limite = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000));
      const { data, error } = await Promise.race([chamada, limite]);
      if (error) {
        FUNCAO_JOGO.conferir(error);
        let msg = 'O servidor não respondeu. Tente de novo.';
        try { const corpo = await error.context.json(); if (corpo?.erro) msg = corpo.erro; if (corpo?.outroLugar) this.outroLugar(cena.rede); } catch (_) { /* sem corpo */ }
        const st = error.context?.status;
        return { erro: msg, tentar: !st || st >= 500 || st === 429 };
      }
      if (data?.erro) return { erro: data.erro };
      const { zona, x, y, ...ficha } = data.personagem; // quem sabe onde o boneco está é o mapa
      Object.assign(cena.personagem, REGRAS.normalizar({ ...cena.personagem, ...ficha }));
      if (data.resposta?.reino) REINO_COR.receber(data.resposta.reino);
      this.sincronizarPersonagem(cena, nivelAntes);
      return { resposta: data.resposta };
    } catch (e) {
      return { tentar: true, erro: e && e.message === 'timeout' ? 'Tempo esgotado ao falar com o servidor. Tente de novo.' : 'Sem conexão com o servidor.' };
    }
  },
};
