// PRIZMAX — ações que mudam o progresso do personagem.
// O MESMO código roda em dois lugares:
//   • no servidor (Supabase Edge Function "jogo"), que é quem vale de verdade;
//   • no navegador, só no modo offline de teste.
// Assim o navegador nunca grava XP, itens ou níveis por conta própria.

const ACOES = (() => {
  const RECARGA_MONSTRO_MS = 40000;
  const RECARGA_VEIO_MS = 90000;
  const MAX_JOGADAS = 400;

  // Colunas que o servidor grava no banco
  const CAMPOS = ['nivel', 'xp', 'pontos_livres', 'matizes', 'inventario', 'equipados', 'profissoes', 'estado_servidor', 'zona', 'x', 'y'];

  // Refaz a luta jogada a jogada, com a mesma semente que o navegador usou.
  function refazerLuta(p, c, jogadas, mapa) {
    const tipos = Array.isArray(c.tipos) && c.tipos.length ? c.tipos : [c.tipo];
    const tamP = Number(c.partyTam) || (c.emDupla ? 2 : 1);
    const e = REGRAS.criarCombate(mapa, c.centro, p, tipos, c.semente, c.vidaInicio, tamP);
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
    if (ZONAS[id]?.dungeon && (sementeRun || faixaTier)) {
      const gz = gerarZona(id, sementeRun);
      return { id, mapa: gz.mapa, monstros: listaMonstros(gz.mapa, id, sementeRun, faixaTier), veios: listaVeios(gz.mapa, id), chave: (i) => `${id}:${i}` };
    }
    const z = (ctx.zonas && ctx.zonas[id]) || { mapa: ctx.mapa, monstros: ctx.monstros, veios: ctx.veios };
    return { id, ...z, chave: (i) => (id === ZONA_INICIAL ? String(i) : `${id}:${i}`) };
  }

  // ctx: { zonas: { id: { mapa, monstros, veios } }, agora, rnd, novaSemente }
  function executar(p, acao, dados, ctx) {
    const est = p.estado_servidor = p.estado_servidor || {};
    est.monstros = est.monstros || {};
    est.veios = est.veios || {};

    switch (acao) {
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

      case 'resgatarMissao': {
        const r = REGRAS.resgatarMissao(p, String(dados.id || ''));
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'minerar': {
        const Z = daZona(ctx, dados.zona), k = Z.chave(dados.veio);
        const v = Z.veios[dados.veio];
        if (!v) return { erro: 'Veio não encontrado.' };
        if (est.veios[k] && ctx.agora - est.veios[k] < RECARGA_VEIO_MS) {
          return { erro: 'Esse veio ainda está vazio para você.' };
        }
        const r = REGRAS.minerar(p, v.tipo, ctx.rnd);
        if (r.erro) return { erro: r.erro };
        est.veios[k] = ctx.agora;
        REGRAS.registrarProgressoMissao(p, 'minerar');
        return { resposta: r };
      }

      case 'iniciarCombate': {
        const sementeRun = Number(dados.sementeDungeon) || 0;
        const faixaTier = Math.max(0, Math.min(5, Math.floor(Number(dados.faixaTier) || 0)));
        const partyTam = Math.max(1, Math.min(4, Math.floor(Number(dados.partyTam) || (dados.emDupla ? 2 : 1))));
        const Z = daZona(ctx, dados.zona, sementeRun, faixaTier);
        const indicesBrutos = Array.isArray(dados.monstros) && dados.monstros.length
          ? dados.monstros
          : [dados.monstro];
        const indices = [...new Set(indicesBrutos.map(Number).filter((n) => Number.isInteger(n) && n >= 0))].slice(0, 3);
        if (!indices.length) return { erro: 'Monstro não encontrado.' };
        const selecionados = [];
        for (const idx of indices) {
          const m = Z.monstros[idx];
          if (!m) continue;
          const k = Z.chave(idx);
          const cfgMonstro = REGRAS.MONSTROS[m.tipo];
          if (cfgMonstro?.raid) {
            const minimo = cfgMonstro.minPartyRaid || 3;
            if (partyTam < minimo) return { erro: `Boss Raid: esta luta exige uma Party com ${minimo} jogadores.` };
          }
          const recarga = REGRAS.MONSTROS[m.tipo] && REGRAS.MONSTROS[m.tipo].chefe ? RECARGA_MONSTRO_MS * 4 : RECARGA_MONSTRO_MS;
          if (est.monstros[k] && ctx.agora - est.monstros[k] < recarga) {
            if (selecionados.length === 0) return { erro: 'Esse monstro ainda não voltou.' };
            continue;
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
        est.combate = { monstro: m0.chave, monstros: chaves, zona: Z.id, tipo: m0.tipo, tipos, centro: { x: cx, y: cy }, semente, sementeRun, faixaTier, partyTam, vidaInicio, inicio: ctx.agora };
        return { resposta: { semente, centro: { x: cx, y: cy }, tipo: m0.tipo, tipos, vidaInicio, partyTam } };
      }

      case 'finalizarCombate': {
        const c = est.combate;
        if (!c) return { erro: 'Nenhuma luta em andamento.' };
        delete est.combate;
        const jogadas = Array.isArray(dados.jogadas) ? dados.jogadas : [];
        const { estado, rnd } = refazerLuta(p, c, jogadas, daZona(ctx, c.zona, c.sementeRun || 0, c.faixaTier || 0).mapa);
        // poções gastas saem da bolsa, ganhe ou perca
        const usadas = estado.atores.jogador.pocoesUsadas || 0;
        if (usadas) p.inventario.pocoes = Math.max(0, (p.inventario.pocoes || 0) - usadas);
        if (estado.fim !== 'vitoria') {
          const vMax = REGRAS.atributos(p).vidaMax;
          est.vida = Math.max(1, Math.round(vMax * 0.4));
          est.vida_em = ctx.agora;
          return { resposta: { fim: estado.fim || 'abandono', xp: 0, drops: {}, subiu: 0, moedas: 0, vida: est.vida } };
        }
        const vidaRestante = Math.max(1, estado.atores.jogador.vida);
        const tipos = Array.isArray(c.tipos) && c.tipos.length ? c.tipos : [c.tipo];
        const chaves = Array.isArray(c.monstros) && c.monstros.length ? c.monstros : [c.monstro];
        const multGrupo = tipos.length >= 3 ? 1.4 : tipos.length === 2 ? 1.2 : 1;
        const extrasParty = Math.max(0, (Number(c.partyTam) || (c.emDupla ? 2 : 1)) - 1);
        const multParty = 1 + 0.10 * extrasParty;
        const bonusSorte = 1 + 0.1 * extrasParty;
        let xpBase = 0, moedas = 0;
        const reliquias = [];
        const drops = {};
        for (const tp of tipos) {
          const mon = REGRAS.MONSTROS[tp];
          xpBase += REGRAS.xpMonstro(p, mon);
          const d = REGRAS.sortearDrops(tp, rnd);
          for (const [mat, q] of Object.entries(d)) drops[mat] = (drops[mat] || 0) + q;
          const [mn, mx] = REGRAS.MOEDAS_MONSTRO[tp] || [1, 2];
          moedas += mn + Math.floor(rnd() * (mx - mn + 1));
          if (REGRAS.sortearReliquia) {
            const rel = REGRAS.sortearReliquia(p, tp, rnd, false, bonusSorte);
            if (rel) reliquias.push(rel);
          }
          REGRAS.registrarProgressoMissao(p, 'matar', { tipo: tp });
        }
        const reliquia = reliquias[0] || null;
        const xp = Math.round(xpBase * multGrupo * multParty);
        const subiu = REGRAS.ganharXp(p, xp);
        for (const [mat, q] of Object.entries(drops)) REGRAS.adicionarMaterial(p, mat, q);
        p.inventario.moedas = (p.inventario.moedas || 0) + moedas;
        for (const ch of chaves) est.monstros[ch] = ctx.agora;
        // Registra conclusão da faixa da dungeon ao derrotar o chefe (libera a próxima faixa!)
        if (ZONAS[c.zona]?.dungeon && tipos.some((t) => REGRAS.MONSTROS[t]?.chefe)) {
          const fxFeita = Math.max(1, Number(c.faixaTier) || 1);
          est.dungeons_feitas = est.dungeons_feitas || {};
          est.dungeons_feitas[fxFeita] = true;
        }
        // Ao sair de combate, mantém a vida restante (e ganha +30% de fôlego ao subir de nível)
        const vMaxNovo = REGRAS.atributos(p).vidaMax;
        est.vida = Math.min(vMaxNovo, vidaRestante + (subiu > 0 ? Math.round(vMaxNovo * 0.3) : 0));
        est.vida_em = ctx.agora;
        return { resposta: { fim: 'vitoria', xp, drops, subiu, moedas, reliquia, reliquias, vida: est.vida, grupo: tipos.length } };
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

  return { CAMPOS, RECARGA_MONSTRO_MS, RECARGA_VEIO_MS, executar, refazerLuta };
})();
