/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — ações que mudam o progresso do personagem.
// O MESMO código roda em dois lugares:
//   • no servidor (Supabase Edge Function "jogo"), que é quem vale de verdade;
//   • no navegador, só no modo offline de teste.
// Assim o navegador nunca grava XP, itens ou níveis por conta própria.

const ACOES = (() => {
  const RECARGA_MONSTRO_MS = 40000;
  const RECARGA_VEIO_MS = 90000;
  const LUTA_VELHA_MS = 1800000;
  const MAX_JOGADAS = 1500;

  // Colunas que o servidor grava no banco
  const CAMPOS = ['nivel', 'xp', 'pontos_livres', 'matizes', 'inventario', 'equipados', 'profissoes', 'estado_servidor', 'zona', 'x', 'y'];

  // Refaz a luta jogada a jogada, com a mesma semente que o navegador usou.
  function refazerLuta(p, c, jogadas, mapa) {
    const tipos = Array.isArray(c.tipos) && c.tipos.length ? c.tipos : [c.tipo];
    const tamP = Number(c.partyTam) || (c.emDupla ? 2 : 1);
    const e = c.torre ? REGRAS.criarLutaTorre(p, c.torre, c.semente) : REGRAS.criarCombate(mapa, c.centro, p, tipos, c.semente, c.vidaInicio, tamP);
    const rnd = mulberry32(c.semente);
    for (const j of jogadas.slice(0, MAX_JOGADAS)) {
      if (e.fim) break;
      if (j.a === 'm') REGRAS.mover(e, 'jogador', { x: j.x, y: j.y });
      else if (j.a === 'h') REGRAS.usarHabilidade(e, 'jogador', j.id, { x: j.x, y: j.y }, rnd);
      else if (j.a === 'po') REGRAS.usarPocao(e, 'jogador');
      else if (j.a === 'd') REGRAS.usarDefesa(e, 'jogador');
      else if (j.a === 'p') {
        if (e.vez !== 'jogador') continue;
        REGRAS.passarTurno(e);
        if (e.fim) break;
        REGRAS.turnoMonstro(e, rnd);
        if (e.fim) break;
        REGRAS.passarTurno(e);
      }
    }
    return { estado: e, rnd };
  }

  // dados de uma região: no servidor vêm de ctx.zonas; para dungeons aleatorizadas/faixas usa sementeRun e faixaTier
  function daZona(ctx, zona, sementeRun = 0, faixaTier = 0) {
    const id = ZONAS[zona] ? zona : ZONA_INICIAL;
    if (ZONAS[id]?.dungeon) {
      const gz = gerarZona(id, sementeRun || 0);
      const tag = sementeRun ? `${id}@${sementeRun}` : id;
      return { id, tag, dungeon: true, mapa: gz.mapa, monstros: listaMonstros(gz.mapa, id, sementeRun || 0, faixaTier), veios: listaVeios(gz.mapa, id), chave: (i) => `${tag}:${i}` };
    }
    const z = (ctx.zonas && ctx.zonas[id]) || { mapa: ctx.mapa, monstros: ctx.monstros, veios: ctx.veios };
    return { id, tag: id, dungeon: false, ...z, chave: (i) => (id === ZONA_INICIAL ? String(i) : `${id}:${i}`) };
  }

  // Luta solo que ficou aberta (página fechada no meio): conta como fuga. Fechar o jogo não pode ser melhor que recuar.
  function encerrarAbandonada(p, agora) {
    const est = p.estado_servidor, c = est?.combate;
    if (!c || c.sala) return;
    delete est.combate;
    if (c.torre) { REGRAS.fimDoAndar(p, c.torre, null, agora); return; } // a vida de fora não entra na torre
    const vMax = REGRAS.atributos(p).vidaMax, velha = !(agora - c.inicio < LUTA_VELHA_MS);
    est.vida = Math.max(1, Math.round(Math.min(Number(c.vidaInicio) || vMax, vMax * 0.4)));
    est.vida_em = velha ? Number(c.inicio) || 0 : agora;
  }

  // ctx: { zonas: { id: { mapa, monstros, veios } }, agora, rnd, novaSemente }
  function executar(p, acao, dados, ctx) {
    const r = agir(p, acao, dados, ctx);
    if (!r.erro) REGRAS.avaliarConquistas(p, ctx.agora);
    return r;
  }

  function agir(p, acao, dados, ctx) {
    const est = p.estado_servidor = p.estado_servidor || {};
    est.monstros = est.monstros || {};
    est.veios = est.veios || {};
    if (est.combate && acao !== 'finalizarCombate' && ctx.agora - est.combate.inicio > LUTA_VELHA_MS) encerrarAbandonada(p, ctx.agora);

    switch (acao) {
      // lista de amigos: fica no próprio personagem e vale em qualquer aparelho
      case 'amigo': {
        const id = String(dados.id || ''), nome = String(dados.nome || '').replace(/[^A-Za-zÀ-ÿ0-9_ ]/g, '').trim().slice(0, 16);
        const lista = Array.isArray(est.amigos) ? est.amigos : [];
        if (!/^[a-f0-9-]{36}$/i.test(id) || id === String(p.id)) return { erro: 'Jogador inválido.' };
        if (dados.op === 'tirar') est.amigos = lista.filter((a) => a.id !== id);
        else if (lista.some((a) => a.id === id)) est.amigos = lista.map((a) => a.id === id && nome ? { id, nome } : a);
        else if (!nome) return { erro: 'Jogador inválido.' };
        else if (lista.length >= 50) return { erro: 'Sua lista de amigos está cheia (50).' };
        else est.amigos = [...lista, { id, nome }];
        return { resposta: { amigos: est.amigos } };
      }

      case 'investir': {
        const n = REGRAS.investir(p, dados.matiz, dados.qtd || 1);
        return n ? { resposta: { qtd: n } } : { erro: 'Não dá para investir nessa matiz (limite de cores ativas atingido).' };
      }

      case 'escolherRamo': {
        const r = REGRAS.escolherRamo(p, String(dados?.ramo || ''));
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'ativas':
        // trocar habilidades cancela qualquer luta inacabada (ex.: após recarregar a página)
        delete est.combate;
        return REGRAS.definirAtivas(p, dados.lista) ? { resposta: {} } : { erro: 'Escolha até 6 habilidades que você já aprendeu.' };

      case 'redistribuir': {
        if (!dados || !dados.npc) return { erro: 'Fale com um NPC da praça da cidade para resetar seus pontos.' };
        const r = REGRAS.redistribuir(p);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'usarPocaoMundo': {
        const r = REGRAS.usarPocaoMundo(p, ctx.agora);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'usarElixirXp': {
        const r = REGRAS.usarPocaoXp(p, String(dados?.id || 'elixir_xp_3h'), ctx.agora);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'descobrirTeleporte': {
        const zId = String(dados?.zona || '');
        const pt = REGRAS.PONTOS_TELEPORTE.find((t) => t.zona === zId);
        if (!pt) return { erro: 'Ponto de teleporte inválido.' };
        est.tps_desbloqueados = est.tps_desbloqueados || { clareira: true };
        const novo = !est.tps_desbloqueados[zId];
        est.tps_desbloqueados[zId] = true;
        return { resposta: { zona: zId, nome: pt.nome, novo } };
      }

      case 'teleporte': {
        const destId = String(dados?.zona || '');
        const pt = REGRAS.PONTOS_TELEPORTE.find((t) => t.zona === destId);
        if (!pt || !ZONAS[destId]) return { erro: 'Destino de teleporte inválido.' };
        if (p.zona === destId) return { erro: 'Você já está nessa cidade.' };
        const tps = est.tps_desbloqueados || { clareira: true };
        if (destId !== 'clareira' && !tps[destId]) return { erro: `Visite ${pt.nome} a pé primeiro para liberar o teleporte.` };
        if ((p.nivel || 1) < pt.nivelMin) return { erro: `Precisa de nível ${pt.nivelMin} para teleportar para ${pt.nome}.` };
        const custo = REGRAS.custoTeleporte(p, destId);
        const moedas = (p.inventario && p.inventario.moedas) || 0;
        if (moedas < custo) return { erro: `Precisa de ${custo} moedas de ouro para teleportar (você tem ${moedas}).` };
        p.inventario.moedas = moedas - custo;
        const gz = gerarZona(destId);
        delete est.combate;
        p.zona = destId;
        p.x = gz.inicio.x;
        p.y = gz.inicio.y;
        return { resposta: { zona: destId, nome: pt.nome, x: gz.inicio.x, y: gz.inicio.y, custo } };
      }

      case 'contrato': {
        if(est.combate) return {erro:'Termine o combate primeiro.'};
        const r=REGRAS.receberContrato(p,dados.id,dados.dia,ctx.agora);
        if(!r.erro) r.pinceladas=REGRAS.pincelar(p,REGRAS.REINO.VALE.missao,ctx.agora);
        return r.erro?{erro:r.erro}:{resposta:r};
      }
      case 'trocarGotas': {
        const r=REGRAS.trocarGotas(p,String(dados.id||''));
        return r.erro?{erro:r.erro}:{resposta:r};
      }
      case 'titulo': {
        const r=REGRAS.usarTitulo(p,dados.id?String(dados.id):null);
        return r.erro?{erro:r.erro}:{resposta:r};
      }
      case 'engastar': {
        if (est.combate) return {erro:'Termine o combate antes de engastar.'};
        const mapa=ctx.zonas?.[p.zona]?.mapa||ctx.mapa;
        if(dados.oficina!=='ferreiro'||!ZONAS[p.zona]?.bigorna||!mapa||
           !Number.isInteger(p.x)||!Number.isInteger(p.y)||!hexVizinhos(p).some(q=>mapa[q.y]?.[q.x]===T.BIGORNA))
          return {erro:'Fique junto à bigorna do ferreiro e tente novamente.'};
        const erro=REGRAS.engastar(p,dados.item,dados.runa);
        return erro ? {erro} : {resposta:{}};
      }
      case 'equipar': {
        const it = (p.inventario?.itens || []).find((i) => i.id === dados.item);
        if (!it) return { erro: 'Item não encontrado.' };
        const bloq = REGRAS.motivoBloqueioEquip ? REGRAS.motivoBloqueioEquip(p, it) : null;
        if (bloq) return { erro: bloq };
        return REGRAS.equipar(p, dados.item) ? { resposta: {} } : { erro: 'Não é possível equipar este item.' };
      }

      case 'desequipar':
        if (!REGRAS.SLOTS[dados.slot]) return { erro: 'Espaço inválido.' };
        REGRAS.desequipar(p, dados.slot);
        return { resposta: {} };

      case 'descartar':
        REGRAS.descartar(p, dados.item);
        return { resposta: {} };

      case 'venderItem': {
        delete est.combate;
        const r = REGRAS.venderItem(p, dados.item);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'desmontarItem': {
        delete est.combate;
        const r = REGRAS.desmontarItem(p, dados.item);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'forjar': {
        const r = REGRAS.forjar(p, dados.receita, ctx.rnd);
        if (!r.erro) REGRAS.registrarProgressoMissao(p, 'forjar');
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'aprimorar': {
        const r = REGRAS.aprimorar(p, dados.item);
        if (!r.erro) REGRAS.registrarProgressoMissao(p, 'aprimorar');
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'receberPresente': {
        delete est.combate; // só aparece fora da luta; o que houver aqui é luta abandonada
        const r = REGRAS.receberPresente(p, dados.id, ctx.agora);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }
      case 'resgatarMissao': {
        const r = REGRAS.resgatarMissao(p, String(dados.id || ''), ctx.rnd);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'minerar': {
        // cada mineração leva 3,2 s na tela; a folga é para o caminho até o servidor
        if (ctx.agora - (est.minerou_em || 0) < 2000) return { erro: 'Termine de minerar o veio anterior.' };
        const sementeRun = Number(dados.sementeDungeon) >>> 0;
        const Z = daZona(ctx, dados.zona, sementeRun), k = Z.chave(dados.veio);
        const v = Number.isInteger(dados.veio) ? Z.veios[dados.veio] : null;
        if (!v) return { erro: 'Veio não encontrado.' };
        if (Z.dungeon) {
          for (const ok of Object.keys(est.veios)) if (ok.includes('@') && !ok.startsWith(Z.tag + ':')) delete est.veios[ok];
          if (est.veios[k]) return { erro: 'Esse veio já foi esgotado nesta incursão da dungeon.' };
        } else if (est.veios[k] && ctx.agora - est.veios[k] < RECARGA_VEIO_MS) {
          return { erro: 'Esse veio ainda está vazio para você.' };
        }
        const r = REGRAS.minerar(p, v.tipo, ctx.rnd);
        if (r.erro) return { erro: r.erro };
        est.veios[k] = est.minerou_em = ctx.agora;
        REGRAS.registrarProgressoMissao(p, 'minerar');
        REGRAS.contratos(p,ctx.agora,'minerar');
        return { resposta: r };
      }

      case 'abrirBau': {
        const zona = String(dados.zona), dia = new Date(ctx.agora - 10800000).toISOString().slice(0, 10);
        // 5 s de folga para o baú que some enquanto o pedido viaja
        const achar = (t) => bausDaZona(zona, t).find((b) => b.vaga === Number(dados.vaga) && b.turno === Number(dados.turno));
        const bau = achar(ctx.agora) || achar(ctx.agora - 5000);
        if (!bau) return { erro: 'Esse baú já sumiu.' };
        if (est.baus?.dia !== dia) est.baus = { dia, n: 0, vistos: est.baus?.vistos || {} };
        const k = zona + ':' + bau.vaga;
        if (est.baus.vistos[k] === bau.turno) return { erro: 'Você já abriu esse baú.' };
        if (est.baus.n >= BAU.POR_DIA) return { erro: `Você já abriu ${BAU.POR_DIA} baús hoje. Amanhã tem mais.` };
        const faixa = ZONAS[zona].faixa || [1, 1];
        if (REGRAS.itensNaMochila(p) >= REGRAS.MAX_MOCHILA) return { erro: 'Libere um espaço na mochila para abrir o baú.' };
        const r = REGRAS.premioBau(p, faixa, ctx.rnd);
        p.inventario.moedas = (p.inventario.moedas || 0) + r.moedas;
        p.inventario.pocoes = (p.inventario.pocoes || 0) + r.pocoes;
        if (r.item) (p.inventario.itens ||= []).push(r.item);
        est.baus.vistos[k] = bau.turno; est.baus.n += 1;
        REGRAS.registrarProgressoMissao(p, 'bau');
        REGRAS.contratos(p, ctx.agora, 'bau');
        return { resposta: r };
      }

      // Baús da dungeon: qual = 'chefe' (no lugar em que ele caiu) ou 'tesouro' (depois que os guardas da câmara caem). Um de cada por incursão.
      case 'abrirBauDungeon': {
        const run = est.masmorra, qual = dados.qual === 'tesouro' ? 'tesouro' : 'chefe';
        if (!run || !ZONAS[run.zona]?.dungeon || run.semente !== (Number(dados.sementeDungeon) >>> 0) || run.zona !== dados.zona) return { erro: 'Esse baú ainda está trancado.' };
        const Z = daZona(ctx, run.zona, run.semente, run.faixa), caiu = (i) => !!est.monstros[Z.chave(i)], ultimo = Z.monstros.length - 1;
        if (run.baus[qual]) return { erro: 'Você já abriu esse baú.' };
        if (qual === 'chefe' ? !caiu(ultimo) : !Z.monstros.every((m, i) => m.sala !== 3 || caiu(i))) return { erro: qual === 'chefe' ? 'Derrote o chefe para abrir o baú.' : 'Derrote os guardas desta sala para abrir o baú.' };
        // sem prêmio cheio, o baú do chefe não traz peça: não precisa de espaço
        const cheio = run.cheio !== false;
        if (qual === 'chefe' && cheio && REGRAS.itensNaMochila(p) >= REGRAS.MAX_MOCHILA) return { erro: 'Libere um espaço na mochila para abrir o baú.' };
        const limpo = Z.monstros.every((_, i) => caiu(i));
        const r = REGRAS.premioBauDungeon(p, { chefe: Z.monstros[ultimo].tipo, qual, limpo, evento: eventoDungeon(run.semente), corRuna: ZONAS[run.zona].corDungeon, cheio, doDia: !!run.doDia, primeiro: !est.dungeons_dia?.extra }, ctx.rnd);
        p.inventario.moedas = (p.inventario.moedas || 0) + r.moedas;
        p.inventario.pocoes = (p.inventario.pocoes || 0) + r.pocoes;
        if (r.runa) REGRAS.adicionarMaterial(p, r.runa, 1);
        for (const [mat, q] of Object.entries(r.materiais)) REGRAS.adicionarMaterial(p, mat, q);
        if (r.gotas) { est.gotas = (est.gotas || 0) + r.gotas; est.dungeons_dia.extra = true; }
        if (r.item) (p.inventario.itens ||= []).push(r.item);
        run.baus[qual] = true;
        REGRAS.registrarProgressoMissao(p, 'bauDungeon');
        REGRAS.contratos(p, ctx.agora, 'bau');
        return { resposta: { ...r, qual, limpo, cheio, doDia: !!run.doDia } };
      }

      case 'iniciarCombate': {
        const sementeRun = Number(dados.sementeDungeon) >>> 0;
        const faixaTier = Math.max(0, Math.min(6, Math.floor(Number(dados.faixaTier) || 0)));
        const partyTam = ctx.participantes || 1;
        const Z = daZona(ctx, dados.zona, sementeRun, faixaTier);
        if (Z.dungeon && Number(dados.mapaV) !== DUNGEON_V) return { erro: 'As dungeons mudaram numa atualização. Feche o jogo e abra de novo para entrar nelas.' };
        const indicesBrutos = Array.isArray(dados.monstros) && dados.monstros.length
          ? dados.monstros
          : [dados.monstro];
        const indices = [...new Set(indicesBrutos.map(Number).filter((n) => Number.isInteger(n) && n >= 0))].slice(0, 3);
        if (!indices.length) return { erro: 'Monstro não encontrado.' };
        const selecionados = [];
        let chefao = null;
        if (Z.dungeon) {
          for (const ok of Object.keys(est.monstros)) if (ok.includes('@') && !ok.startsWith(Z.tag + ':')) delete est.monstros[ok];
        }
        for (const idx of indices) {
          const m = Z.monstros[idx];
          if (!m) continue;
          const k = Z.chave(idx);
          const cfgMonstro = REGRAS.MONSTROS[m.tipo];
          if (cfgMonstro?.mundial) {
            // só existe no horário dele, e a luta é só com ele
            const vez = chefoesAgora(ctx.agora, 60000).find((v) => v.tipo === m.tipo);
            if (!vez) return { erro: 'Este chefão já foi embora. Veja o próximo horário no mapa.' };
            if (selecionados.length) continue;
            chefao = vez.turno;
            selecionados.push({ indice: idx, chave: k, tipo: m.tipo, x: m.x, y: m.y });
            break;
          }
          if (cfgMonstro?.raid) {
            const minimo = cfgMonstro.minPartyRaid || 3;
            if (partyTam < minimo) return { erro: `Boss Raid: esta luta exige uma Party com ${minimo} jogadores.` };
          }
          if (Z.dungeon) {
            if (est.monstros[k]) {
              if (selecionados.length === 0) return { erro: 'Esse monstro já foi derrotado nesta incursão da dungeon.' };
              continue;
            }
          } else {
            const recarga = REGRAS.MONSTROS[m.tipo] && REGRAS.MONSTROS[m.tipo].chefe ? RECARGA_MONSTRO_MS * 4 : RECARGA_MONSTRO_MS;
            if (est.monstros[k] && ctx.agora - est.monstros[k] < recarga) {
              if (selecionados.length === 0) return { erro: 'Esse monstro ainda não voltou.' };
              continue;
            }
          }
          selecionados.push({ indice: idx, chave: k, tipo: m.tipo, x: m.x, y: m.y });
        }
        if (!selecionados.length) return { erro: 'Monstro não encontrado.' };
        const m0 = selecionados[0];
        const rx = Number(dados.centro?.x), ry = Number(dados.centro?.y);
        const cx = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(Number.isFinite(rx) ? rx : m0.x)));
        const cy = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(Number.isFinite(ry) ? ry : m0.y)));
        const semente = ctx.novaSemente();
        const vidaInicio = REGRAS.vidaAtual(p, ctx.agora);
        const tipos = selecionados.map((s) => s.tipo);
        const chaves = selecionados.map((s) => s.chave);
        est.combate = { ...(chefao == null ? {} : { chefao }), chefeFinal:Z.dungeon && selecionados.some(s=>s.indice===Z.monstros.length-1), monstro: m0.chave, monstros: chaves, zona: Z.id, tipo: m0.tipo, tipos, centro: { x: cx, y: cy }, semente, sementeRun, faixaTier, partyTam, vidaInicio, inicio: ctx.agora };
        return { resposta: { semente, centro: { x: cx, y: cy }, tipo: m0.tipo, tipos, vidaInicio, partyTam } };
      }

      case 'finalizarCombate': {
        const c = est.combate, feita = est.ultima_luta;
        // a resposta se perdeu no caminho e o jogo mandou de novo: devolve o mesmo resultado, sem premiar duas vezes
        if (dados.semente != null && feita?.semente === dados.semente) return { resposta: feita.resposta };
        if (!c || (dados.semente != null && c.semente !== dados.semente)) return { erro: 'Nenhuma luta em andamento.' };
        const fechar = (resposta) => { if (!ctx.resultadoParty) est.ultima_luta = { semente: c.semente, resposta }; return { resposta }; };
        delete est.combate;
        const jogadas = Array.isArray(dados.jogadas) ? dados.jogadas : [];
        const { estado, rnd } = ctx.resultadoParty || refazerLuta(p, c, jogadas, c.torre ? null : daZona(ctx, c.zona, c.sementeRun || 0, c.faixaTier || 0).mapa);
        if (c.torre) {
          const r = REGRAS.fimDoAndar(p, c.torre, estado, ctx.agora);
          if (r.torre?.recorde === true) r.pinceladas = REGRAS.pincelar(p, REGRAS.REINO.VALE.andar, ctx.agora);
          return fechar(r);
        }
        // poções gastas saem da bolsa, ganhe ou perca
        const usadas = estado.atores.jogador.pocoesUsadas || 0;
        if (usadas) p.inventario.pocoes = Math.max(0, (p.inventario.pocoes || 0) - usadas);
        const tiposLuta = Array.isArray(c.tipos) && c.tipos.length ? c.tipos : [c.tipo], eu = estado.atores.jogador;
        if (estado.fim === 'vitoria' || estado.fim === 'derrota') REGRAS.contarConquistas(p, 'luta', { venceu: estado.fim === 'vitoria', tipos: tiposLuta, semPocao: !usadas, grupo: Number(c.partyTam) || (c.emDupla ? 2 : 1), vida: eu.vida / (eu.vidaMax || 1) });
        if (estado.fim !== 'vitoria') {
          const vMax = REGRAS.atributos(p).vidaMax;
          // fugir não cura: fica com o que restava, até 40%
          const resto = estado.fim !== 'derrota' && estado.atores.jogador.vida > 0 ? estado.atores.jogador.vida : vMax;
          est.vida = Math.max(1, Math.round(Math.min(resto, vMax * 0.4)));
          est.vida_em = ctx.agora;
          return fechar({ fim: estado.fim || 'abandono', xp: 0, drops: {}, subiu: 0, moedas: 0, vida: est.vida });
        }
        const vidaRestante = Math.max(1, estado.atores.jogador.vida);
        const tipos = Array.isArray(c.tipos) && c.tipos.length ? c.tipos : [c.tipo];
        const chaves = Array.isArray(c.monstros) && c.monstros.length ? c.monstros : [c.monstro];
        const multGrupo = tipos.length >= 3 ? 1.4 : tipos.length === 2 ? 1.2 : 1;
        const extrasParty = Math.max(0, (Number(c.partyTam) || (c.emDupla ? 2 : 1)) - 1);
        const multParty = 1 + 0.10 * extrasParty;
        // Chefão de raid: cada personagem ganha uma vez por aparição. Depois disso pode voltar só para ajudar os amigos.
        // Chefe de dungeon: prêmio cheio 3 vezes por dia em cada uma. Conta quando ele cai, e o baú desta incursão segue o que valia nessa hora.
        const naDungeon = !!ZONAS[c.zona]?.dungeon, caiuChefe = naDungeon && c.chefeFinal !== false && tipos.some((t) => REGRAS.MONSTROS[t]?.chefe);
        const vez = caiuChefe ? REGRAS.premiosDeHoje(p, c.zona, ctx.agora) : null;
        const ajuda = c.chefao != null && est.chefoes?.[c.tipo] === c.chefao;
        const {xpBase, moedas, reliquias, drops, perdidos, cosmetico, faixa}=ajuda ? {xpBase:0,moedas:0,reliquias:[],drops:{},perdidos:0,faixa:'ajuda'}
          : REGRAS.premios(p,tipos,rnd,multParty,c.zona,c.niveis,ctx.resultadoParty ? estado.atores.jogador.agiu || 0 : null, c.chefao != null && ctx.agora - (est.chefoesCheio?.[c.tipo] || 0) < REGRAS.CHEFAO_CHEIO_MS, !!vez && !vez.restam, naDungeon ? c.faixaTier || 0 : 0);
        if (c.chefao != null) (est.chefoes ||= {})[c.tipo] = c.chefao;
        if (faixa === 'cheio' || (faixa === 'veterano' && !(ctx.agora - (est.chefoesCheio?.[c.tipo] || 0) < REGRAS.CHEFAO_CHEIO_MS))) (est.chefoesCheio ||= {})[c.tipo] = ctx.agora;
        if (cosmetico) { const cs = est.cosmeticos ||= { tem: [], usa: {} }; (cs.tem ||= []).push(cosmetico); }
        (p.inventario.itens ||= []).push(...reliquias);
        for (const tipo of tipos) REGRAS.registrarProgressoMissao(p,'matar',{tipo});
        for(const tipo of tipos) REGRAS.contratos(p,ctx.agora,tipo);
        if (tipos.length > 1) REGRAS.contratos(p, ctx.agora, 'grupo');
        // o reino recupera a cor: contado pelo nível de antes de a luta dar experiência
        const pinceladas = ajuda || faixa === 'carona' ? 0 : REGRAS.pincelar(p, REGRAS.pinceladasDaLuta(p, tipos), ctx.agora);
        const reliquia = reliquias[0] || null;
        const multElixir = 1 + REGRAS.bonusPocaoXp(est, ctx.agora) + REGRAS.atributos(p).xpPct; // poção e anel somam
        const xp = Math.round(xpBase * multGrupo * multParty * multElixir);
        const subiu = REGRAS.ganharXp(p, xp);
        for (const [mat, q] of Object.entries(drops)) REGRAS.adicionarMaterial(p, mat, q);
        p.inventario.moedas = (p.inventario.moedas || 0) + moedas;
        for (const ch of chaves) est.monstros[ch] = ctx.agora;
        if (naDungeon) {
          const semente = c.sementeRun || 0, faixa = c.faixaTier || 0;
          if (est.masmorra?.zona !== c.zona || est.masmorra.semente !== semente) est.masmorra = { zona: c.zona, semente, faixa, baus: {} };
          else est.masmorra.faixa = Math.min(est.masmorra.faixa, faixa);
        }
        // Registra conclusão da faixa da dungeon ao derrotar o chefe (libera a próxima faixa!)
        if (caiuChefe) {
          est.masmorra.cheio = vez.restam > 0; est.masmorra.doDia = vez.doDia && vez.restam > 0;
          if (vez.restam) { est.dungeons_dia = vez.hoje; vez.hoje.n[c.zona] = vez.feitos + 1; }
          const fxFeita = Math.max(1, Number(c.faixaTier) || 1);
          est.dungeons_feitas = est.dungeons_feitas || {};
          est.dungeons_feitas[fxFeita] = true;
        }
        // Ao sair de combate, mantém a vida restante (e ganha +30% de fôlego ao subir de nível)
        const vMaxNovo = REGRAS.atributos(p).vidaMax;
        est.vida = Math.min(vMaxNovo, vidaRestante + (subiu > 0 ? Math.round(vMaxNovo * 0.3) : 0));
        est.vida_em = ctx.agora;
        return fechar({ fim: 'vitoria', xp, drops, subiu, moedas, reliquia, reliquias, perdidos, vida: est.vida, grupo: tipos.length, pinceladas, ...(vez ? { dungeon: { cheio: vez.restam > 0, feitos: Math.min(vez.total, vez.feitos + 1), total: vez.total, doDia: vez.doDia } } : {}), ...(c.chefao == null ? {} : { chefao: faixa, cosmetico: cosmetico || null }) });
      }

      // Torre do Prisma: subir (começa ou continua), largar a subida e receber o prêmio do pódio da semana passada
      case 'torre': {
        if (dados.op === 'premio') return ctx.podioTorre ? { resposta: REGRAS.premiarTorre(p, ctx.podioTorre, ctx.agora) } : { erro: 'Não consegui ler o ranking agora.' };
        if (dados.op === 'largar') { const t = REGRAS.torreDe(p, ctx.agora); delete t.subida; if (est.combate?.torre) delete est.combate; return { resposta: { recorde: t.recorde } }; }
        if (ZONAS[p.zona]?.dungeon) return { erro: 'Saia da dungeon antes de subir a torre.' };
        const r = REGRAS.subirTorre(p, dados.escolha ? String(dados.escolha) : null, ctx.agora, ctx.novaSemente);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      // O reino recupera a cor: receber os prêmios (ctx.reino é a conta da semana, lida pelo servidor). Sem "premio", só manda as pinceladas guardadas.
      case 'reino': {
        if (dados.op !== 'premio') return { resposta: {} };
        if (!ctx.reino) return { erro: 'Não consegui ler a conta do reino agora.' };
        const r = REGRAS.premiarReino(p, ctx.reino, ctx.agora, ctx.rnd);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'cosmetico': {
        const r = REGRAS.usarCosmetico(p, String(dados.tipo), dados.id ? String(dados.id) : null);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'comprar': {
        delete est.combate;
        const r = REGRAS.comprar(p, String(dados.item), Number(dados.qtd));
        return r.erro ? { erro: r.erro } : { resposta: r };
      }
      case 'vender': {
        delete est.combate;
        const r = REGRAS.vender(p, String(dados.material), Number(dados.qtd));
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      default:
        return { erro: 'Ação desconhecida.' };
    }
  }

  return { encerrarAbandonada, CAMPOS, RECARGA_MONSTRO_MS, RECARGA_VEIO_MS, executar, refazerLuta };
})();
