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
    cena.registry?.set('personagem', cena.personagem);
    if (cena.meuNome && cena.meuNome.scene) {
      cena.meuNome.setText(`${cena.personagem.nome} · Nv ${cena.personagem.nivel}`);
    }
    if (cena.personagem.nivel !== nivelAntes) {
      cena.atualizarRotulosMonstros?.();
      cena.rede?.atualizarNivel?.(cena.personagem.nivel);
    }
    cena.atualizarHud?.();
  },

  // Devolve { resposta } ou { erro }. Em caso de sucesso, cena.personagem já vem atualizado.
  async acao(cena, acao, dados = {}) {
    const nivelAntes = cena?.personagem?.nivel;
    if (!cena.rede) {
      if(acao==='engastar')Object.assign(cena.personagem,{zona:cena.zona,x:cena.pos.x,y:cena.pos.y});
      const r = ACOES.executar(cena.personagem, acao, dados, this.contextoLocal(cena));
      if (!r.erro) this.sincronizarPersonagem(cena, nivelAntes);
      return r.erro ? { erro: r.erro } : { resposta: r.resposta };
    }
    try {
      const chamada = cena.rede.sb.functions.invoke(FUNCAO_JOGO.nome, { body: { acao, dados, personagem: cena.personagem.id } });
      const limite = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000));
      const { data, error } = await Promise.race([chamada, limite]);
      if (error) {
        FUNCAO_JOGO.conferir(error);
        let msg = 'O servidor não respondeu. Tente de novo.';
        try { const corpo = await error.context.json(); if (corpo?.erro) msg = corpo.erro; } catch (_) { /* sem corpo */ }
        return { erro: msg };
      }
      if (data?.erro) return { erro: data.erro };
      Object.assign(cena.personagem, REGRAS.normalizar({ ...cena.personagem, ...data.personagem }));
      this.sincronizarPersonagem(cena, nivelAntes);
      return { resposta: data.resposta };
    } catch (e) {
      return { erro: e && e.message === 'timeout' ? 'Tempo esgotado ao falar com o servidor. Tente de novo.' : 'Sem conexão com o servidor.' };
    }
  },
};
