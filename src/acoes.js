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
  const CAMPOS = ['nivel', 'xp', 'pontos_livres', 'matizes', 'inventario', 'equipados', 'profissoes', 'estado_servidor'];

  // Refaz a luta jogada a jogada, com a mesma semente que o navegador usou.
  function refazerLuta(p, c, jogadas, mapa) {
    const e = REGRAS.criarCombate(mapa, c.centro, p, c.tipo, c.semente, c.vidaInicio);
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

  // dados de uma região: no servidor vêm de ctx.zonas; no modo offline, da região atual
  function daZona(ctx, zona) {
    const id = ZONAS[zona] ? zona : ZONA_INICIAL;
    const z = (ctx.zonas && ctx.zonas[id]) || { mapa: ctx.mapa, monstros: ctx.monstros, veios: ctx.veios };
    return { id, ...z, chave: (i) => (id === ZONA_INICIAL ? String(i) : `${id}:${i}`) };
  }

  // ctx: { zonas: { id: { mapa, monstros, veios } }, agora, rnd, novaSemente }
  function executar(p, acao, dados, ctx) {
    const est = p.estado_servidor = p.estado_servidor || {};
    est.monstros = est.monstros || {};
    est.veios = est.veios || {};

    switch (acao) {
      case 'investir':
        return REGRAS.investir(p, dados.matiz) ? { resposta: {} } : { erro: 'Não dá para investir nessa matiz.' };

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
        const Z = daZona(ctx, dados.zona), k = Z.chave(dados.monstro);
        const m = Z.monstros[dados.monstro];
        if (!m) return { erro: 'Monstro não encontrado.' };
        const recarga = REGRAS.MONSTROS[m.tipo] && REGRAS.MONSTROS[m.tipo].chefe ? RECARGA_MONSTRO_MS * 4 : RECARGA_MONSTRO_MS;
        if (est.monstros[k] && ctx.agora - est.monstros[k] < recarga) {
          return { erro: 'Esse monstro ainda não voltou.' };
        }
        const rx = Number(dados.centro?.x), ry = Number(dados.centro?.y);
        const cx = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(Number.isFinite(rx) ? rx : m.x)));
        const cy = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(Number.isFinite(ry) ? ry : m.y)));
        const semente = ctx.novaSemente();
        const vidaInicio = REGRAS.vidaAtual(p, ctx.agora);
        est.combate = { monstro: k, zona: Z.id, tipo: m.tipo, centro: { x: cx, y: cy }, semente, vidaInicio, inicio: ctx.agora };
        return { resposta: { semente, centro: { x: cx, y: cy }, tipo: m.tipo, vidaInicio } };
      }

      case 'finalizarCombate': {
        const c = est.combate;
        if (!c) return { erro: 'Nenhuma luta em andamento.' };
        delete est.combate;
        const jogadas = Array.isArray(dados.jogadas) ? dados.jogadas : [];
        const { estado, rnd } = refazerLuta(p, c, jogadas, daZona(ctx, c.zona).mapa);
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
        const xp = REGRAS.MONSTROS[c.tipo].xp;
        const drops = REGRAS.sortearDrops(c.tipo, rnd);
        const subiu = REGRAS.ganharXp(p, xp);
        for (const [mat, q] of Object.entries(drops)) REGRAS.adicionarMaterial(p, mat, q);
        const [mn, mx] = REGRAS.MOEDAS_MONSTRO[c.tipo] || [1, 2];
        const moedas = mn + Math.floor(rnd() * (mx - mn + 1));
        p.inventario.moedas = (p.inventario.moedas || 0) + moedas;
        const reliquia = REGRAS.sortearReliquia ? REGRAS.sortearReliquia(p, c.tipo, rnd) : null;
        est.monstros[c.monstro] = ctx.agora;
        // Ao sair de combate, o jogador mantém a vida restante (ou sobe proporcionalmente se upou)
        est.vida = Math.min(REGRAS.atributos(p).vidaMax, vidaRestante);
        est.vida_em = ctx.agora;
        REGRAS.registrarProgressoMissao(p, 'matar', { tipo: c.tipo });
        return { resposta: { fim: 'vitoria', xp, drops, subiu, moedas, reliquia, vida: est.vida } };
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
