/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE: personagens animados em 8 direções.
// O visual vem da classe (kit inicial) e da cor principal do jogador. A folha de sprites é desenhada
// por src/boneco.js num Worker e guardada; enquanto não fica pronta, aparece a silhueta provisória.

const VISUAL = (() => {
  const { DIRS, FASES, DIM } = BONECO;
  const NQ = FASES.length;             // quadros por direção (parado + andar)
  const ESCALA = 1;                    // 1:1; o zoom inteiro da câmera define o tamanho na tela
  const ORIGEM_Y = (DIM.CY + 21 * Math.cos(Math.PI / 6) / DIM.ESC + 4) / DIM.H; // pés 4 px acima da âncora
  const pendentes = new Map();         // chave → Promise
  let worker = null, seq = 0;
  const espera = new Map();            // id → resolve

  function iniciarWorker() {
    if (worker || typeof Worker === 'undefined') return worker;
    try {
      worker = new Worker('src/boneco-worker.js?v=b148');
      worker.onmessage = (ev) => {
        const e = espera.get(ev.data.id); if (!e) return;
        if (ev.data.parcial) { e.parcial && e.parcial(ev.data); return; }
        espera.delete(ev.data.id); e.ok(ev.data);
      };
    } catch (e) { worker = null; }
    return worker;
  }
  function desenhar(visual, parcial, golpe = false) {
    const w = iniciarWorker();
    if (!w && golpe) return Promise.resolve({ erro: 'sem segundo plano' }); // sem Worker, travaria a luta: fica o golpe simples
    if (!w) { const f = BONECO.folha(visual); return Promise.resolve({ w: f.w, h: f.h, data: f.data }); }
    return new Promise((ok) => { const id = ++seq; espera.set(id, { ok, parcial }); w.postMessage({ id, visual, golpe }); });
  }

  // folhas prontas ficam guardadas no aparelho (IndexedDB): da segunda vez o boneco aparece na hora
  const VERSAO_ARTE = 'b38';
  let bancoP = null;
  function banco() {
    if (bancoP) return bancoP;
    bancoP = new Promise((ok) => {
      try {
        const r = indexedDB.open('kromatike-folhas', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('folhas');
        r.onsuccess = () => ok(r.result);
        r.onerror = () => ok(null);
      } catch (e) { ok(null); }
    });
    return bancoP;
  }
  async function cacheLer(k) {
    const db = await banco(); if (!db) return null;
    return new Promise((ok) => { try { const q = db.transaction('folhas').objectStore('folhas').get(VERSAO_ARTE + ':' + k); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (e) { ok(null); } });
  }
  async function cacheGravar(k, r) {
    const db = await banco(); if (!db) return;
    try { db.transaction('folhas', 'readwrite').objectStore('folhas').put({ w: r.w, h: r.h, data: r.data }, VERSAO_ARTE + ':' + k); } catch (e) { /* sem espaço: tudo bem */ }
  }

  // cria (ou atualiza) a textura da folha, com os quadros e as animações de andar
  function pintarTextura(cena, k, r) {
    let tex = cena.textures.exists(k) ? cena.textures.get(k) : null;
    if (!tex) {
      tex = cena.textures.createCanvas(k, r.w, r.h);
      DIRS.forEach((d, lin) => FASES.forEach((_, col) => tex.add(lin * NQ + col, 0, col * DIM.W, lin * DIM.H, DIM.W, DIM.H)));
      DIRS.forEach((d, lin) => {
        if (!cena.anims.exists(`${k}_andar_${d}`)) cena.anims.create({ key: `${k}_andar_${d}`, frames: [1, 2, 3, 4].map(c => ({ key: k, frame: lin * NQ + c })), frameRate: 9, repeat: -1 });
      });
    }
    if (tex.getContext) { tex.getContext().putImageData(new ImageData(new Uint8ClampedArray(r.data), r.w, r.h), 0, 0); tex.refresh(); }
  }

  function corPrincipal(p) {
    try { return REGRAS.atributos(p).primaria || 'neutro'; } catch (e) { return 'neutro'; }
  }
  // aparência escolhida na criação + equipamentos visíveis: { sexo, pele, cabelo, equip }
  const SLOTS_VISUAIS = ['elmo', 'peitoral', 'capa', 'botas', 'arma', 'secundaria'];
  const textoAp = (ap) => {
    if (!ap) return '';
    const eq = ap.equip ? SLOTS_VISUAIS.map((s) => {
      const e = ap.equip[s];
      if (!e) return '';
      const rTag = e.rar && e.rar !== 'comum' ? e.rar[0] : '';
      const aTag = (e.apr || 0) >= 5 ? '5' : (e.apr || 0) >= 3 ? '3' : '';
      return `${s}${e.id}${e.cor || ''}${rTag}${aTag}${e.runa || ""}`;
    }).filter(Boolean).join('-') : '';
    return [ap.sexo || 'm', ap.pele || '', ap.cabelo ? ap.cabelo.estilo + ap.cabelo.cor : '', ap.arma ? ap.arma.id + ap.arma.cor : '', eq, ap.ocultarElmo ? 'semElmo' : '', ap.subclasse || '', ap.raridadeTopo || ''].join('_').replace(/[^a-z0-9_-]/gi, '');
  };
  const chave = (classe, cor, ap) => `bon_${classe}_${cor}${ap ? '_' + textoAp(ap) : ''}`;

  // No lobby, desenha a folha do personagem antes de o jogo abrir (fica guardada no aparelho).
  const adiantadas = new Map(); // chave → { parcial, ouvir, fim }
  function adiantar(classe, cor, ap) {
    const k = chave(classe, cor, ap);
    if (adiantadas.has(k)) return adiantadas.get(k).fim;
    const a = { parcial: null, ouvir: null };
    a.fim = (async () => {
      const guardada = await cacheLer(k);
      if (guardada) return guardada;
      const r = await desenhar(BONECO.visualDaClasse(classe, cor, ap), (p) => { a.parcial = p; a.ouvir?.(p); });
      if (!r.erro) cacheGravar(k, r);
      return r;
    })().catch(() => null);
    adiantadas.set(k, a);
    return a.fim;
  }

  // garante a textura e as animações de uma combinação classe + cor
  function garantir(cena, classe, cor, ap) {
    const k = chave(classe, cor, ap);
    if (cena.textures.exists(k)) return Promise.resolve(k);
    if (pendentes.has(k)) return pendentes.get(k);
    // resolve assim que existir algo para mostrar (o boneco parado); a folha completa chega depois
    const pr = new Promise((pronto) => {
      (async () => {
        const antes = adiantadas.get(k);
        if (antes) {
          adiantadas.delete(k);
          antes.ouvir = (p) => { pintarTextura(cena, k, p); pronto(k); };
          if (antes.parcial) antes.ouvir(antes.parcial);
          const r = await antes.fim;
          antes.ouvir = null;
          if (r && !r.erro) { pintarTextura(cena, k, r); pronto(k); return; }
        }
        const guardada = await cacheLer(k);
        if (guardada) { pintarTextura(cena, k, guardada); pronto(k); return; }
        const r = await desenhar(BONECO.visualDaClasse(classe, cor, ap), (parcial) => { pintarTextura(cena, k, parcial); pronto(k); });
        if (r.erro) { pronto(k); return; }
        pintarTextura(cena, k, r); pronto(k);
        cacheGravar(k, r);
      })().catch(() => pronto(k)).finally(() => pendentes.delete(k));
    });
    pendentes.set(k, pr);
    return pr;
  }

  // cria o sprite: começa invisível e revela assim que a folha fica pronta (nunca trava em alpha 0)
  function criar(cena, x, y, classe, cor, dir = 'S', ap = null) {
    const s = cena.add.sprite(x, y, '__DEFAULT').setOrigin(0.5, 1).setAlpha(0);
    s.visual = { classe, cor, dir, ap, chave: null, andando: false };
    // Na Party, exibe uma pose imediatamente enquanto o Worker prepara a animação.
    if(cena.sessaoPX && !cena.textures.exists(chave(classe,cor,ap))) {
      const pose='pose_'+chave(classe,cor,ap)+'_'+dir;
      const mostrar=()=>{
        if(s.scene && !s.visual.chave && cena.textures.exists(pose))s.setTexture(pose).setOrigin(.5,ORIGEM_Y).setAlpha(1);
      };
      if(cena.textures.exists(pose)) mostrar();
      else {
        const img=new Image();
        img.onload=()=>{
          if(!s.scene || s.visual.chave)return;
          if(!cena.textures.exists(pose))cena.textures.addImage(pose,img);
          mostrar();
        };
        img.src=imagemURL(classe,cor,ap,dir==='E'?Math.PI/2:0);
      }
    }
    garantir(cena, classe, cor, ap).then((k) => {
      if (!s.scene || s.visual.cor !== cor || !cena.textures.exists(k)) return;
      s.visual.chave = k;
      s.setTexture(k).setOrigin(0.5, ORIGEM_Y).setScale(ESCALA);
      aplicar(s);
      cena.tweens.add({ targets: s, alpha: 1, duration: 180 });
    });
    return s;
  }
  function aplicar(s) {
    const v = s.visual; if (!v.chave) return;
    if (s.texture.key !== v.chave) s.setTexture(v.chave).setOrigin(0.5, ORIGEM_Y); // estava no meio de um golpe
    const lin = DIRS.indexOf(v.dir);
    if (v.andando) s.play(`${v.chave}_andar_${v.dir}`, true);
    else { s.stop(); s.setFrame(lin * NQ); }
  }
  // direção a partir do deslocamento na tela
  const ANG = { E: 0, SE: 26.57, S: 90, SW: 153.43, W: 180, NW: -153.43, N: -90, NE: -26.57 };
  function direcao(dx, dy) {
    if (!dx && !dy) return null;
    const a = Math.atan2(dy, dx) * 180 / Math.PI;
    let melhor = 'S', md = 1e9;
    for (const [d, g] of Object.entries(ANG)) { let df = Math.abs(a - g); if (df > 180) df = 360 - df; if (df < md) { md = df; melhor = d; } }
    return melhor;
  }
  function andar(s, dx, dy) {
    const d = direcao(dx, dy);
    if (d) s.visual.dir = d;
    const mudou = !s.visual.andando || (s.anims.currentAnim && !s.anims.currentAnim.key.endsWith('_' + s.visual.dir));
    s.visual.andando = true;
    if (mudou) aplicar(s);
  }
  // Poses de ataque: 0 arma o golpe, 1 golpeia. Desenhadas depois da folha de andar e guardadas no aparelho.
  const G = BONECO.DIM_GOLPE, ORIGEM_G = (G.CY + 21 * Math.cos(Math.PI / 6) / G.ESC + 4) / G.H, golpes = new Map();
  function folhaDeGolpe(classe, cor, ap) {
    const k = chave(classe, cor, ap) + '__golpe';
    if (!golpes.has(k)) golpes.set(k, (async () => {
      const guardada = await cacheLer(k); if (guardada) return guardada;
      const r = await desenhar(BONECO.visualDaClasse(classe, cor, ap), null, true);
      if (r.erro) return null;
      cacheGravar(k, r); return r;
    })().catch(() => null).finally(() => setTimeout(() => golpes.delete(k), 4000)));
    return golpes.get(k);
  }
  function prepararGolpe(cena, classe, cor, ap) {
    const k = chave(classe, cor, ap) + '__golpe', texs = cena.textures;
    if (texs.exists(k)) return;
    folhaDeGolpe(classe, cor, ap).then((r) => {
      if (!r || texs.exists(k)) return;
      const tex = texs.createCanvas(k, r.w, r.h);
      DIRS.forEach((d, lin) => { for (let c = 0; c < 2; c++) tex.add(lin * 2 + c, 0, c * G.W, lin * G.H, G.W, G.H); });
      tex.getContext().putImageData(new ImageData(new Uint8ClampedArray(r.data), r.w, r.h), 0, 0); tex.refresh();
    });
  }
  function golpear(s, tempo) {
    const v = s.visual, k = v && v.chave && v.chave + '__golpe';
    if (!k || !s.scene || !s.scene.textures.exists(k)) return false;
    s.stop(); s.setTexture(k, DIRS.indexOf(v.dir) * 2 + tempo).setOrigin(0.5, ORIGEM_G);
    return true;
  }
  function parar(s) { s.visual.andando = false; aplicar(s); }
  function virar(s, dx, dy) { const d = direcao(dx, dy); if (d) { s.visual.dir = d; aplicar(s); } }
  // troca a cor (ex.: o jogador investiu na primeira cor)
  function trocarCor(cena, s, cor) {
    if (s.visual.cor === cor) return;
    s.visual.cor = cor;
    garantir(cena, s.visual.classe, cor, s.visual.ap).then((k) => {
      if (!s.scene || s.visual.cor !== cor || !cena.textures.exists(k)) return;
      s.visual.chave = k;
      s.setTexture(k).setOrigin(0.5, ORIGEM_Y).setScale(ESCALA).setAlpha(1);
      aplicar(s);
    });
  }

  function trocarAparencia(cena, s, ap) {
    if (textoAp(s.visual.ap) === textoAp(ap)) return;
    s.visual.ap = ap;
    garantir(cena, s.visual.classe, s.visual.cor, ap).then((k) => {
      if (!s.scene || textoAp(s.visual.ap) !== textoAp(ap) || !cena.textures.exists(k)) return;
      s.visual.chave = k;
      s.setTexture(k).setOrigin(0.5, ORIGEM_Y).setScale(ESCALA).setAlpha(1);
      aplicar(s);
    });
  }
  // aparência completa de um personagem: corpo, pele, cabelo, subclasse, raridade e cores dos atributos dos equipamentos
  const MAPA_SLOT_BONECO = { elmo: 'elmo', armadura: 'peitoral', capa: 'capa', botas: 'botas', arma: 'arma', secundaria: 'secundaria' };
  const ORDEM_RAR = { mitico: 4, lendario: 3, epico: 2, raro: 1 };
  function corDaRuna(item) {
    const cor = REGRAS.RUNAS_ITEM[item.runa]?.cor || item.runa?.cor;
    return ['rubro','aureo','anil','violeta'].includes(cor) ? cor : '';
  }
  function corPorAtributos(item, fallback = 'neutro') {
    if (!item) return fallback;
    if (item.generalista) return corDaRuna(item) || 'neutro';
    // 1) Respeita primeiro a cor própria do Conjunto de Cor / Monstro / Receita
    const corConj = item.conjunto && typeof REGRAS !== 'undefined' && REGRAS.CONJUNTOS?.[item.conjunto]?.cor;
    if (corConj && corConj !== 'neutro' && BONECO.CORES[corConj]) return corConj;
    if (item.cor && item.cor !== 'neutro' && BONECO.CORES[item.cor]) return item.cor;
    if (item.visual?.cor && item.visual.cor !== 'neutro' && BONECO.CORES[item.visual.cor]) return item.visual.cor;
    if (item.matiz && BONECO.CORES[item.matiz]) return item.matiz;
    // 2) Paletas nobres exclusivas para Épicos, Lendários e Míticos sem cor fixa de conjunto
    if (item.raridade === 'mitico' && BONECO.CORES.mitico) return 'mitico';
    if (item.raridade === 'lendario' && BONECO.CORES.lendario) return 'lendario';
    if (item.raridade === 'epico' && BONECO.CORES.epico) return 'epico';
    // 3) Fallback por cor visual da receita ou atributo dominante
    if (fallback && fallback !== 'neutro' && BONECO.CORES[fallback]) return fallback;
    const at = item.atributos || {};
    if (at.reducao > 0) return 'anil';
    if (at.critico >= 0.04) return 'violeta';
    if (at.dano > 0) return 'rubro';
    if (at.vida > 0) return 'aureo';
    return 'neutro';
  }
  // Preferência visual por personagem. O inventário e os bônus não mudam.
  const elmosDaSessao = new Map();
  const chaveElmo = p => 'kromatike:ocultarElmo:' + (p.id ?? ('offline:' + p.classe));
  function elmoOculto(p) {
    const chave = chaveElmo(p);
    if (elmosDaSessao.has(chave)) return elmosDaSessao.get(chave);
    try { return localStorage.getItem(chave) === '1'; }
    catch { return false; }
  }
  function definirElmoOculto(p, oculto) {
    const chave = chaveElmo(p);
    elmosDaSessao.set(chave, !!oculto);
    try {
      if (oculto) localStorage.setItem(chave, '1');
      else localStorage.removeItem(chave);
      elmosDaSessao.delete(chave);
      return true;
    } catch { return false; }
  }

  function aparenciaDe(p) {
    const ap = { ...(p.aparencia || {}) };
    // Nunca reutilize equipamento ou subclasse antigos do retrato salvo.
    delete ap.subclasse;
    delete ap.equip;
    delete ap.arma;
    delete ap.raridadeTopo;
    delete ap.cosm;
    delete ap.titulo;
    const equip = {};
    const itens = (p.inventario && p.inventario.itens) || [];
    let rarTopo = null;
    for (const idEq of Object.values(p.equipados || {})) {
      const it = itens.find((i) => i.id === idEq);
      if (it && it.raridade && (!rarTopo || (ORDEM_RAR[it.raridade] || 0) > (ORDEM_RAR[rarTopo] || 0))) rarTopo = it.raridade;
    }
    for (const [slotJogo, slotBoneco] of Object.entries(MAPA_SLOT_BONECO)) {
      const id = p.equipados && p.equipados[slotJogo];
      if (!id) continue;
      const item = itens.find((i) => i.id === id);
      const vis = item && (item.visual || (typeof REGRAS !== 'undefined' && REGRAS.RECEITAS[item.receita]?.visual));
      if (vis) equip[slotBoneco] = { id: vis.id, cor: corPorAtributos(item, vis.cor || 'neutro'), rar: item.raridade || '', apr: item.aprimoramento || 0, runa: corDaRuna(item) };
    }
    // capa cosmética: troca só o desenho; vai junto na aparência, então todo mundo vê
    const capaCosm = REGRAS.COSMETICOS?.[p.estado_servidor?.cosmeticos?.usa?.capa];
    if (capaCosm?.veste) equip.capa = { id: capaCosm.veste, cor: capaCosm.cor, rar: '', apr: 0, runa: '' };
    if (Object.keys(equip).length) ap.equip = equip;
    if (equip.arma) ap.arma = equip.arma;
    if (elmoOculto(p)) ap.ocultarElmo = true;
    else delete ap.ocultarElmo;
    if (typeof REGRAS !== 'undefined' && p.classe) {
      const subs = REGRAS.subclassesDe(p.classe, p.nivel || 1, p);
      if (subs.length) ap.subclasse = subs[subs.length - 1].id;
    }
    const usa = p.estado_servidor?.cosmeticos?.usa; // mascote e marca do chão: os outros jogadores também veem
    if (usa && (usa.mascote || usa.aura)) ap.cosm = { ...usa };
    if (p.estado_servidor?.titulo) ap.titulo = p.estado_servidor.titulo; // título de conquista, embaixo do nome
    if (rarTopo === 'epico' || rarTopo === 'lendario' || rarTopo === 'mitico') ap.raridadeTopo = rarTopo;
    return Object.keys(ap).length ? ap : null;
  }

  // imagem parada (64 x 96) para retrato, lobby e prévia da criação; yaw 0 = de frente
  const imagens = new Map();
  function imagemURL(classe, cor, ap, yaw = 0) {
    const k = chave(classe, cor, ap) + '_' + yaw.toFixed(2);
    if (imagens.has(k)) return imagens.get(k);
    let img = BONECO.render(BONECO.montar(BONECO.visualDaClasse(classe, cor, ap)), Math.abs(yaw));
    if (yaw < 0) img = BONECO.espelhar(img);
    const cv = document.createElement('canvas'); cv.width = img.w; cv.height = img.h;
    const dados = new Uint8ClampedArray(img.w * img.h * 4);
    img.px.forEach((p, i) => { if (p) dados.set([p[0], p[1], p[2], p[3]], i * 4); });
    cv.getContext('2d').putImageData(new ImageData(dados, img.w, img.h), 0, 0);
    const url = cv.toDataURL();
    imagens.set(k, url);
    return url;
  }

  return { elmoOculto, definirElmoOculto, corPrincipal, garantir, adiantar, criar, prepararGolpe, golpear, andar, parar, virar, trocarCor, trocarAparencia, aparenciaDe, direcao, imagemURL };
})();
