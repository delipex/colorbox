/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Cena de combate: desenha a arena e anima o que as REGRAS decidem.
// A barra de ações é HTML (#ui-combate), para funcionar bem no celular.

// imagens dos monstros (arte/monstros.js); o ponto de origem fica nos pés
// Quem tem desenho próprio usa o seu, sem tinta por cima; os outros usam o desenho do monstro de origem, pintado.
const ARTE_EMPRESTADA = { errante_astral: 'quimera_astral', espreita_eclipse: 'inquisidor_eclipse_elite', vigia_nucleo: 'sentinela_astral_elite' };
const arteMonstro = (tipo) => { const b = REGRAS.MONSTROS[tipo]?.baseTipo; return ARTE_MONSTROS[tipo] ? tipo : ARTE_EMPRESTADA[tipo] || (b && b !== tipo ? arteMonstro(b) : tipo); };
const tintaMonstro = (tipo) => ARTE_MONSTROS[tipo] ? null : REGRAS.MONSTROS[tipo]?.tint;
const TEXTURA_MONSTRO = new Proxy({}, { get: (_, tipo) => 'mon_' + arteMonstro(String(tipo)) });
// Composição por espécie, compartilhada pelo mundo e pela arena.
function texturaDeCriatura(cena,tipo){
  const m=REGRAS.MONSTROS[tipo],base=TEXTURA_MONSTRO[tipo],key='px-criatura-'+tipo;
  const tm=cena.textures;
  if(tm.exists(key))return key;
  if(!tm.exists(base))return base;
  const im=tm.get(base).getSourceImage(),w=im.width,h=im.height;
  const tx=tm.createCanvas(key,w,h),g=tx.context;
  const especial=m.chefe||m.minichefe||m.variante;
  const cor=m.raid?'#ff466d':m.chefe?'#ffca64':m.variante?'#cf8bff':'#74ddff';
  g.imageSmoothingEnabled=false;
  g.shadowColor=especial?cor:'#190d26';g.shadowBlur=especial?4:2;
  g.shadowOffsetY=especial?0:1;g.drawImage(im,0,0);g.shadowBlur=0;g.shadowOffsetY=0;
  g.globalCompositeOperation='source-atop';
  const tinta=g.createLinearGradient(0,0,w*.38,h);
  tinta.addColorStop(0,especial?cor+'68':'#ffefa634');tinta.addColorStop(.5,'#25134700');tinta.addColorStop(1,'#15093265');
  g.fillStyle=tinta;g.fillRect(0,0,w,h);
  g.globalCompositeOperation='destination-over';
  if(especial)for(const s of [-1,1])for(let i=0;i<(m.raid?3:1);i++){
    const x=w*(.5+.36*s),y=h*(.22+i*.16);
    g.fillStyle=cor;g.beginPath();g.moveTo(x,y-5);g.lineTo(x+3,y);g.lineTo(x,y+5);g.lineTo(x-3,y);g.fill();
    g.fillStyle='#fff3ce';g.fillRect(x-1,y-2,2,3);
  }
  tx.refresh();return key;
}
const ESCALA_MONSTRO = {
  cinzento_devorador: 1.32, lorde_crepusculo: 1.28, arconte_solar: 1.26,
  senhor_brasa: 1.24, senhora_mare: 1.24, arauto: 1.22,
  tita_cristal: 1.22, quimera_cores: 1.18, golem_brasa: 1.18,
  gargula_prisma: 1.14, grande: 1.14, sentinela: 1.12,
  serpente_gelo: 1.12, cacador_cinzento: 1.12, espectro_tinta: 1.10,
  gargula_prisma_elite: 1.22, tita_cristal_elite: 1.28, cacador_cinzento_elite: 1.26,
};
const escalaMonstro = (tipo) => {
  const m = REGRAS.MONSTROS[tipo];
  if (m?.cresce) return escalaMonstro(m.baseTipo) * m.cresce; // versão de dungeon: cresce um pouco a cada faixa
  const base = m?.escala || ESCALA_MONSTRO[tipo] || 1;
  if (m?.mundial) return 1; // desenhado já no tamanho gigante
  if (m?.raid) return Math.min(Math.max(2.1, base * 1.85), 330 / origemMonstro(tipo).h);
  if (m?.chefe) return Math.max(1.38, base * 1.18);
  return base;
};
const origemMonstro = (tipo) => {
  return ARTE_MONSTROS[arteMonstro(tipo)] || { ox: 0.5, oy: 1, h: 40 };
};
// Vira o monstro sem tirar os pés da casa: o ponto do chão raramente fica no meio da imagem.
function virarMonstro(s, direita) {
  if (s.pivoX == null) s.pivoX = s.flipX ? 1 - s.originX : s.originX;
  return s.setFlipX(direita).setOrigin(direita ? 1 - s.pivoX : s.pivoX, s.oyBase ?? s.originY);
}
const alturaMonstro = (tipo) => { const a = origemMonstro(tipo); return Math.round(a.h * a.oy * escalaMonstro(tipo)); };

// efeitos temporários das skills, como aparecem na etiqueta do personagem
const NOME_BUFF = { aparar: 'Aparar', acesa: 'Lâmina acesa', contra: 'Contragolpe', cinzas: 'Cinzas sagradas', guarda: 'Guarda do duelo', egide: 'Égide', juramento: 'Juramento', muralhaViva: 'Muralha viva', espelho: 'Espelho d’água', escudoChamas: 'Escudo em chamas', veu: 'Véu', mira: 'Mira firme', rastrear: 'Rastrear', corvo: 'Olhar do corvo', toxina: 'Toxina pura', vinculo: 'Vínculo', pactoInv: 'Pacto', alimentar: 'Alimentar', fenix: 'Fênix' };

class CenaCombate extends Phaser.Scene {
  constructor() { super('combate'); }

  init(dados) {
    this.dados = dados;
    // Mesma semente que o servidor sorteou: ele vai refazer a luta e chegar no mesmo resultado
    this.rnd = mulberry32(dados.semente);
    this.jogadas = [];
    const tipos = Array.isArray(dados.tipos) && dados.tipos.length ? dados.tipos : [dados.tipo];
    this.sessaoPX=dados.sessaoPX; this.pxOcupado=false;
    this.estado = dados.torre ? REGRAS.criarLutaTorre(dados.personagem, dados.torre, dados.semente) : this.sessaoPX?.arena || REGRAS.criarCombate(dados.mapa, dados.centro, dados.personagem, tipos, dados.semente, dados.vidaInicio, dados.partyTam || (dados.emDupla ? 2 : 1));
    this.monstrosIds = REGRAS.monstrosDe(this.estado).map((m) => m.id);
    this.alvoFoco = this.monstrosIds[0] || 'monstro';
    this.habSelecionada = null;
    this.ocupado = false; // true enquanto anima
    this.perigo = null;
    this.verPerigo = false;
    this.hoverPerigoId = null;
    this.espada = null;
    this.arrastouEm = -9999;
    this.relogio = null;
    this.fimMostrado = false;
    this.arvoresApagadas = [];
  }

  preload() { if (this.dados.torre) TORRE_PRISMA.carregar(this); }

  monstroFoco() {
    const a = this.estado?.atores?.[this.alvoFoco];
    if (a && a.vida > 0) return a;
    const vivo = REGRAS.monstrosVivos(this.estado)[0];
    if (vivo) { this.alvoFoco = vivo.id; return vivo; }
    return this.estado.atores.monstro;
  }

  // casa da arena (x, y) → posição no mapa do mundo, e o contrário
  tela(x, y) { return isoParaTela(x + this.estado.origem.x, y + this.estado.origem.y); }
  casa(wx, wy) { const c = telaParaIso(wx, wy); return { x: c.x - this.estado.origem.x, y: c.y - this.estado.origem.y }; }

  create() {
    const e = this.estado;
    // Combate integrado na própria tela do mapa: mantém o mundo visível e destaca a arena com borda vermelha tática
    const g = this.add.graphics().setDepth(-9800), torre = !!this.dados.torre;
    if (torre) TORRE_PRISMA.cenario(this);
    g.fillStyle(0x0c0b10, 0.16);
    if (!torre) for (let y = -5; y < e.tamanho + 5; y++) for (let x = -5; x < e.tamanho + 5; x++) {
      if (x >= 0 && y >= 0 && x < e.tamanho && y < e.tamanho) continue;
      const p = this.tela(x, y); g.fillPoints(pontosHex(p.x, p.y, 0), true);
    }
    for (let y = 0; y < e.tamanho; y++) for (let x = 0; x < e.tamanho; x++) {
      const p = this.tela(x, y);
      if (torre) { if (!BLOQUEIA.has(e.casas[y][x])) { g.lineStyle(1, 0xffffff, 0.26); g.strokePoints(pontosHex(p.x, p.y, 1.5), true); } continue; }
      // casa bloqueada: chão escurecido, assim nem toda precisa de um objeto em cima
      if (BLOQUEIA.has(e.casas[y][x])) { if (e.casas[y][x] !== T.AGUA) { g.fillStyle(0x07090c, 0.34); g.fillPoints(pontosHex(p.x, p.y, 1), true); g.fillStyle(0x0c0b10, 0.16); } continue; }
      const borda = x === 0 || y === 0 || x === e.tamanho - 1 || y === e.tamanho - 1;
      g.lineStyle(borda ? 1.8 : 1, borda ? 0xe04848 : 0xffffff, borda ? 0.62 : 0.28);
      g.strokePoints(pontosHex(p.x, p.y, 1.5), true);
    }
    // Árvores em cima da arena somem durante a luta; onde elas bloqueiam a casa entra uma pedra baixa, que não esconde ninguém
    this.mundo = torre ? null : this.scene.get('mundo');
    const a0 = this.tela(0, 0), a1 = this.tela(e.tamanho - 1, e.tamanho - 1);
    this.arvoresApagadas = (this.mundo?.arvores || []).filter((a) => a && a.scene && !a.baixa && a.x > a0.x - 40 && a.x < a1.x + 70 && a.y > a0.y - 10 && a.y < a1.y + 140);
    const temaA = ARTE_TEMAS[this.mundo?.tema];
    for (const a of this.arvoresApagadas) {
      a.setAlpha(0);
      const c = this.casa(a.x, a.y - 4);
      // um terço das árvores vira toco, arbusto ou pedra; o resto fica só com o chão escuro, para não encher a arena
      const s1 = sorteCasa(c.x + e.origem.x, c.y + e.origem.y, 9), n = temaA ? temaA.pedra[0] : s1 < 0.13 ? 'toco' : s1 < 0.27 ? 'arbusto' : 'pedra_b', oA = ARTE_CENARIO[n], texA = 'c_' + n + this.mundo.sufixoEm(c.x + e.origem.x, c.y + e.origem.y);
      if (s1 > 0.36 || !this.textures.exists(texA) || !e.casas[c.y] || !BLOQUEIA.has(e.casas[c.y][c.x])) continue;
      const q = this.tela(c.x, c.y);
      this.add.image(q.x, q.y + 4, texA).setOrigin(oA.ox, oA.oy).setDepth(prof(c.x, c.y)).setFlipX(s1 * 100 % 2 < 1).setScale(1 + (s1 * 37 % 1) * 0.3);
    }
    const aoRedimensionar = () => this.enquadrar();
    this.events.once('shutdown', () => {
      for (const a of this.arvoresApagadas || []) if (a && a.scene) a.setAlpha(1);
      this.arvoresApagadas = [];
      this.scale.off('resize', aoRedimensionar);
      this.ui?.remove();
      this.ui = null;
      clearInterval(this.relogio);
      this.relogio = null;
      clearTimeout(this.timerEsperaAliado);
      this.timerEsperaAliado = null;
      this.tweens?.killAll();
      for (const o of this.runasVis || []) if (o && o.scene) o.destroy();
      this.runasVis = [];
      this.perigo = null;
      this.espada = null;
      if (this.salaId) this.rede?.enviarCombate?.(this.salaId, 'saiu', {});
      for (const al of (this.aliados?.values() || [])) {
        al.sprite?.destroy(); al.nome?.destroy(); al.aura?.destroy();
      }
      this.aliados?.clear();
      const botoes = document.getElementById('botoes');
      if (botoes) botoes.style.visibility = '';
    });
    this.salaId = this.dados.salaId || null;
    this.rede = this.dados.rede || null;
    this.aliados = new Map();
    this.turnoAtivoId = null;
    this.esperandoAliado = false;
    this.timerEsperaAliado = null;
    this.rodadaParty = 1;
    const j = e.atores.jogador;
    this.sprites = {
      jogador: VISUAL.criar(this, 0, 0, j.classe, j.atrib.primaria || 'neutro', 'S', this.dados.personagem ? VISUAL.aparenciaDe(this.dados.personagem) : null),
    };
    const apJogC = this.dados.personagem ? VISUAL.aparenciaDe(this.dados.personagem) : null;
    COSMETICO.vestir(this, this.sprites.jogador, apJogC?.cosm);
    EFEITOS.texturas(this);
    VISUAL.prepararGolpe(this, j.classe, j.atrib.primaria || 'neutro', apJogC);
    const rarJogC = apJogC && apJogC.raridadeTopo;
    if (rarJogC === 'epico' || rarJogC === 'lendario' || rarJogC === 'mitico') {
      const corR = rarJogC === 'mitico' ? 0xff9526 : rarJogC === 'lendario' ? 0xff4d4d : 0xb874ff;
      const corB = rarJogC === 'mitico' ? 0xffe0a0 : rarJogC === 'lendario' ? 0xffb8a8 : 0xe6c8ff;
      const wAura = rarJogC === 'mitico' ? 40 : rarJogC === 'lendario' ? 36 : 31;
      const hAura = rarJogC === 'mitico' ? 18 : rarJogC === 'lendario' ? 16 : 14;
      this.auraJogador = this.add.ellipse(0, 0, wAura, hAura, corR, 0.25)
        .setStrokeStyle(1.6, corB, 0.88);
      this.tweens.add({ targets: this.auraJogador, scaleX: 1.10, scaleY: 1.10, alpha: 0.45, duration: 820, yoyo: true, repeat: -1 });
    }
    this.escudos = {
      jogador: EFEITOS.bolha(this, this.sprites.jogador).setVisible(false),
    };
    this.aneisInimigos = {}; this.marcasGigante = {};
    for (const mid of this.monstrosIds) {
      const mo = e.atores[mid];
      const escM = escalaMonstro(mo.tipo);
      const cfgMo = REGRAS.MONSTROS[mo.tipo];
      this.sprites[mid] = this.add.image(0, 0, texturaDeCriatura(this,mo.tipo)).setOrigin(origemMonstro(mo.tipo).ox, origemMonstro(mo.tipo).oy).setScale(escM);
      if (tintaMonstro(mo.tipo)) this.sprites[mid].setTint(tintaMonstro(mo.tipo));
      const tamA = cfgMo.mundial ? 4.4 : escM; // anel e escudo do tamanho do corpo
      this.escudos[mid] = EFEITOS.bolha(this, this.sprites[mid]).setVisible(false);
      const anel = this.add.ellipse(0, 0, 44 * tamA, 20 * tamA, 0xe03a3a, 0.18).setStrokeStyle(2, 0xff5a5a, 0.9);
      this.tweens.add({ targets: anel, scaleX: 1.1, scaleY: 1.1, alpha: 0.48, duration: 750, yoyo: true, repeat: -1 });
      this.aneisInimigos[mid] = anel;
      if (cfgMo.mundial) this.marcasGigante[mid] = marcaDoGigante(this);
    }
    this.camadaChao = this.add.graphics().setDepth(-9500);
    this.runasVis = [];
    this.desenharChao();
    this.posicionar('jogador');
    for (const mid of this.monstrosIds) {
      this.posicionar(mid);
      this.virarPara(mid, 'jogador');
    }
    this.virarPara('jogador', this.alvoFoco);
    this.realces = this.add.group();
    // Se estiver em sala de combate em grupo (Party), anuncia presença e renderiza aliados na mesma arena
    if (this.salaId && !this.sessaoPX) {
      if (this.dados.aliadoInicial) this.adicionarAliadoArena(this.dados.aliadoInicial);
      this.rede?.enviarCombate?.(this.salaId, 'entrou', { x: j.x, y: j.y, vida: j.vida, vidaMax: j.vidaMax, pedir: true });
    }


    // arrastar move a arena (no celular ela não cabe inteira)
    this.input.on('pointermove', (ptr) => {
      if (ptr.isDown) {
        const cam = this.cameras.main;
        cam.scrollX -= (ptr.x - ptr.prevPosition.x) / cam.zoom;
        cam.scrollY -= (ptr.y - ptr.prevPosition.y) / cam.zoom;
        this.arrastouEm = this.time.now;
        this.centrarEm({ x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 + this.desvioY }, true);
        return;
      }
      this.hoverCasa(this.casa(ptr.worldX, ptr.worldY));
    });
    this.input.on('pointerup', (ptr) => {
      if (Phaser.Math.Distance.Between(ptr.downX, ptr.downY, ptr.upX, ptr.upY) > 14 * DPR()) return;
      this.clicouCasa(this.casaDoToque(ptr.worldX, ptr.worldY));
    });
    this.input.keyboard.on('keydown', (ev) => {
      const k = ev.key.toLowerCase();
      const n = Number(ev.key);
      if (n >= 1 && n <= j.habilidades.length) this.selecionar(j.habilidades[n - 1]);
      else if (k === 'q') this.beberPocao();
      else if (k === 'r') this.alternarPerigo();
      else if (k === 't') { this.modoRaioX = !this.modoRaioX; this.atualizarTransparenciaHover(this.ultimaCasaHover); this.mensagem(this.modoRaioX ? '👁 Transparência tática ligada (T para desligar).' : '👁 Transparência tática desligada.'); }
      else if (k === 'l') this.alternarLog();
      else if (ev.key === ' ' || ev.key === 'Enter') this.encerrarTurno();
      else if (ev.key === 'Escape') this.selecionar(null);
    });

    this.logCombate = [];
    this.logAberto = false;
    this.hoverHab = null;
    this.criarUi();
    this.enquadrar();
    this.scale.on('resize', aoRedimensionar);
    const botoes = document.getElementById('botoes');
    if (botoes) botoes.style.visibility = 'hidden';
    document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
    const nomesM = this.monstrosIds.map((id) => `${e.atores[id].nome} (Nv ${e.atores[id].nivel})`).join(', ');
    this.registrarLog('sis', `Combate iniciado contra ${nomesM}. Preparação (5s)...`);
    if(this.sessaoPX)this.iniciarPX(); else this.iniciarPreparacao(5);
  }

  async sincronizarPX(cmd) {
    if(!this.sessaoPX || this.fimMostrado) return;
    if(this.pxOcupado) {
      if(!cmd)this.pxPendente=true;
      else if(cmd.op==='cancelar'||this.pxLeitura)this.pxFila=cmd;
      else this.mensagem('Aguardando confirmação da ação…');
      return;
    }
    this.pxLeitura=!cmd;
    const s=this.sessaoPX;
    if(cmd && cmd.op!=='cancelar' && s.ativo!==this.meuIdCombate()) return;
    this.pxOcupado=true;
    if(cmd && cmd.op!=='cancelar'){ this.ocupado=true; this.limparRealces(); }
    try {
      const r=await SOCIAL.pedir(this.dados.mundo,{sala:s.sala,v:s.v,op:cmd?'jogar':'ler',...cmd});
      if(!this.sys?.isActive()||this.sessaoPX!==s)return;
      if(r.erro) {
        this.ocupado=false;
        this.errosPX=(this.errosPX||0)+1;
        this.consultaPX=Date.now()+Math.min(15000,1000*2**Math.min(4,this.errosPX));
        if(cmd)this.pxPendente=true;
        this.mensagem(r.erro.includes('conexão')?'Reconectando à Party…':r.erro);
        if(r.erro.includes('expirada')) this.sairPX({fim:'abandono'});
        this.mostrarRealces();
        return;
      }
      this.errosPX=0;
      this.consultaPX=Date.now()+this.folgaPX();
      if(r.mudou)this.canalPX?.publicar(r.v);
      if(r.fim) return this.sairPX(r.resultado||{fim:'abandono'},REGRAS.rankingDano(r.arena||this.estado,r.membros||s.membros));
      if(typeof r.v==='number' && typeof s.v==='number' && r.v<s.v) return;
      if(r.arena) {
        if(cmd || r.ativo!==this.meuIdCombate()) this.habSelecionada=null;
        this.aplicarPX(r);
      } else {
        if(r.ate && r.agora) this.prazoPX=Date.now()+r.ate-r.agora;
        if(cmd) { this.ocupado=false; if(!this.esperandoAliado) this.mostrarRealces(); }
      }
    } finally {
      if(this.sessaoPX?.sala===s.sala){
        this.pxOcupado=false;
        if(cmd && this.ocupado){this.ocupado=false;if(!this.esperandoAliado && !this.fimMostrado)this.mostrarRealces();}
        const fila=this.pxFila, ler=this.pxPendente;
        this.pxFila=null;this.pxPendente=false;
        const aviso=this.pxAviso;this.pxAviso=null;
        if(aviso)this.receberPX(aviso);
        if((fila||ler)&&!this.fimMostrado)this.time.delayedCall(25,()=>this.sincronizarPX(fila));
      }
    }
  }
  // de quanto em quanto tempo conferir a sala por garantia: menos quando as jogadas já chegam prontas
  folgaPX(){
    if(!this.canalPX?.conectado())return 1500;
    return !this.lutaPX?.entregando()?2500:this.esperandoAliado?5000:9000;
  }
  // a jogada chegou pronta do servidor
  receberPX(n){
    const s=this.sessaoPX;
    if(!s || this.fimMostrado || document.hidden || !(n.v>s.v))return;
    if(this.pxOcupado){if(!(this.pxAviso?.v>=n.v))this.pxAviso=n;return;} // uma ação minha está indo: guarda
    const eu=this.meuIdCombate(), atores=n.arena?.atores;
    // fim da luta ou algo que não entendi: lê a sala, que traz o prêmio e a ficha
    if(n.fim || !atores || !Object.values(atores).some(a=>a.uid===eu)){this.sincronizarPX();return;}
    if(atores.jogador?.uid!==eu){ // cada um se vê como "jogador"
      const outro=atores.jogador, meu=atores[eu];
      if(!meu || !outro){this.sincronizarPX();return;}
      delete atores[eu];
      outro.id=outro.uid;atores[outro.id]=outro;
      meu.id='jogador';atores.jogador=meu;
    }
    if(n.ativo!==eu)this.habSelecionada=null;
    this.aplicarPX({...s,v:n.v,mudou:false,ativo:n.ativo,ate:n.ate,agora:n.agora,arena:n.arena,
      efeitos:(n.efeitos||[]).filter(f=>f.v>s.v),inicio:{...s.inicio,ordem:n.ordem||s.inicio.ordem}});
    this.consultaPX=Date.now()+this.folgaPX();
  }
  sairPX(resultado,ranking=null){
    this.fimMostrado=true;
    clearInterval(this.timerPX);
    this.dados.aoTerminar({fim:resultado.fim,oficial:resultado,ranking:resultado.fim==='abandono'?null:ranking});
  }
  efeitosPartyPX(r,antes) {
    const localizar=a=>this.sprites[a.id]||this.aliados.get(a.uid)?.sprite;
    // golpe avisado na luta em grupo: se a marca antiga sumiu e o chefe não foi interrompido, ela estourou
    for(const m of Object.values(antes.atores)){
      const g=m.golpeAvisado, novo=r.arena.atores[m.id];
      if(m.mortal && novo && novo.vida>0 && (!novo.mortal || novo.mortal.vence!==m.mortal.vence))
        this.animarMortal({ator:m.id,tipoChefe:m.tipo,nome:m.mortal.nome,caem:Object.values(r.arena.atores).filter(a=>a.lado==='jogador'&&a.vida<=0&&antes.atores[a.id]?.vida>0).map(a=>a.id)});
      if(!g || !novo || novo.vida<=0 || m.congelado || m.selado>0 || m.banido || (novo.golpeAvisado && novo.golpeAvisado.vez===g.vez))continue;
      this.animarEstouro({casas:g.casas,ator:m.id,tipoChefe:m.tipo});
    }
    for(const a of Object.values(r.arena.atores)){
      const old=antes.atores[a.id], sprite=localizar(a);
      if(!old || !sprite)continue;
      const delta=a.vida-old.vida;
      if(delta)this.texto(sprite,(delta>0?'+':'')+delta,delta>0?'#82fbc3':'#ff9984',20,-48);
      else if(a.escudo>old.escudo)this.texto(sprite,'+'+(a.escudo-old.escudo)+' escudo','#9fd3ff',16,-48);
      if(delta>0)EFEITOS.cura(this,sprite);
      else if(a.escudo>old.escudo)EFEITOS.redoma(this,sprite);
      if(a.lado==='monstro' && a.vida<=0 && old.vida>0)EFEITOS.desfazer(this,sprite,EFEITOS.monstroElem(a.tipo));
      if(old.x!==a.x || old.y!==a.y){
        const de=this.tela(old.x,old.y), x=sprite.x,y=sprite.y;
        this.tweens.killTweensOf(sprite,'x,y');
        sprite.setPosition(de.x,de.y+6);
        this.tweens.add({targets:sprite,x,y,duration:240,ease:'Sine.easeOut'});
        if(!sprite.visual)EFEITOS.passo(this,sprite,240,a.tipo);
      }
    }
    for(const f of r.efeitos||[]){
      const a=Object.values(r.arena.atores).find(o=>o.uid===f.de||o.id===f.de);
      if(!a)continue;
      this.efeitoNoGrupo(a,localizar(a),f);
      this.registrarLog('sis',a.nome+' · '+f.nome);
    }
  }
  // golpe de alguém do grupo ou de um monstro: só o desenho, sem esperar nem mexer em posição
  efeitoNoGrupo(a,s,f){
    if(!s)return;
    const de=this.tela(a.x,a.y),para=this.tela(f.x,f.y),dist=hexDist(a,f);
    const h=a.uid?Object.values(REGRAS.HABILIDADES).find(o=>o.nome===f.nome&&(!f.cor||o.cor===f.cor)):null;
    const pl=EFEITOS.plano(h,'',a), nada=()=>{};
    const noAlvo=Object.values(this.estado.atores).find(o=>o.x===f.x&&o.y===f.y&&o!==a), alvo=(noAlvo&&(this.sprites[noAlvo.id]||this.aliados.get(noAlvo.uid)?.sprite))||{visual:!0};
    if(h&&(h.alvo==='zona'||h.alvo==='area')){this.efeitoDeArea(a.id,s,h,f,pl).catch(nada);return;}
    if(!dist||(h&&h.alvo==='casa')){EFEITOS.emSi(this,s,h,pl,{x:f.x,y:f.y});return;}
    if(VISUAL.golpear(s,0)){
      const k=s.texture.key, ainda=()=>s.scene&&s.texture.key===k; // andou no meio do golpe: a pose não volta por cima
      this.time.delayedCall(90,()=>ainda()&&VISUAL.golpear(s,1));
      this.time.delayedCall(330,()=>ainda()&&VISUAL.parar(s));
    }
    if(dist>1&&!(h&&(h.avancar||h.teleAdj)))EFEITOS.disparar(this,{x:de.x,y:de.y+6-EFEITOS.alturaDe(s)},{x:para.x,y:para.y+6-EFEITOS.alturaDe(alvo)},h,pl).catch(nada);
    else{const y=para.y+6-EFEITOS.alturaDe(alvo);EFEITOS.corte(this,para.x,y,para.x-de.x,para.y-de.y,pl.elem,{modo:pl.modo});EFEITOS.batida(this,para.x,y,pl.elem);}
  }
  aplicarPX(r) {
    const antes=this.estado;
    this.sessaoPX=r;
    this.estado=r.arena;
    this.turnoAtivoId=r.ativo;
    this.esperandoAliado=r.ativo!==this.meuIdCombate();
    this.ocupado=false;
    this.emPreparacao=false;
    this.prazoPX=Date.now()+r.ate-r.agora;
    for(const a of Object.values(this.estado.atores)){
      if(this.sprites[a.id]){
        this.posicionar(a.id);
        this.sprites[a.id].setVisible(a.vida>0);
      }else if(a.uid){
        if(!this.aliados.has(a.uid)){
          const outroM=this.dados.mundo?.outros?.get(String(a.uid));
          const mem=r.membros?.[a.uid];
          const apAliado=a.aparencia||mem?.aparencia||outroM?.dados?.aparencia||null;
          const corAliado=a.cor||mem?.cor||a.atrib?.primaria||outroM?.dados?.cor||'neutro';
          this.adicionarAliadoArena({...a,de:a.uid,aparencia:apAliado,cor:corAliado});
        }
        const o=this.aliados.get(a.uid), pt=this.tela(a.x,a.y);
        o.x=a.x;o.y=a.y;
        o.sprite.setPosition(pt.x,pt.y+6).setVisible(a.vida>0).setDepth(prof(a.x,a.y)+0.45);
        o.aura.setPosition(pt.x,pt.y+4).setVisible(a.vida>0);
        o.nome.setPosition(pt.x,pt.y-88).setText(a.nome+' · '+a.vida+'/'+a.vidaMax).setVisible(a.vida>0);
      }
    }
    // enfeite não pode segurar a vez: se uma animação falhar, a luta continua
    try {
      this.encararPX(antes && antes!==r.arena?r.efeitos:null);
      if(antes && antes!==r.arena)this.efeitosPartyPX(r,antes);
    } catch(err) { console.error('Erro ao animar a Party:',err); }
    this.desenharChao();
    this.atualizarUi();
    if(!this.esperandoAliado && !this.estado.fim) this.mostrarRealces();
    else this.limparRealces();
    this.mensagem((this.esperandoAliado?'Vez de '+(r.membros?.[r.ativo]?.nome||'Aliado'):'Sua vez')+' · '+Math.max(0,Math.ceil((r.ate-r.agora)/1000))+'s');
  }
  iniciarPX(){
    this.pxFila=null;this.pxPendente=false;this.pxAviso=null;this.errosPX=0;
    this.consultaPX=Date.now()+1800;
    this.aplicarPX(this.sessaoPX);
    this.canalPX=SOCIAL.observar(this.dados.mundo,this.sessaoPX.sala,()=>this.sessaoPX.v,()=>this.sincronizarPX(),()=>this.lutaPX?.entregando()?220:0);
    this.lutaPX=SOCIAL.acompanhar(this.dados.mundo,this.sessaoPX.sala,n=>this.receberPX(n));
    if(this.sessaoPX.mudou)this.canalPX.publicar(this.sessaoPX.v);
    this.timerPX=setInterval(()=>{
      const t=this.ui?.querySelector('[data-turno]');
      if(t)t.textContent='Rodada '+this.estado.turno+' · '+Math.max(0,Math.ceil((this.prazoPX-Date.now())/1000))+'s';
      const agora=Date.now();
      if(document.hidden || this.pxOcupado)return;
      if(agora>=this.consultaPX || (!this.errosPX && agora>=this.prazoPX+150+this.sessaoPX.inicio.ordem.indexOf(this.meuIdCombate())*380)){
        this.consultaPX=agora+2500;
        this.sincronizarPX();
      }
    },800);
    this.events.once('shutdown',()=>{clearInterval(this.timerPX);this.canalPX?.fechar();this.lutaPX?.fechar();});
  }
  iniciarPreparacao(segundos = 5) {
    this.emPreparacao = true;
    this.ocupado = true;
    this.atualizarUi();
    this.desenharPerigo();
    const banner = document.createElement('div');
    banner.className = 'prep-combate';
    banner.innerHTML = `<div class="prep-titulo">⚔ Preparando batalha... <b data-prep-seg>${segundos}s</b></div>
      <div class="prep-barra"><i data-prep-fill></i></div>
      <small>Inspecione os monstros e o alcance (R) antes do Turno 1</small>
      <button type="button" class="btn-skip-prep" data-skip-prep>⚡ Começar Agora</button>`;
    // a caixa fica logo acima das habilidades, seja qual for a altura delas na tela
    const base = this.ui?.querySelector('.base'), alto = base ? innerHeight - base.getBoundingClientRect().top : 0;
    if (alto > 60 && alto < innerHeight * 0.6) banner.style.setProperty('--acima-base', `${Math.round(alto + 8)}px`);
    this.ui?.appendChild(banner);
    const finalizarPrep = () => {
      if (!this.emPreparacao) return;
      clearInterval(this.relogio);
      this.emPreparacao = false;
      banner.remove();
      if (this.aliados && this.aliados.size > 0) {
        const ord = this.ordemTurnosParty();
        this.turnoAtivoId = ord[0];
        this.atualizarOrdemTurnosUi();
        if (this.ehMinhaVezSequencial()) this.comecarTurnoJogador();
        else this.aguardarTurnoAliado(ord[0]);
      } else {
        this.comecarTurnoJogador();
      }
    };
    banner.querySelector('[data-skip-prep]')?.addEventListener('click', finalizarPrep);
    const segEl = banner.querySelector('[data-prep-seg]');
    const fillEl = banner.querySelector('[data-prep-fill]');
    const totalMs = segundos * 1000;
    const inicio = performance.now();
    clearInterval(this.relogio);
    this.relogio = setInterval(() => {
      if (!this.sys || !this.sys.isActive() || this.estado.fim) { clearInterval(this.relogio); banner.remove(); return; }
      const decorrido = performance.now() - inicio;
      const frac = Math.min(1, decorrido / totalMs);
      const rest = Math.max(0, Math.ceil((totalMs - decorrido) / 1000));
      if (segEl) segEl.textContent = `${rest}s`;
      if (fillEl) fillEl.style.width = `${Math.round(frac * 100)}%`;
      const rel = this.ui?.querySelector('[data-relogio]');
      if (rel) rel.textContent = `⏳ ${rest}s`;
      if (decorrido >= totalMs) finalizarPrep();
    }, 100);
  }

  // Zoom sempre inteiro (pixels iguais, sem distorção). Escolhe o zoom em que cabem ~6 casas
  // na largura; se a arena inteira não couber, a câmera acompanha os lutadores e dá para arrastar.
  enquadrar() {
    const e = this.estado, d = DPR();
    // celular deitado: só o meio do topo tira espaço da arena (os cantos ficam ao lado dela)
    const deitado = window.innerHeight <= 500 && window.innerWidth > window.innerHeight;
    const topo = (this.ui?.querySelector(deitado ? '.centro' : '.topo')?.offsetHeight || 60) * d;
    const base = (this.ui?.querySelector('.base')?.offsetHeight || 150) * d;
    this.livre = { w: this.scale.width, h: Math.max(100, this.scale.height - topo - base) };
    const porLargura = this.livre.w / (6 * TILE_W), porAltura = this.livre.h / (7 * LINHA_H + 80);
    const zoom = this.sessaoPX && (porLargura<1.25 || this.livre.h<7*LINHA_H*d) ? Math.max(.72,Math.min(1, this.livre.w/(7*TILE_W), this.livre.h/(7*LINHA_H))) : Math.max(1, Math.floor(Math.min(porLargura, porAltura) + 0.25));
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    // a área livre fica entre as barras: o centro dela está deslocado do centro da tela
    this.desvioY = ((topo + (this.scale.height - base)) / 2 - this.scale.height / 2) / zoom;
    this.centrarEm(this.meioDaLuta(), true);
  }

  meioDaLuta() {
    const a = this.sprites.jogador;
    const vivosM = REGRAS.monstrosVivos(this.estado).map((m) => this.sprites[m.id]).filter(Boolean);
    if (!vivosM.length) return { x: a.x, y: a.y - 24 };
    if(this.sessaoPX && this.aliados?.size) {
      const grupo=[a,...vivosM,...Array.from(this.aliados.values(),o=>o.sprite).filter(s=>s?.visible)];
      const z=this.cameras.main.zoom, foco=this.sprites[this.monstroFoco()?.id];
      const cabe=(l)=>Math.max(...l.map(s=>s.x))-Math.min(...l.map(s=>s.x))<=this.livre.w/z-TILE_W && Math.max(...l.map(s=>s.y))-Math.min(...l.map(s=>s.y))<=this.livre.h/z-TILE_H;
      // grupo espalhado demais para a tela: vale mostrar você e o monstro em foco, senão ele some na ponta
      if(foco && !cabe(grupo)) grupo.splice(0,grupo.length,a,foco);
      const xs=grupo.map(s=>s.x),ys=grupo.map(s=>s.y);
      return {x:(Math.max(...xs)+Math.min(...xs))/2,y:(Math.max(...ys)+Math.min(...ys))/2-32};
    }
    const mx = vivosM.reduce((s, sp) => s + sp.x, 0) / vivosM.length;
    const my = vivosM.reduce((s, sp) => s + sp.y, 0) / vivosM.length;
    return { x: (a.x + mx) / 2, y: (a.y + my) / 2 - 24 };
  }

  // põe o ponto no meio da área livre, sem deixar a câmera sair da arena
  centrarEm(p, direto) {
    const cam = this.cameras.main, e = this.estado, z = cam.zoom;
    const meiaL = this.livre.w / z / 2, meiaA = this.livre.h / z / 2;
    const lim = (v, min, max) => (min > max ? (min + max) / 2 : Math.max(min, Math.min(max, v)));
    const a0 = this.tela(0, 0), a1 = this.tela(e.tamanho - 1, e.tamanho - 1);
    const x = lim(p.x, a0.x - TILE_W / 2 + meiaL - 16, a1.x + TILE_W + 16 - meiaL);
    const y = lim(p.y, a0.y - TILE_H / 2 - 70 + meiaA, a1.y + TILE_H / 2 + 60 - meiaA); // sobra embaixo para o quadro da habilidade
    const alvoX = x - cam.width / 2, alvoY = y - this.desvioY - cam.height / 2;
    if (direto) { cam.scrollX = alvoX; cam.scrollY = alvoY; }
    else { cam.scrollX += (alvoX - cam.scrollX) * 0.08; cam.scrollY += (alvoY - cam.scrollY) * 0.08; }
    // a câmera do mapa (que fica por baixo) acompanha a da luta
    const cm = this.mundo && this.mundo.cameras.main;
    if (cm) { cm.setZoom(cam.zoom); cm.setScroll(cam.scrollX, cam.scrollY); }
  }

  // a câmera segue a luta (menos logo depois de o jogador arrastar)
  update(tempo, dt) {
    this.clarearGigante();
    for (const s of [this.sprites?.jogador, ...[...(this.aliados?.values() || [])].map((o) => o.sprite)]) if (s?.scene) COSMETICO.seguir(s, tempo, dt);
    const mf = this.monstroFoco();
    if (this.sprites && mf && this.sprites[mf.id]) {
      if (!this.espada || !this.espada.scene) {
        this.espada = this.add.image(0, 0, 'espada_alvo').setOrigin(0.5, 1).setDepth(70000).setScale(2);
        this.tweens.add({ targets: this.espada, scaleY: 1.75, duration: 420, yoyo: true, repeat: -1 });
      }
      const mo = this.sprites[mf.id];
      this.espada.setVisible(mf.vida > 0 && mo.visible && mo.alpha > 0.3 && !this.estado.fim).setPosition(mo.x, mo.y - (mo.displayHeight || 40) * mo.originY - 10);
    }
    if (!this.sprites || !this.livre || tempo - (this.arrastouEm || -9999) < 2500) return;
    this.centrarEm(this.meioDaLuta(), false);
  }

  posicionar(id) {
    const a = this.estado.atores[id];
    const p = this.tela(a.x, a.y);
    this.sprites[id].setPosition(p.x, p.y + 6).setDepth(prof(a.x, a.y) + 0.5);
    this.escudos[id].setPosition(p.x, p.y - 16).setDepth(prof(a.x, a.y) + 0.6);
    if (id === 'jogador' && this.auraJogador && this.auraJogador.scene) {
      this.auraJogador.setPosition(p.x, p.y + 4).setDepth(prof(a.x, a.y) - 0.1);
    }
    this.marcasGigante?.[id]?.por(p.x, p.y, prof(a.x, a.y));
    if (this.aneisInimigos && this.aneisInimigos[id]) {
      this.aneisInimigos[id].setPosition(p.x, p.y + 4).setDepth(prof(a.x, a.y) - 0.1);
    }
  }

  // Vira o ator (jogador ou monstro) para olhar na direção do oponente
  virarPara(id, outroId) {
    const s = this.sprites && this.sprites[id], o = this.sprites && this.sprites[outroId];
    if (!s || !o) return;
    if (s.visual) VISUAL.virar(s, o.x - s.x, o.y - s.y);
    else if (o.x !== s.x) virarMonstro(s, o.x > s.x); // sprites de monstros olham para a esquerda por padrão
  }

  // Vira o ator para uma casa da arena (habilidade em casa vazia, armadilha, totem, área)
  virarParaCasa(id, x, y) {
    const a = this.estado.atores[id], s = this.sprites?.[id] || this.aliados?.get(a?.uid)?.sprite;
    if (!a || !s || (a.x === x && a.y === y)) return;
    const de = this.tela(a.x, a.y), p = this.tela(x, y);
    if (s.visual) VISUAL.virar(s, p.x - de.x, p.y - de.y);
    else if (p.x !== de.x) virarMonstro(s, p.x > de.x);
  }

  // Depois de um movimento: o jogador olha para quem ele está atacando (ou para o monstro focado) e os monstros olham para ele
  encarar() {
    const ultimo = this.estado.atores[this.olharId];
    this.virarPara('jogador', ultimo && ultimo.vida > 0 ? ultimo.id : this.monstroFoco().id);
    for (const mid of this.monstrosIds) this.virarMonstroCerto(mid);
  }

  // O desenho olha para o mesmo lado que a conta do flanco: quem o monstro atacou por último. Ele só se vira na vez dele.
  virarMonstroCerto(mid) {
    const m = this.estado.atores[mid];
    if (m?.olha == null) return this.virarPara(mid, 'jogador');
    const c = hexPasso(m, m.olha);
    this.virarParaCasa(mid, c.x, c.y);
  }

  // As três casas atrás do monstro em foco, para quem bate de perto saber onde pisar
  desenharCostas() {
    const g = this.camadaCostas ||= this.add.graphics().setDepth(-8950), e = this.estado, j = e.atores.jogador, m = this.monstroFoco();
    g.clear();
    if (e.fim || e.vez !== 'jogador' || !m || m.vida <= 0 || m.olha == null || !['lamina', 'guardiao'].includes(j.classe) || j.vida <= 0 || hexDist(j, m) > 4) return;
    for (const c of hexVizinhos(m)) {
      if (c.x < 0 || c.y < 0 || c.x >= e.tamanho || c.y >= e.tamanho || e.casas[c.y][c.x] || !REGRAS.nasCostas(c, m)) continue;
      const p = this.tela(c.x, c.y);
      g.fillStyle(0xffd76a, 0.13); g.fillPoints(pontosHex(p.x, p.y, 7), true);
      g.lineStyle(2, 0xffd76a, 0.6); g.strokePoints(pontosHex(p.x, p.y, 7), true);
    }
  }

  // Luta em grupo: cada um olha para o último alvo que atacou; sem alvo, para o inimigo mais perto
  encararPX(efeitos) {
    const todos = Object.values(this.estado.atores), vivos = todos.filter((a) => a.vida > 0), mem = this.olharPX ||= new Map();
    for (const f of efeitos || []) {
      const a = todos.find((o) => o.uid === f.de || o.id === f.de);
      if (a && (a.x !== f.x || a.y !== f.y)) mem.set(a.uid || a.id, { x: f.x, y: f.y, turno: this.estado.turno });
    }
    for (const a of vivos) {
      if (a.lado === 'monstro' && a.olha != null) { this.virarMonstroCerto(a.id); continue; }
      const m = mem.get(a.uid || a.id);
      if (m && this.estado.turno - m.turno <= 1) { this.virarParaCasa(a.id, m.x, m.y); continue; }
      const perto = vivos.filter((o) => o.lado !== a.lado).sort((p, q) => hexDist(a, p) - hexDist(a, q))[0];
      if (perto) this.virarParaCasa(a.id, perto.x, perto.y);
    }
  }

  // ---------- Interface HTML ----------

  criarUi() {
    const e = this.estado, j = e.atores.jogador;
    const ui = document.createElement('div');
    ui.id = 'ui-combate';
    ui.className = 'em-luta';
    const botoes = j.habilidades.map((id, i) => {
      const h = REGRAS.HABILIDADES[id];
      const alc = h.alcance ? (h.alcance[0] === h.alcance[1] ? `alcance ${h.alcance[0]}` : `alcance ${h.alcance[0]} a ${h.alcance[1]}`)
        : (h.alvo === 'area' ? 'ao redor' : 'em si');
      const alcTxt = h.alvo === 'zona' ? `área de 7 casas a ${h.alcance[0]}-${h.alcance[1]}` : null;
      const icone = h.icone ? `<img src="arte/habilidades/${h.icone}.png" alt="">` : '';
      const cor = { neutra: '#8a857c', rubro: '#d9573f', anil: '#7da6d8', aureo: '#e2c77e', violeta: '#a88ad0' }[h.cor] || '#8a857c';
      return `<button class="hab compacta" style="--c:${cor}" data-hab="${id}" title="${h.nome}: ${h.desc} (${alcTxt || alc})" aria-label="${h.nome}">${icone}<kbd>${i + 1}</kbd><span class="custo">${h.custo}</span><span class="rec" data-info></span></button>`;
    }).join('');
    ui.innerHTML = `
      <div class="topo">
        <div class="lado">
          <span class="nome" data-n="jogador"></span>
          <div class="barra"><i data-v="jogador"></i><span class="hp-txt" data-hp="jogador"></span></div>
          <div class="barra escudo" data-esc-box="jogador" hidden><i data-esc="jogador"></i><span class="hp-txt" data-esc-txt="jogador"></span></div>
          <div class="ficha-combate" data-ficha-j></div>
          <div class="pills-status" data-pills="jogador"></div>
        </div>
        <div class="centro">
          <strong data-vez></strong>
          <div class="centro-meta"><span class="tag-turno" data-turno>T1</span><span data-relogio></span><span class="tag-dist" data-dist>📏 —</span></div>
          <div class="tag-combo" data-combo hidden></div>
          <div class="centro-btns">
            <button class="btn-log" data-btn-log title="Registro e dados da luta (L)">📜 Log</button>
            <button class="btn-fugir" data-fugir title="Recuar da luta e voltar ao início da região">Fugir</button>
          </div>
        </div>
        <div class="lado direita">
          <span class="nome" data-n="monstro"></span>
          <div class="grupo-monstros" data-grupo-monstros hidden></div>
          <div class="barra monstro"><i data-v="monstro"></i><span class="hp-txt" data-hp="monstro"></span></div>
          <div class="barra escudo" data-esc-box="monstro" hidden><i data-esc="monstro"></i><span class="hp-txt" data-esc-txt="monstro"></span></div>
          <div class="meta-monstro"><span class="nv-monstro" data-nv-m></span><div class="energia mini" data-energia-monstro></div><span class="res-monstro" data-res></span></div>
          <div class="botoes-monstro">
            <button class="ver-perigo" data-perigo title="Mostrar onde o monstro te alcança no próximo turno (R)">Alcance</button>
            <button class="ver-perigo" data-ver-ficha aria-expanded="false" title="Ataque, especial, fraquezas e resistências do monstro">Ficha</button>
          </div>
          <span class="tag-intent" data-intent hidden></span>
          <div class="pills-status dir" data-pills="monstro"></div>
          <div class="ficha-monstro moldura" data-ficha-m hidden></div>
        </div>
      </div>
      <div class="barra-ordem-party" data-ordem-party hidden></div>
      <div class="aviso-mortal" data-mortal role="status" hidden></div>
      <div class="log-combate moldura" data-log-painel hidden>
        <div class="log-topo"><b>Registro &amp; Dados</b><button type="button" data-log-fechar>×</button></div>
        <div class="log-stats" data-log-stats></div>
        <div class="log-lista" data-log-lista></div>
      </div>
      <div class="base">
        <div class="preview-hab" data-preview hidden></div>
        <div class="energia" data-energia></div>
        <div class="acoes">${botoes}<button class="hab compacta pocao" data-pocao style="--c:#d9473a" title="Poção de vida (Q): cura ${Math.round(REGRAS.POCAO.cura * 100)}% da vida (${REGRAS.POCAO.custo} de energia, até ${REGRAS.POCAO.maxPorLuta} por luta)" aria-label="Poção de vida"><px-i style="--i:${ICONES.LISTA.indexOf('pocao')}"></px-i><kbd>Q</kbd><span class="custo">2</span><span class="qtd" data-qtd></span></button><button data-fim class="fim redondo" title="Passar turno (Espaço)" aria-label="Passar turno">⏭</button></div>
        <p class="msg" data-msg></p>
      </div>`;
    document.body.appendChild(ui);
    this.ui = ui;
    ui.querySelector('[data-n="jogador"]').innerHTML = `${j.nome} · Nv ${j.nivel}${j.subclasse ? ` <span class="subclasse">${j.subclasse}</span>` : ''}`;
    const cfgM = REGRAS.MONSTROS[e.atores.monstro.tipo] || {};
    const prefChefe = cfgM.chefe ? '☠ ' : cfgM.minichefe ? '★ ' : '';
    ui.querySelector('[data-n="monstro"]').textContent = `${prefChefe}${e.atores.monstro.nome}`;
    ui.querySelectorAll('[data-hab]').forEach((b) => {
      b.addEventListener('click', () => this.selecionar(b.dataset.hab));
      b.addEventListener('mouseenter', () => { this.hoverHab = b.dataset.hab; this.atualizarPreview(); });
      b.addEventListener('mouseleave', () => { if (this.hoverHab === b.dataset.hab) { this.hoverHab = null; this.atualizarPreview(); } });
    });
    const bPocao = ui.querySelector('[data-pocao]');
    bPocao.addEventListener('click', () => this.beberPocao());
    bPocao.addEventListener('mouseenter', () => { this.hoverHab = '__pocao'; this.atualizarPreview(); });
    bPocao.addEventListener('mouseleave', () => { if (this.hoverHab === '__pocao') { this.hoverHab = null; this.atualizarPreview(); } });
    ui.querySelector('[data-fim]').addEventListener('click', () => this.encerrarTurno());
    const btnPerigo = ui.querySelector('[data-perigo]');
    btnPerigo.addEventListener('click', () => this.alternarPerigo());
    const btnFicha = ui.querySelector('[data-ver-ficha]'), fichaM = ui.querySelector('[data-ficha-m]');
    const abrirFicha = (sim) => { fichaM.hidden = !sim; btnFicha.classList.toggle('ativo', sim); btnFicha.setAttribute('aria-expanded', sim); };
    btnFicha.addEventListener('click', () => abrirFicha(fichaM.hidden));
    fichaM.addEventListener('click', () => abrirFicha(false));
    btnPerigo.addEventListener('mouseenter', () => { this.hoverPerigoId = '__todos'; this.desenharPerigo(); });
    btnPerigo.addEventListener('mouseleave', () => { if (this.hoverPerigoId === '__todos') { this.hoverPerigoId = null; this.desenharPerigo(); } });
    ui.querySelector('[data-btn-log]').addEventListener('click', () => this.alternarLog());
    ui.querySelector('[data-log-fechar]').addEventListener('click', () => this.alternarLog(false));
    const btnFugir = ui.querySelector('[data-fugir]');
    this.confirmarFugaEm = 0;
    btnFugir.addEventListener('click', () => {
      if (this.estado.fim || this.ocupado || this.fimMostrado) return;
      const agora = Date.now();
      if (agora - this.confirmarFugaEm > 3200) {
        this.confirmarFugaEm = agora;
        btnFugir.textContent = 'Confirmar?';
        btnFugir.classList.add('confirmar');
        setTimeout(() => { if (Date.now() - this.confirmarFugaEm >= 3100 && btnFugir.isConnected) { btnFugir.textContent = 'Fugir'; btnFugir.classList.remove('confirmar'); } }, 3250);
        return;
      }
      if(this.sessaoPX){if(window.confirm('Sair sem recompensas? Os demais jogadores continuam na batalha.'))return this.sincronizarPX({op:'cancelar'});return;}
      this.fimMostrado = true;
      clearInterval(this.relogio);
      this.relogio = null;
      clearTimeout(this.timerEsperaAliado);
      this.timerEsperaAliado = null;
      btnFugir.disabled = true;
      this.dados.aoTerminar({ fim: 'abandono', xp: 0, drops: {}, jogadas: this.jogadas });
    });
    this.atualizarUi();
  }

  statusPillsHtml(a) {
    const p = [];
    const pill = (cls, txt) => p.push(`<span class="st-pill ${cls}">${txt}</span>`);
    if (a.guardaAtiva) pill('buff', '🛡 Guarda -15%');
    if (a.focoCrit > 0) pill('buff', `🎯 Foco +${Math.round(a.focoCrit * 100)}% Crit`);
    if (a.proximoBonus > 0) pill('buff', `🔥 +${Math.round(a.proximoBonus * 100)}% Dano`);
    if (a.reflexo > 0) pill('buff', `✴ Reflexo ${Math.round(a.reflexo * 100)}%`);
    if (a.copias > 0) pill('buff', `👥 ${a.copias} cópia(s)`);
    if (a.regen && a.regen.length) pill('buff', '💚 Regen');
    if (a.invisivel) pill('buff', '👁 Sombras');
    if (a.reerguer) pill('buff', '✦ Reerguer');
    if (a.lentidao > 0) pill('debuff', `❄ -${a.lentidao} EN`);
    if (a.sangramento) pill('debuff', `🩸 Sangr.${a.sangramento.pilhas > 1 ? ' x' + a.sangramento.pilhas : ''} ${a.sangramento.turnos}t`);
    if (a.queimadura) pill('debuff', `🔥 Queim. ${a.queimadura.turnos}t`);
    if (a.veneno > 0) pill('debuff', `☠ Veneno ${a.veneno}`);
    if (a.brasas > 0) pill('debuff', `💥 ${a.brasas}/5 Brasas`);
    if (a.corrosao) pill('debuff', `🧪 Corroído x${a.corrosao.pilhas}`);
    if (a.frio > 0) pill('debuff', `❄ Frio ${a.frio}/3`);
    if (a.congelado) pill('debuff', a.banido ? '🌀 Fora da luta' : a.danoAtrasado ? '🌀 Vazio' : '🧊 Congelado');
    if (a.meiaForca) pill('debuff', '🧊 Meia força');
    if (a.lado === 'monstro' && this.estado) {
      const t = this.estado.turno;
      if (a.fraco >= t) pill('debuff', '⬇ Desafiado -20%');
      if (a.vapor >= t) pill('debuff', '♨ Vapor -15%');
      if (a.anuncio >= t) pill('debuff', '☠ Morte anunciada');
    }
    for (const b in a.buffs || {}) if (NOME_BUFF[b] && a.buffs[b] > 0) pill('buff', `✦ ${NOME_BUFF[b]} ${a.buffs[b]}t`);
    if (a.enraizado || a.preso) pill('debuff', '🌿 Enraizado');
    if (a.selado) pill('debuff', '🔒 Sem especial');
    if (a.confuso) pill('debuff', '💫 Sem rumo');
    if (a.cego) pill('debuff', '👁‍🗨 Cego');
    if (a.marca) pill('debuff', '☀ Selado +15%');
    return p.join('');
  }

  registrarLog(tipo, txt) {
    if (!this.logCombate) this.logCombate = [];
    const t = this.estado ? this.estado.turno : 1;
    this.logCombate.push({ t, tipo, txt });
    if (this.logCombate.length > 60) this.logCombate.shift();
    this.atualizarLogUi();
  }

  alternarLog(forcar) {
    this.logAberto = forcar !== undefined ? !!forcar : !this.logAberto;
    const p = this.ui?.querySelector('[data-log-painel]');
    if (p) p.hidden = !this.logAberto;
    this.ui?.querySelector('[data-btn-log]')?.classList.toggle('ativo', this.logAberto);
    if (this.logAberto) this.atualizarLogUi();
  }

  atualizarLogUi() {
    if (!this.ui) return;
    const s = this.estado?.stats || {};
    const turnos = Math.max(1, this.estado?.turno || 1);
    const dpt = Math.round((s.danoCausado || 0) / turnos);
    const elStats = this.ui.querySelector('[data-log-stats]');
    if (elStats) {
      elStats.innerHTML = `<span>⚔ Dano: <b>${s.danoCausado || 0}</b> (${dpt}/t)</span><span>💥 Crits: <b>${s.criticos || 0}</b></span><span>🛡 Mitig: <b>${s.danoAbsorvido || 0}</b></span><span>💚 Cura: <b>${s.curaTotal || 0}</b></span><span>🔥 Combo Máx: <b>x${s.comboMax || 0}</b></span><span>✦ Runas: <b>${s.runas || 0}</b></span>`;
    }
    const lista = this.ui.querySelector('[data-log-lista]');
    if (lista) {
      lista.innerHTML = (this.logCombate || []).map((l) => `<div class="log-item ${l.tipo}"><small>T${l.t}</small> ${l.txt}</div>`).join('');
      lista.scrollTop = lista.scrollHeight;
    }
  }

  atualizarPreview() {
    const el = this.ui?.querySelector('[data-preview]');
    if (!el || !this.estado) return;
    const alvoId = this.hoverHab || this.habSelecionada;
    if (!alvoId || this.estado.fim) { el.hidden = true; return; }
    const e = this.estado, j = e.atores.jogador;
    if (alvoId === '__pocao') {
      const cura = Math.round(j.vidaMax * REGRAS.POCAO.cura);
      el.hidden = false;
      el.innerHTML = `<div class="pv-topo"><b>🧪 Poção de Vida</b><span>2 EN · Restam ${j.pocoes || 0}</span></div><div class="pv-nums"><span class="pv-cura">+${cura} Vida (${Math.round(REGRAS.POCAO.cura * 100)}% Máx)</span></div>`;
      return;
    }
    const h = REGRAS.HABILIDADES[alvoId];
    if (!h) { el.hidden = true; return; }
    const est = REGRAS.estimarHabilidade(e, 'jogador', alvoId, this.monstroFoco()?.id) || {};
    const [a0, a1] = REGRAS.alcanceReal(j, h);
    const alcTxt = h.alvo === 'si' ? 'Em si' : h.alvo === 'area' ? `Área r=${h.raioArea || 1}` : h.alvo === 'zona' ? `Zona 7 casas (${a0}–${a1})` : (a0 === a1 ? `Alc ${a1}` : `Alc ${a0}–${a1}`);
    const tags = [`${h.custo} EN`, alcTxt];
    if (h.alvo === 'area' || h.alvo === 'zona') tags.push('💥 AoE');
    if (h.recarga) tags.push(`Rec ${h.recarga}t`);
    if (h.linha) tags.push('↔ Linha');
    if (h.visao) tags.push('👁 Visão');
    const nums = [];
    if (est.dano) {
      const tagEl = est.deltaElem > 0 ? ` <em class="pv-bom">▲+${est.deltaElem}%</em>` : est.deltaElem < 0 ? ` <em class="pv-ruim">▼${est.deltaElem}%</em>` : '';
      nums.push(`<span class="pv-dano">⚔ ${est.dano[0]}–${est.dano[1]}${h.golpes > 1 ? ` ×${h.golpes}` : ''}${tagEl}</span>`);
      if (est.danoCrit) nums.push(`<span class="pv-crit">💥 ${est.critPct}% Crit (${est.danoCrit[0]}–${est.danoCrit[1]})${est.cascaDura ? ' <em class="pv-ruim">casca dura</em>' : ''}</span>`);
    }
    if (est.escudo) nums.push(`<span class="pv-esc">🛡 ${est.escudo[0]}–${est.escudo[1]}</span>`);
    if (est.cura) nums.push(`<span class="pv-cura">💚 ${est.cura[0]}–${est.cura[1]}</span>`);
    if (est.ressonancia) nums.push('<span class="pv-res">✦ Ressonância (+1 EN!)</span>');
    if (est.costas) nums.push('<span class="pv-buff">⚡ Pelas costas (+18% dano, +15% crítico)</span>');
    else if (est.flanco) nums.push('<span class="pv-buff">⚡ Flanco (+12% crítico)</span>');
    if (est.comboBonus > 0) nums.push(`<span class="pv-buff">🔥 Combo +${est.comboBonus}%</span>`);
    el.hidden = false;
    el.innerHTML = `<div class="pv-topo"><b>${h.nome}</b><span>${tags.join(' · ')}</span></div><div class="pv-nums">${nums.join('')}</div><small>${h.desc}</small>`;
  }

  atualizarTransparenciaHover(c) {
    if (!this.estado || !this.sprites) return;
    const e = this.estado;
    this.clarearGigante();
    const valido = !!(c && c.x >= 0 && c.y >= 0 && c.x < e.tamanho && c.y < e.tamanho);
    const cp = valido ? this.tela(c.x, c.y) : null;
    for (const a of Object.values(e.atores)) {
      const sp = this.sprites[a.id] || (a.uid && this.aliados?.get(a.uid)?.sprite);
      if (!sp || !sp.scene || a.vida <= 0) continue;
      if (REGRAS.MONSTROS[a.tipo]?.mundial) continue; // o gigante tem a conta dele
      let alpha = a.invisivel ? 0.35 : (this.modoRaioX ? 0.45 : 1);
      if (cp) {
        const pt = this.tela(a.x, a.y);
        const mesmaCasa = a.x === c.x && a.y === c.y;
        const escA = a.tipo ? escalaMonstro(a.tipo) : 1;
        const alcY = escA >= 1.8 ? 240 : 135;
        const alcX = escA >= 1.8 ? 96 : 58;
        const cobreCasa = pt.y >= cp.y - 12 && pt.y <= cp.y + alcY && Math.abs(pt.x - cp.x) <= alcX;
        if (mesmaCasa || cobreCasa) alpha = Math.min(alpha, 0.36);
      }
      if (sp.alpha !== alpha) sp.setAlpha(alpha);
    }
  }

  // Chefão gigante: fica transparente quando cobre um jogador, a casa apontada ou o chão marcado para o golpe
  clarearGigante() {
    const e = this.estado, g = e && REGRAS.monstrosVivos(e).find((m) => REGRAS.MONSTROS[m.tipo]?.mundial), s = g && this.sprites?.[g.id];
    if (!s?.scene) return;
    const L = s.displayWidth * 0.42, A = s.displayHeight * 0.86, cobre = (c) => { const p = this.tela(c.x, c.y); return p.y < s.y - 8 && p.y > s.y - A && Math.abs(p.x - s.x) < L; };
    const gente = Object.values(e.atores).some((a) => a.lado !== 'monstro' && a.vida > 0 && cobre(a)), segura = (g.mortal?.casas || []).some(cobre), chao = (g.golpeAvisado?.casas || []).some(cobre) || (this.ultimaCasaHover && cobre(this.ultimaCasaHover));
    const alvo = this.modoRaioX || gente || segura ? 0.4 : chao ? 0.55 : 1;
    if (Math.abs(s.alpha - alvo) > 0.01) s.setAlpha(s.alpha + (alvo - s.alpha) * 0.25);
  }

  hoverCasa(c) {
    this.ultimaCasaHover = c;
    this.atualizarTransparenciaHover(c);
    if (!this.estado || this.estado.fim || (this.ocupado && !this.emPreparacao) || this.estado.vez !== 'jogador') return;
    const e = this.estado, j = e.atores.jogador;
    if (!c || c.x < 0 || c.y < 0 || c.x >= e.tamanho || c.y >= e.tamanho) {
      if (this.hoverPerigoId && this.hoverPerigoId !== '__todos') { this.hoverPerigoId = null; this.desenharPerigo(); }
      return;
    }
    const monHover = REGRAS.monstrosVivos(e).find((m) => m.x === c.x && m.y === c.y);
    const novoHover = monHover ? monHover.id : null;
    if (this.hoverPerigoId !== novoHover && this.hoverPerigoId !== '__todos') {
      this.hoverPerigoId = novoHover;
      this.desenharPerigo();
    }
    if (this.habSelecionada) return;
    const k = REGRAS.chave(c.x, c.y);
    const chao = e.chao && e.chao[k];
    const custo = REGRAS.alcancaveis(e, j).get(k);
    const partes = [];
    if (monHover) {
      const cfgM = REGRAS.MONSTROS[monHover.tipo] || {};
      const atq = cfgM.ataque;
      partes.push(`🎯 ${monHover.nome} (Nv ${monHover.nivel}) · Alc ${atq ? `${atq.alcance[0]}–${atq.alcance[1]}` : '?'} · área vermelha = alcance dele`);
    }
    if (chao && chao.runa && REGRAS.RUNAS_INFO[chao.runa]) {
      const ri = REGRAS.RUNAS_INFO[chao.runa];
      partes.push(`✦ ${ri.nome}: ${ri.desc}`);
    }
    if (chao && chao.chamas) partes.push('🔥 Chamas (-4 vida/t)');
    if (chao && chao.gelo) partes.push('❄ Gelo (inimigo ganha 1 de frio)');
    if (chao && chao.poca) partes.push('💧 Poça (o frio vale em dobro)');
    if (chao && chao.nevoa) partes.push('🌫 Névoa (1 de frio e 1 dose por turno)');
    if (chao && chao.nuvem) partes.push('☠ Esporos (1 dose por turno)');
    if (chao && chao.fogoFatuo) partes.push('🔥 Fogo-fátuo (queima e envenena)');
    if (chao && chao.fonte) partes.push(`⛲ Fonte (cura ${chao.fonte.cura} por turno)`);
    if (chao && chao.santuario) partes.push('☀ Santuário (cura e protege 20%)');
    if (chao && chao.muro) partes.push('🧊 Muro (ninguém passa)');
    if (chao && chao.invocacao) partes.push(`✦ ${chao.invocacao.nome} (${chao.invocacao.turnos}t)`);
    if (chao && chao.espinho) partes.push('🌿 Espinhos (-5 vida, -2 EN)');
    if (chao && chao.estandarte) partes.push('🚩 Estandarte (até 2 casas: -15% de dano sofrido, +10% de dano e cura)');
    if (custo !== undefined) {
      partes.push(`🥾 Mover: ${custo} EN${(j.passosTurno || 0) + custo >= 2 ? ' (ativa Flanco +12% Crit!)' : ''}`);
      const atras = this.monstroFoco();
      if (atras?.vida > 0 && atras.olha != null && hexDist(c, atras) === 1 && REGRAS.nasCostas(c, atras)) partes.push(j.classe === 'lamina' ? '⚡ Costas do monstro: +18% dano e +15% crítico' : '⚡ Costas do monstro: +12% crítico');
    }
    if (partes.length) this.mensagem(partes.join(' · '));
  }

  atualizarUi() {
    const e = this.estado, ui = this.ui;
    const j = e.atores.jogador, mo = this.monstroFoco();
    this.desenharCostas();
    const cfgFoco = REGRAS.MONSTROS[mo.tipo] || {};
    const prefChefe = cfgFoco.chefe ? '☠ ' : cfgFoco.minichefe ? '★ ' : '';
    const pTam = this.dados.partyTam || 1;
    ui.querySelector('[data-n="monstro"]').innerHTML = `<span>${pTam > 1 ? `🤝x${pTam} ` : ''}${prefChefe}${mo.nome}</span>`;
    ui.querySelector('[data-nv-m]').textContent = `Nv ${mo.nivel}`;

    const boxGrupo = ui.querySelector('[data-grupo-monstros]');
    if (boxGrupo) {
      if (this.monstrosIds.length > 1) {
        boxGrupo.hidden = false;
        boxGrupo.innerHTML = this.monstrosIds.map((mid, idx) => {
          const m = e.atores[mid];
          const pct = Math.round(100 * m.vida / Math.max(1, m.vidaMax));
          return `<button type="button" class="mini-mon ${mid === mo.id ? 'foco' : ''} ${m.vida <= 0 ? 'morto' : ''}" data-focar="${mid}">
            <span>${idx + 1}. ${m.nome}</span>
            <i><b style="width:${pct}%"></b></i>
            ${m.escudo > 0 ? `<em class="mini-esc">🛡${m.escudo}</em>` : ''}
          </button>`;
        }).join('');
        boxGrupo.querySelectorAll('[data-focar]').forEach((b) => {
          b.onclick = () => { this.alvoFoco = b.dataset.focar; this.atualizarUi(); };
          b.onmouseenter = () => { this.hoverPerigoId = b.dataset.focar; this.desenharPerigo(); };
          b.onmouseleave = () => { if (this.hoverPerigoId === b.dataset.focar) { this.hoverPerigoId = null; this.desenharPerigo(); } };
        });
      } else boxGrupo.hidden = true;
    }

    const atualizarBarraAtor = (slot, a) => {
      ui.querySelector(`[data-v="${slot}"]`).style.width = (100 * a.vida / Math.max(1, a.vidaMax)) + '%';
      const pct = Math.round(100 * a.vida / Math.max(1, a.vidaMax));
      const hpEl = ui.querySelector(`[data-hp="${slot}"]`);
      if (hpEl) hpEl.textContent = `${a.vida}/${a.vidaMax} · ${pct}%`;
      const escBox = ui.querySelector(`[data-esc-box="${slot}"]`);
      if (escBox) {
        escBox.hidden = !(a.escudo > 0 && a.vida > 0);
        if (!escBox.hidden) {
          const escW = Math.min(100, Math.round(100 * a.escudo / Math.max(1, a.vidaMax * 0.5)));
          ui.querySelector(`[data-esc="${slot}"]`).style.width = escW + '%';
          ui.querySelector(`[data-esc-txt="${slot}"]`).textContent = `🛡 Escudo ${a.escudo}`;
        }
      }
      const pillsEl = ui.querySelector(`[data-pills="${slot}"]`);
      if (pillsEl) pillsEl.innerHTML = this.statusPillsHtml(a);
    };
    atualizarBarraAtor('jogador', j);
    atualizarBarraAtor('monstro', mo);
    this.escudos.jogador.setVisible(j.escudo > 0 && j.vida > 0);
    for (const mid of this.monstrosIds) {
      const m = e.atores[mid];
      if (this.escudos[mid]) this.escudos[mid].setVisible(m.escudo > 0 && m.vida > 0);
      if (this.aneisInimigos && this.aneisInimigos[mid]) {
        const vivo = m.vida > 0 && !e.fim;
        this.aneisInimigos[mid].setVisible(vivo && !this.marcasGigante?.[mid]); // no gigante, a casa marcada no chão já diz onde ele está
        this.marcasGigante?.[mid]?.setVisible(vivo);
        this.aneisInimigos[mid].setStrokeStyle(mid === mo.id ? 2.5 : 1.5, mid === mo.id ? 0xff4444 : 0xd05858, mid === mo.id ? 0.95 : 0.65);
      }
    }
    const fichaEl = ui.querySelector('[data-ficha-j]');
    if (fichaEl && j.atrib) {
      const a = j.atrib;
      const itens = [
        `⚔ x${a.multDano.toFixed(2)}`,
        `💥 ${Math.round((a.critico + (j.focoCrit || 0)) * 100)}%`,
        `🛡 ${Math.round(((a.reducao || 0) + (j.guardaAtiva ? REGRAS.DEFESA.reducaoProx : 0)) * 100)}%`,
      ];
      if (a.roubo > 0) itens.push(`🩸 ${Math.round(a.roubo * 100)}%`);
      fichaEl.textContent = itens.join('\u2002');
    }
    const minhaVez = e.vez === 'jogador' && !e.fim && !this.esperandoAliado;
    const vezTxt = e.fim ? '' : (this.esperandoAliado
      ? `⏳ Turno de ${this.aliados?.get(this.turnoAtivoId)?.nomeTxt || 'Aliado'}`
      : (minhaVez ? 'Seu turno' : 'Turno do monstro'));
    ui.querySelector('[data-vez]').textContent = vezTxt;
    this.atualizarOrdemTurnosUi();
    const tEl = ui.querySelector('[data-turno]');
    if (tEl) tEl.textContent = (this.dados.torre ? `Andar ${this.dados.torre.andar} · ` : '') + `Turno ${e.turno || 1}` + (this.dados.torre && e.turno >= REGRAS.TORRE.FURIA_EM ? ' · Fúria' : '');
    const dEl = ui.querySelector('[data-dist]');
    if (dEl) dEl.textContent = `📏 ${hexDist(j, mo)} casa(s)`;
    const cEl = ui.querySelector('[data-combo]');
    if (cEl) {
      if (j.combo >= 2 && !e.fim) {
        const bonus = Math.min(4, j.combo - 1) * 6;
        cEl.hidden = false;
        cEl.textContent = `🔥 COMBO x${j.combo} (+${bonus}% dano)`;
      } else cEl.hidden = true;
    }
    ui.querySelector('[data-energia]').classList.toggle('cheia-de', Math.max(j.energiaMax, j.energia) > 13);
    ui.querySelector('[data-energia]').innerHTML =
      Array.from({ length: Math.max(j.energiaMax, j.energia) }, (_, i) => `<span class="${i < j.energia ? 'cheia' : ''}"></span>`).join('')
      + `<em>⚡ ${j.energia}/${j.energiaMax} energia</em>`;
    // energia do monstro: a de agora no turno dele; no seu turno, a que ele terá no próximo
    const enM = e.vez === 'monstro' ? mo.energia : REGRAS.energiaProximoTurno(mo);
    const cfgM = REGRAS.MONSTROS[mo.tipo] || {};
    ui.querySelector('[data-energia-monstro]').innerHTML =
      Array.from({ length: Math.max(mo.energiaMax, enM) }, (_, i) => `<span class="${i < enM ? 'cheia' : ''}"></span>`).join('') + `<em title="Energia do monstro no próximo turno dele">⚡${enM}/${mo.energiaMax}</em>`;
    const linhas = [], multM = (mo.atrib?.multDano || 1) * (mo.enfurecido && mo.furia ? 1 + mo.furia : 1);
    // alcance, dano e custo do ataque do monstro + especial
    if (cfgM.ataque) {
      const a = cfgM.ataque;
      const d0 = Math.round(a.dano[0] * multM), d1 = Math.round(a.dano[1] * multM);
      const alcStr = a.alcance[0] === a.alcance[1] ? `${a.alcance[1]}` : `${a.alcance[0]}–${a.alcance[1]}`;
      linhas.push(['Ataque', `${d0}–${d1} de dano`, `alcance ${alcStr} · gasta ⚡${a.custo}`]);
    }
    const elIntent = ui.querySelector('[data-intent]');
    if (elIntent) {
      const esp = REGRAS.especialInfo && REGRAS.especialInfo(mo);
      if (esp && !e.fim) {
        const alcE = esp.alcance[0] === esp.alcance[1] ? `${esp.alcance[1]}` : `${esp.alcance[0]}–${esp.alcance[1]}`;
        const espDano = cfgM.especial?.dano?.[1] ? ` (${Math.round(cfgM.especial.dano[0] * multM)}–${Math.round(cfgM.especial.dano[1] * multM)})` : '';
        // à vista só quando importa agora: especial pronto ou golpe marcado; a contagem fica na ficha
        elIntent.hidden = !(esp.pronto || mo.golpeAvisado);
        elIntent.classList.toggle('pronto', esp.pronto);
        linhas.push(['Especial', `${esp.nome}${espDano}`, `alcance ${alcE} · ${esp.pronto ? 'pronto' : `em ${esp.faltam} turno${esp.faltam > 1 ? 's' : ''}`}`]);
        if (mo.golpeAvisado) { elIntent.classList.add('pronto'); elIntent.textContent = cfgM.especial.avisado.ataca && !mo.golpeAvisado.ferido ? `⚠ ${esp.nome} no próximo turno. Fira-o, ou ele ganha escudo` : `⚠ ${esp.nome} no próximo turno`; }
        else elIntent.textContent = `⚠ ${esp.nome}`;
      } else elIntent.hidden = true;
    }
    // golpe mortal do chefão: a tarefa fica na tela até ser cumprida ou estourar
    const avisoM = ui.querySelector('[data-mortal]'), chefeM = REGRAS.monstrosVivos(e).find((m) => m.mortal), sm = !e.fim && chefeM && j.vida > 0 ? REGRAS.situacaoMortal(e, chefeM, j) : null;
    avisoM.hidden = !sm;
    this.desenharPosicao();
    if (sm) {
      avisoM.classList.toggle('ok', sm.ok);
      avisoM.innerHTML = `<b>☠ ${sm.nome}<i>${sm.rodadas <= 1 ? 'nesta rodada' : `em ${sm.rodadas} rodadas`}</i></b><span>${sm.txt}</span><em>${sm.ok ? '✔ Você sobrevive' : '✖ Você morre se não cumprir'}</em>`;
    }
    if (mo.sozinho) linhas.push(['Sozinho', 'Luta com tudo', `+${Math.round((mo.sozinho.vida - 1) * 100)}% de vida, +${Math.round((mo.sozinho.dano - 1) * 100)}% de dano e fúria abaixo da metade da vida`, 'ruim larga']);
    if (cfgM.mortal) linhas.push(['Golpe mortal', cfgM.mortal.nome, REGRAS.RESUMO_MORTAL[cfgM.mortal.tipo], 'ruim larga']);
    // fraquezas e resistências do monstro + estado de fúria
    const elRes = ui.querySelector('[data-res]');
    if (elRes && REGRAS.resumoRes) {
      const rr = REGRAS.resumoRes(mo.tipo);
      const COR_TAG = { rubro: '#ff7a66', aureo: '#ffe08a', anil: '#8cc4ff', violeta: '#cfa4ff' };
      const tags = [];
      if (mo.enfurecido && mo.furia) tags.push(`<span class="tag-elem furia">🔥 FÚRIA +${Math.round(mo.furia * 100)}%</span>`);
      for (const f of rr.fraquezas) {
        const nm = REGRAS.INFO_MATIZ[f.cor]?.nome || f.cor;
        tags.push(`<span class="tag-elem forte" title="Fraqueza: ataques ${nm} causam +${f.pct}% dano"><i style="color:${COR_TAG[f.cor]}">◆</i>▲${f.pct}%</span>`);
        linhas.push(['Fraco contra', `<i style="color:${COR_TAG[f.cor]}">◆</i> ${nm}`, `${f.pct}% a mais`, 'bom']);
      }
      for (const r of rr.resistencias) {
        const nm = REGRAS.INFO_MATIZ[r.cor]?.nome || r.cor;
        tags.push(`<span class="tag-elem fraco" title="Resistência: ataques ${nm} causam -${r.pct}% dano"><i style="color:${COR_TAG[r.cor]}">◆</i>▼${r.pct}%</span>`);
        linhas.push(['Resiste a', `<i style="color:${COR_TAG[r.cor]}">◆</i> ${nm}`, `${r.pct}% a menos`, 'ruim']);
      }
      elRes.innerHTML = tags.join('');
    }
    ui.querySelector('[data-ficha-m]').innerHTML = `<b>${mo.nome} · Nv ${mo.nivel}</b>` + linhas.map(([t, v, d, c]) => `<div class="${c || ''}"><small>${t}</small><span>${v}</span><em>${d}</em></div>`).join('');
    const btnFugir = ui.querySelector('[data-fugir]');
    if (btnFugir) btnFugir.disabled = !!e.fim || this.ocupado;
    ui.querySelector('[data-perigo]').classList.toggle('ativo', !!this.verPerigo);
    this.desenharPerigo();
    ui.querySelectorAll('[data-hab]').forEach((b) => {
      const h = REGRAS.HABILIDADES[b.dataset.hab];
      b.classList.toggle('ativa', this.habSelecionada === b.dataset.hab);
      const corHab = h.cor && h.cor !== 'neutra' ? h.cor : null;
      const vaiRessoar = !!(corHab && j.ultimaCor && j.ultimaCor !== corHab && !j.ressonanciaTurno && h.dano && h.dano[1] > 0);
      b.classList.toggle('ressoa', vaiRessoar);
      const rec = j.recargas[b.dataset.hab] || 0;
      b.disabled = !minhaVez || j.energia < h.custo || this.ocupado || rec > 0 || (h.custoVida && j.vida <= h.custoVida);
      const info = b.querySelector('[data-info]');
      if (info) info.textContent = rec > 0 ? rec : '';
    });
    ui.querySelector('[data-fim]').disabled = !minhaVez || this.ocupado;
    const bp = ui.querySelector('[data-pocao]');
    bp.querySelector('[data-qtd]').textContent = j.pocoes || 0;
    bp.disabled = !minhaVez || this.ocupado || !(j.pocoes > 0) || j.energia < REGRAS.POCAO.custo || j.vida >= j.vidaMax;
    this.atualizarPreview();
    if (this.logAberto) this.atualizarLogUi();
  }

  mensagem(txt) { this.ui.querySelector('[data-msg]').textContent = txt || ''; }

  // ---------- Turnos (Solo ou Sequencial até 4 jogadores na Party) ----------

  meuIdCombate() { return String(this.rede?.userId || 'eu'); }
  ordemTurnosParty() {
    if(this.sessaoPX)return this.sessaoPX.inicio.ordem;
    const ids = [this.meuIdCombate(), ...this.aliados.keys()];
    return [...new Set(ids)].sort();
  }
  ehMinhaVezSequencial() {
    if (!this.aliados || this.aliados.size === 0) return true;
    const ord = this.ordemTurnosParty();
    const ativo = this.turnoAtivoId || ord[0];
    return ativo === this.meuIdCombate();
  }
  atualizarOrdemTurnosUi() {
    const box = this.ui?.querySelector('[data-ordem-party]');
    if (!box) return;
    if (!this.aliados || this.aliados.size === 0) { box.hidden = true; return; }
    box.hidden = false;
    const ord = this.ordemTurnosParty();
    const meuId = this.meuIdCombate();
    const ativo = this.estado?.vez === 'monstro' ? 'monstros' : (this.turnoAtivoId || ord[0]);
    const topo=this.ui.querySelector('.topo');
    const alvoBarra=topo.querySelector('.centro');
    if(alvoBarra)box.style.top=Math.ceil(alvoBarra.getBoundingClientRect().bottom-this.ui.getBoundingClientRect().top+6)+'px';
    const chips = ord.map((id, idx) => {
      const eu = id === meuId;
      const nome = eu ? (this.estado?.atores?.jogador?.nome || 'Você') : (this.aliados.get(id)?.nomeTxt || 'Aliado');
      return `<span class="ord-chip ${ativo === id ? 'ativo' : ''} ${eu ? 'eu' : ''}">${idx + 1}. ${nome}${eu ? ' (Você)' : ''}</span>`;
    });
    chips.push(`<span class="ord-chip mons ${ativo === 'monstros' ? 'ativo' : ''}">☠ Monstros</span>`);
    box.innerHTML = `<span class="ord-lbl">Ordem (${ord.length}/4):</span>${chips.join('<span class="ord-sep">→</span>')}`;
  }
  aguardarTurnoAliado(alvoId) {
    if (!this.sys || !this.sys.isActive() || this.estado.fim) return;
    this.turnoAtivoId = alvoId;
    this.esperandoAliado = true;
    this.ocupado = true;
    clearInterval(this.relogio);
    this.relogio = null;
    clearTimeout(this.timerEsperaAliado);
    this.limparRealces();
    this.habSelecionada = null;
    const nomeAl = this.aliados.get(alvoId)?.nomeTxt || 'Aliado';
    if (this.ui) this.ui.querySelector('[data-relogio]').textContent = '⏳';
    this.atualizarUi();
    this.mensagem(`🤝 Aguardando o turno de ${nomeAl} na sequência...`);
    // Proteção anti-travamento caso o aliado caia/feche a aba sem avisar (65s)
    this.timerEsperaAliado = setTimeout(() => {
      if (!this.sys || !this.sys.isActive() || this.estado.fim || !this.esperandoAliado) return;
      if (this.turnoAtivoId === alvoId) {
        this.registrarLog?.('sis', `⏳ Tempo limite de ${nomeAl} esgotado. Avançando sequência...`);
        this.avancarSequenciaApos(alvoId);
      }
    }, 65000);
  }
  avancarSequenciaApos(idAnterior) {
    const ord = this.ordemTurnosParty();
    const idx = ord.indexOf(idAnterior);
    const prox = (idx >= 0 && idx + 1 < ord.length) ? ord[idx + 1] : 'monstros';
    if (prox === 'monstros') this.executarTurnoMonstrosParty();
    else if (prox === this.meuIdCombate()) {
      this.turnoAtivoId = prox;
      this.comecarTurnoJogador();
      this.registrarLog?.('sis', '⚔ Sua vez na sequência de turnos!');
    } else this.aguardarTurnoAliado(prox);
  }
  async executarTurnoMonstrosParty() {
    const e = this.estado;
    if (e.fim) return;
    clearTimeout(this.timerEsperaAliado);
    this.timerEsperaAliado = null;
    this.esperandoAliado = false;
    this.ocupado = true;
    this.turnoAtivoId = 'monstros';
    this.limparRealces();
    this.habSelecionada = null;
    this.atualizarUi();
    try {
      let r = REGRAS.passarTurno(e);
      this.atualizarUi();
      await this.animarTodos(r.eventos);
      if (await this.checarFim()) return;
      await this.esperar(320);
      r = REGRAS.turnoMonstro(e, this.rnd);
      await this.animarTodos(r.eventos);
      if (await this.checarFim()) return;
      r = REGRAS.passarTurno(e);
      await this.animarTodos(r.eventos);
      if (await this.checarFim()) return;
      this.rodadaParty++;
      const ord = this.ordemTurnosParty();
      this.turnoAtivoId = ord[0];
      if (!this.aliados.size || ord[0] === this.meuIdCombate()) this.comecarTurnoJogador();
      else this.aguardarTurnoAliado(ord[0]);
    } catch (err) {
      console.error('Erro na rodada dos monstros (Party):', err);
      if (!this.sys || !this.sys.isActive()) return;
      if (e.fim) { await this.checarFim(); return; }
      if (e.vez === 'monstro') REGRAS.passarTurno(e);
      this.comecarTurnoJogador();
    }
  }

  comecarTurnoJogador() {
    clearTimeout(this.timerEsperaAliado);
    this.timerEsperaAliado = null;
    this.esperandoAliado = false;
    this.turnoAtivoId = this.meuIdCombate();
    this.restante = REGRAS.TEMPO_TURNO;
    clearInterval(this.relogio);
    const rel = this.ui.querySelector('[data-relogio]');
    rel.textContent = this.restante + 's';
    rel.classList.remove('acabando');
    this.relogio = setInterval(() => {
      if (this.estado.vez !== 'jogador' || this.estado.fim || this.esperandoAliado) return;
      this.restante -= 1;
      rel.textContent = Math.max(0, this.restante) + 's';
      rel.classList.toggle('acabando', this.restante <= 5);
      if (this.restante <= 0 && !this.ocupado) this.encerrarTurno();
    }, 1000);
    this.habSelecionada = null;
    this.ocupado = false;
    this.mostrarRealces();
    this.atualizarUi();
    const eu = this.estado.atores.jogador;
    const naMira = REGRAS.monstrosVivos(this.estado).some((m) => m.golpeAvisado?.casas.some((c) => c.x === eu.x && c.y === eu.y));
    const avisado = REGRAS.monstrosVivos(this.estado).some((m) => m.golpeAvisado);
    this.mensagem(naMira ? '⚠ O chão vai estourar! Saia das casas marcadas antes de passar a vez.' : avisado ? 'Você está a salvo aqui. Não termine a vez numa casa marcada.' : `Toque numa casa clara para andar, ou escolha uma habilidade (1 a ${eu.habilidades.length}).`);
  }

  async encerrarTurno() {
    if(this.sessaoPX)return this.sincronizarPX({acao:'p'});
    const e = this.estado;
    if (e.vez !== 'jogador' || e.fim || this.ocupado || this.esperandoAliado) return;
    this.ocupado = true;
    clearInterval(this.relogio);
    this.relogio = null;
    this.limparRealces();
    this.habSelecionada = null;
    if (this.ui) this.ui.querySelector('[data-relogio]').textContent = '';
    this.mensagem('');
    this.jogadas.push({ a: 'p' });
    // Modo Grupo (até 4 jogadores): passa o turno em sequência para o próximo aliado; após o último, os monstros agem!
    if (this.salaId && this.aliados && this.aliados.size > 0) {
      const ord = this.ordemTurnosParty();
      const meuId = this.meuIdCombate();
      const idx = ord.indexOf(meuId);
      const prox = (idx >= 0 && idx + 1 < ord.length) ? ord[idx + 1] : 'monstros';
      this.rede?.enviarCombate?.(this.salaId, 'fim_turno', { rodada: this.rodadaParty, proximoId: prox });
      if (prox !== 'monstros') {
        this.aguardarTurnoAliado(prox);
        return;
      }
      await this.executarTurnoMonstrosParty();
      return;
    }
    try {
      // Vez do monstro (Solo)
      let r = REGRAS.passarTurno(e);
      this.atualizarUi();
      await this.animarTodos(r.eventos);
      if (await this.checarFim()) return;
      await this.esperar(350);
      r = REGRAS.turnoMonstro(e, this.rnd);
      await this.animarTodos(r.eventos);
      if (await this.checarFim()) return;
      // Volta para o jogador
      r = REGRAS.passarTurno(e);
      await this.animarTodos(r.eventos);
      if (await this.checarFim()) return;
      this.comecarTurnoJogador();
    } catch (err) {
      console.error('Erro ao passar turno:', err);
      if (!this.sys || !this.sys.isActive()) return;
      if (e.fim) { await this.checarFim(); return; }
      if (e.vez === 'monstro') REGRAS.passarTurno(e);
      if (e.fim) { await this.checarFim(); return; }
      this.comecarTurnoJogador();
    }
  }

  // ---------- Ações do jogador ----------

  selecionar(habId) {
    const e = this.estado;
    if (e.vez !== 'jogador' || e.fim || this.ocupado) return;
    if (this.esperandoAliado || (this.salaId && !this.ehMinhaVezSequencial())) {
      this.mensagem('Aguardando a vez deste aliado na sequência da Party.');
      return;
    }
    if (habId && e.atores.jogador.recargas[habId] > 0) { this.mensagem('Em recarga.'); return; }
    if (habId && e.atores.jogador.energia < REGRAS.HABILIDADES[habId].custo) {
      this.mensagem('Energia insuficiente.');
      return;
    }
    if (habId && REGRAS.HABILIDADES[habId].custoVida && e.atores.jogador.vida <= REGRAS.HABILIDADES[habId].custoVida) {
      this.mensagem('Vida insuficiente.');
      return;
    }
    if (habId && REGRAS.HABILIDADES[habId].vidaPct && e.atores.jogador.vida <= e.atores.jogador.vidaMax * (REGRAS.HABILIDADES[habId].vidaPct + 0.1)) {
      this.mensagem('Vida insuficiente.');
      return;
    }
    // Segundo toque rápido numa habilidade em si/área dispara imediatamente no personagem
    if (habId && this.habSelecionada === habId) {
      const hAtual = REGRAS.HABILIDADES[habId];
      if (hAtual && (hAtual.alvo === 'si' || hAtual.alvo === 'area')) {
        const j = e.atores.jogador;
        this.clicouCasa({ x: j.x, y: j.y });
        return;
      }
    }
    this.habSelecionada = this.habSelecionada === habId ? null : habId;
    this.mostrarRealces();
    this.atualizarUi();
    if (!this.habSelecionada) { this.mensagem(''); return; }
    const h = REGRAS.HABILIDADES[this.habSelecionada];
    const dica = {
      inimigo: REGRAS.areaHabilidade(e, e.atores.jogador, this.habSelecionada).alvos.length ? 'Toque no alvo em vermelho. Para cancelar, toque de novo na habilidade.' : this.motivoSemAlvo(this.monstroFoco()),
      si: 'Toque no seu personagem (ou aperte o botão de novo) para usar.',
      casa: 'Toque numa casa destacada. Para cancelar, toque de novo na habilidade.',
      area: 'Toque no seu personagem (ou aperte o botão de novo) para usar em área.',
      zona: 'Toque no centro da área. Para cancelar, toque de novo na habilidade.',
    }[h.alvo];
    this.mensagem(dica || '');
  }

  limparRealces() { this.realces.clear(true, true); }

  // área vermelha: onde o monstro consegue te acertar no próximo turno
  alternarPerigo() {
    this.verPerigo = !this.verPerigo;
    const m = this.monstroFoco(), atq = REGRAS.MONSTROS[m.tipo].ataque;
    const alc = atq.alcance[0] === atq.alcance[1] ? `alcance ${atq.alcance[1]}` : `alcance ${atq.alcance[0]} a ${atq.alcance[1]}`;
    this.mensagem(this.verPerigo ? `Vermelho: área de ataque inimiga (${this.monstrosIds.length > 1 ? 'todos os monstros vivos' : `${m.nome}, ${atq.nome}, ${alc}`}). Toque de novo para esconder.` : '');
    this.atualizarUi();
  }
  desenharPerigo() {
    if (!this.perigo || !this.perigo.scene) this.perigo = this.add.group();
    if (this.perigo.children) this.perigo.clear(true, true);
    if (this.estado.fim) return;
    const ativo = this.verPerigo || !!this.hoverPerigoId;
    if (!ativo) return;
    const alvoId = (!this.verPerigo && this.hoverPerigoId && this.hoverPerigoId !== '__todos') ? this.hoverPerigoId : null;
    for (const k of REGRAS.zonaPerigo(this.estado, alvoId)) {
      const [x, y] = k.split(',').map(Number), p = this.tela(x, y);
      this.perigo.add(this.add.image(p.x, p.y, 'realce_perigo').setDepth(-8950)); // por cima de onde dá para andar
    }
  }

  mostrarRealces() {
    this.limparRealces();
    const e = this.estado, j = e.atores.jogador;
    if (e.vez !== 'jogador' || e.fim) return;
    const marcar = (x, y, tex) => {
      const p = this.tela(x, y);
      this.realces.add(this.add.image(p.x, p.y, tex).setDepth(-9000));
    };
    if (this.habSelecionada) {
      const h = REGRAS.HABILIDADES[this.habSelecionada];
      const { alcance, alvos } = REGRAS.areaHabilidade(e, j, this.habSelecionada);
      alcance.forEach((c) => marcar(c.x, c.y, 'realce_alcance'));
      alvos.forEach((c) => marcar(c.x, c.y, h.alvo === 'inimigo' ? 'realce_alvo' : 'realce_mov'));
      if (h.alvo === 'zona') this.mensagem(`${h.nome}: ${h.desc} Toque no centro da área.`);
    } else {
      for (const k of REGRAS.alcancaveis(e, j).keys()) {
        const [x, y] = k.split(',').map(Number);
        marcar(x, y, 'realce_mov');
      }
    }
  }

  async usarDefesa() {
    if(this.sessaoPX)return this.sincronizarPX({acao:'d'});
    const e = this.estado;
    if (e.vez !== 'jogador' || e.fim || this.ocupado) return;
    const r = REGRAS.usarDefesa(e, 'jogador');
    if (r.erro) { this.mensagem(r.erro); return; }
    this.jogadas.push({ a: 'd' });
    this.ocupado = true;
    this.limparRealces();
    this.habSelecionada = null;
    this.atualizarUi();
    try {
      await this.animarTodos(r.eventos);
    } catch (err) {
      console.error('Erro ao animar defesa:', err);
    }
    if (!this.sys || !this.sys.isActive()) return;
    this.ocupado = false;
    this.mostrarRealces();
    this.atualizarUi();
    this.mensagem('Postura de Guarda ativa: -15% dano recebido e +15% Crítico no próximo ataque.');
  }

  async beberPocao() {
    if(this.sessaoPX)return this.sincronizarPX({acao:'po'});
    const e = this.estado;
    if (e.vez !== 'jogador' || e.fim || this.ocupado) return;
    const r = REGRAS.usarPocao(e, 'jogador');
    if (r.erro) { this.mensagem(r.erro); return; }
    this.jogadas.push({ a: 'po' });
    this.ocupado = true;
    this.limparRealces();
    this.atualizarUi();
    this.registrarLog('eu', 'Usou Poção de Vida.');
    try {
      await this.animarTodos(r.eventos);
    } catch (err) {
      console.error('Erro ao animar poção:', err);
    }
    if (!this.sys || !this.sys.isActive()) return;
    this.ocupado = false;
    this.habSelecionada = null;
    this.mostrarRealces();
    this.atualizarUi();
  }

  // O corpo do personagem cobre as casas de trás: tocar nele (ou bem perto dos pés) vale a casa em que ele está
  casaDoToque(wx, wy) {
    const c = this.casa(wx, wy), e = this.estado, j = e.atores.jogador, igual = (p) => p.x === c.x && p.y === c.y;
    const vale = this.habSelecionada
      ? REGRAS.areaHabilidade(e, j, this.habSelecionada).alvos
      : [...REGRAS.alcancaveis(e, j).keys()].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
    if (vale.some(igual)) return c;
    const todos = Object.values(e.atores).filter((a) => a.vida > 0);
    const donos = this.habSelecionada ? todos.filter((a) => vale.some((p) => p.x === a.x && p.y === a.y)) : todos.filter((a) => a.lado !== 'jogador');
    const noCorpo = (lista) => {
      let melhor = null, menor = Infinity;
      for (const a of lista) {
        const s = this.sprites[a.id] || this.aliados?.get(a.uid)?.sprite;
        if (!s?.visible) continue;
        const b = s.getBounds(), p = this.tela(a.x, a.y);
        const corpo = wx > b.left + b.width * 0.12 && wx < b.right - b.width * 0.12 && wy > b.top && wy < b.bottom;
        const pes = Math.hypot(wx - p.x, (wy - p.y) * TILE_W / TILE_H);
        if (!corpo && pes > TILE_W * 0.8) continue;
        const d = Math.min(pes, Math.hypot(wx - b.centerX, wy - b.centerY));
        if (d < menor) { menor = d; melhor = a; }
      }
      return melhor && { x: melhor.x, y: melhor.y };
    };
    // nenhum alvo ao alcance ali: aponta o monstro tocado, para o aviso explicar o motivo certo
    return noCorpo(donos) || (this.habSelecionada && noCorpo(todos.filter((a) => a.lado !== 'jogador'))) || c;
  }

  // Por que o golpe não chega: longe, perto demais ou com algo no caminho
  motivoSemAlvo(c) {
    const e = this.estado, h = REGRAS.HABILIDADES[this.habSelecionada], j = e.atores.jogador;
    const m = REGRAS.monstrosVivos(e).find((a) => a.x === c.x && a.y === c.y);
    if (!m || h.alvo !== 'inimigo' || !h.alcance) return 'Toque numa casa destacada. Para cancelar, toque de novo na habilidade.';
    const d = hexDist(j, m), max = REGRAS.alcanceReal(j, h)[1];
    if (d > max) return `${m.nome} está longe: chegue ${d - max} casa${d - max > 1 ? 's' : ''} mais perto. Toque de novo na habilidade para andar.`;
    if (d < h.alcance[0]) return `${m.nome} está perto demais para ${h.nome}.`;
    return 'Tem algo no caminho: mude de lugar para acertar.';
  }

  async clicouCasa(c) {
    if(this.sessaoPX){
      // com a tela só conferindo a sala, o toque entra na fila e sai logo depois: antes ele se perdia
      if(this.ocupado || (this.pxOcupado && !this.pxLeitura) || this.esperandoAliado || this.estado.fim) return;
      const alvo=REGRAS.monstrosVivos(this.estado).find(a=>a.x===c.x&&a.y===c.y);
      if(!this.habSelecionada && alvo){this.alvoFoco=alvo.id;this.atualizarUi();this.mensagem('Para bater, escolha uma habilidade e toque em '+alvo.nome+'.');return;}
      const j=this.estado.atores.jogador;
      if(this.habSelecionada){
        const {alvos}=REGRAS.areaHabilidade(this.estado,j,this.habSelecionada);
        if(!alvos.some(p=>p.x===c.x&&p.y===c.y)){
          this.mensagem(this.motivoSemAlvo(c));
          return;
        }
        return this.sincronizarPX({acao:'h',hab:this.habSelecionada,x:c.x,y:c.y});
      }
      if(!REGRAS.alcancaveis(this.estado,j).has(REGRAS.chave(c.x,c.y))) return;
      return this.sincronizarPX({acao:'m',x:c.x,y:c.y});
    }
    const e = this.estado;
    if (e.vez !== 'jogador' || e.fim || this.ocupado) return;
    if (this.esperandoAliado || (this.salaId && !this.ehMinhaVezSequencial())) {
      this.mensagem('Aguardando a vez deste aliado na sequência da Party.');
      return;
    }
    let r;
    if (this.habSelecionada) {
      r = REGRAS.usarHabilidade(e, 'jogador', this.habSelecionada, c, this.rnd);
      if (!r.erro) this.jogadas.push({ a: 'h', id: this.habSelecionada, x: c.x, y: c.y });
    } else {
      const monHit = REGRAS.monstrosVivos(e).find((m) => m.x === c.x && m.y === c.y);
      if (monHit) { this.alvoFoco = monHit.id; this.atualizarUi(); this.mensagem(`Para bater, escolha uma habilidade e toque em ${monHit.nome}.`); return; }
      r = REGRAS.mover(e, 'jogador', c);
      if (!r.erro) this.jogadas.push({ a: 'm', x: c.x, y: c.y });
    }
    if (r.erro) { this.mensagem(this.habSelecionada ? this.motivoSemAlvo(c) : r.erro); return; }
    // Transmite ação para aliados da Party na mesma arena
    if (this.salaId) {
      const jA = e.atores.jogador;
      const habNm = this.habSelecionada ? (REGRAS.HABILIDADES[this.habSelecionada]?.nome || this.habSelecionada) : null;
      const danoEv = (r.eventos || []).filter((x) => x.tipo === 'dano' && x.alvo !== 'jogador').reduce((s, x) => s + (x.valor || 0), 0);
      const curaEv = (r.eventos || []).filter((x) => x.tipo === 'cura' && x.alvo === 'jogador').reduce((s, x) => s + (x.valor || 0), 0);
      this.rede?.enviarCombate?.(this.salaId, 'acao', { x: jA.x, y: jA.y, alvoX: c.x, alvoY: c.y, habNome: habNm, dano: danoEv, cura: curaEv, vida: jA.vida, vidaMax: jA.vidaMax });
    }
    this.ocupado = true;
    this.limparRealces();
    this.atualizarUi();
    try {
      await this.animarTodos(r.eventos);
    } catch (err) {
      console.error('Erro ao animar ação:', err);
    }
    if (!this.sys || !this.sys.isActive()) return;
    if (await this.checarFim()) return;
    this.ocupado = false;
    this.habSelecionada = null;
    this.mostrarRealces();
    this.atualizarUi();
    this.mensagem(e.atores.jogador.energia === 0 ? 'Sem energia. Passe o turno.' : '');
  }

  // ---------- Aliados da Party na mesma arena (Realtime Broadcast) ----------
  adicionarAliadoArena(ev) {
    const id = String(ev.de || '');
    if (!id || this.aliados.has(id)) return;
    const j = this.estado.atores.jogador;
    const offY = this.aliados.size % 2 === 0 ? -1 : 1;
    const ax = Math.max(0, Math.min(this.estado.tamanho - 1, (typeof ev.x === 'number' ? ev.x : j.x) - (this.aliados.size === 0 ? 0 : 1)));
    const ay = Math.max(0, Math.min(this.estado.tamanho - 1, (typeof ev.y === 'number' ? ev.y : j.y) + offY));
    const p = this.tela(ax, ay);
    const classe = CORES_CLASSE[ev.classe] ? ev.classe : 'lamina';
    const aura = this.add.ellipse(p.x, p.y + 4, 38, 18, 0x56d896, 0.24)
      .setStrokeStyle(1.8, 0x8ef2be, 0.9).setDepth(prof(ax, ay) - 0.1);
    const sprite = VISUAL.criar(this, p.x, p.y + 6, classe, ev.cor || ev.atrib?.primaria || 'neutro', 'E', ev.aparencia || null).setDepth(prof(ax, ay) + 0.45);
    const nome = this.add.text(p.x, p.y - 88, `✦ ${ev.nome || 'Aliado'} · Nv ${ev.nivel || 1}`, {
      fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#9ef5c8', stroke: '#111114', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(65000).setResolution(2);
    COSMETICO.vestir(this, sprite, ev.aparencia?.cosm);
    VISUAL.prepararGolpe(this, classe, ev.cor || ev.atrib?.primaria || 'neutro', ev.aparencia || null);
    this.aliados.set(id, { id, nomeTxt: ev.nome || 'Aliado', x: ax, y: ay, sprite, nome, aura });
    this.registrarLog?.('sis', `🤝 ${ev.nome || 'Aliado'} juntou-se à sua arena!`);
    this.atualizarOrdemTurnosUi();
  }

  receberEventoParty(ev) {
    if(this.sessaoPX)return;
    if (!this.sys || !this.sys.isActive() || !this.salaId || ev.salaId !== this.salaId) return;
    const id = String(ev.de || '');
    if (ev.tipo === 'entrou') {
      this.adicionarAliadoArena(ev);
      if (ev.pedir) {
        const j = this.estado.atores.jogador;
        this.rede?.enviarCombate?.(this.salaId, 'entrou', { x: j.x, y: j.y, vida: j.vida, vidaMax: j.vidaMax, pedir: false });
      }
      this.atualizarOrdemTurnosUi();
    } else if (ev.tipo === 'saiu') {
      const al = this.aliados.get(id);
      if (al) {
        const eraVezDele = this.esperandoAliado && this.turnoAtivoId === id;
        al.sprite?.destroy(); al.nome?.destroy(); al.aura?.destroy();
        this.aliados.delete(id);
        this.registrarLog?.('sis', `🤝 ${al.nomeTxt} saiu da arena.`);
        this.atualizarOrdemTurnosUi();
        if (eraVezDele) {
          if (this.aliados.size === 0) this.comecarTurnoJogador();
          else this.avancarSequenciaApos(id);
        }
      }
    } else if (ev.tipo === 'fim_turno') {
      if (this.estado.fim) return;
      const prox = ev.proximoId;
      this.registrarLog?.('sis', `⏭ ${ev.nome || 'Aliado'} encerrou o turno.`);
      if (prox === 'monstros') {
        this.executarTurnoMonstrosParty();
      } else if (prox === this.meuIdCombate()) {
        this.turnoAtivoId = prox;
        this.comecarTurnoJogador();
        this.registrarLog?.('sis', '⚔ Sua vez na sequência de turnos!');
      } else if (prox) {
        this.aguardarTurnoAliado(prox);
      }
    } else if (ev.tipo === 'acao') {
      if (!this.aliados.has(id)) this.adicionarAliadoArena(ev);
      const al = this.aliados.get(id);
      if (!al || !al.sprite || !al.sprite.scene) return;
      if (typeof ev.x === 'number' && typeof ev.y === 'number' && (ev.x !== al.x || ev.y !== al.y)) {
        al.x = ev.x; al.y = ev.y;
        const p = this.tela(ev.x, ev.y);
        al.sprite.setDepth(prof(ev.x, ev.y) + 0.45);
        this.tweens.add({ targets: al.sprite, x: p.x, y: p.y + 6, duration: 180 });
        this.tweens.add({ targets: al.nome, x: p.x, y: p.y - 88, duration: 180 });
        if (al.aura) this.tweens.add({ targets: al.aura, x: p.x, y: p.y + 4, duration: 180 });
      }
      if (typeof ev.vida === 'number' && typeof ev.vidaMax === 'number') {
        al.nome.setText(`✦ ${al.nomeTxt} · ${ev.vida}/${ev.vidaMax}`);
      }
      if (ev.habNome) {
        const pt = (typeof ev.alvoX === 'number' && typeof ev.alvoY === 'number') ? this.tela(ev.alvoX, ev.alvoY) : { x: al.sprite.x + 30, y: al.sprite.y - 20 };
        const bola = this.add.circle(al.sprite.x, al.sprite.y - 24, 5, 0x7ef2b8, 0.95).setStrokeStyle(1.5, 0xffffff).setDepth(64000);
        this.tweens.add({ targets: bola, x: pt.x, y: pt.y - 18, duration: 220, onComplete: () => bola.destroy() });
        const det = ev.dano > 0 ? ` (-${ev.dano})` : ev.cura > 0 ? ` (+${ev.cura} HP)` : '';
        this.registrarLog?.('sis', `🤝 ${al.nomeTxt} usou ${ev.habNome}${det}.`);
      }
    }
  }

  // ---------- Animações ----------

  esperar(ms) {
    return new Promise((ok) => {
      if (!this.sys || !this.sys.isActive()) { ok(); return; }
      this.time.delayedCall(ms, ok);
    });
  }
  tween(cfg) {
    return new Promise((ok) => {
      if (!this.sys || !this.sys.isActive() || !cfg.targets || (Array.isArray(cfg.targets) && !cfg.targets.length)) { ok(); return; }
      let feito = false;
      const fim = () => { if (!feito) { feito = true; ok(); } };
      this.tweens.add({ ...cfg, onComplete: fim, onStop: fim });
    });
  }

  // Contorno de luz em volta do sprite (cópias da silhueta por trás), na cor da habilidade ou do dano. Acompanha o movimento e apaga sozinho.
  contorno(s, cor, ms = 320, grosso = 2) {
    if (!s || !s.scene || !s.texture || s.texture.key === '__DEFAULT') return;
    const copias = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([dx, dy]) => {
      const c = this.add.image(s.x, s.y, s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setTintFill(cor);
      c.dx = dx * grosso; c.dy = dy * grosso;
      return c;
    });
    const luz = { a: 1 };
    const seguir = () => { for (const c of copias) if (s.scene) c.setTexture(s.texture.key, s.frame.name).setPosition(s.x + c.dx, s.y + c.dy).setScale(s.scaleX, s.scaleY).setAngle(s.angle).setFlipX(s.flipX).setOrigin(s.originX, s.originY).setDepth(s.depth - 0.02).setAlpha(luz.a * (s.visible ? 1 : 0)); };
    seguir();
    // no fim do quadro, depois de o corpo andar: a luz não fica para trás
    this.events.on('postupdate', seguir);
    const fim = () => { this.events.off('postupdate', seguir); copias.forEach((c) => c.destroy()); };
    this.tweens.add({ targets: luz, a: 0, delay: ms * 0.45, duration: ms * 0.55, onComplete: fim, onStop: fim });
  }
  async andarPor(id, passos, dur, empurrado = false) {
    const s = this.sprites[id];
    for (const passo of passos) {
      const p = this.tela(passo.x, passo.y);
      if (empurrado) { /* foi empurrado ou puxado: desliza sem virar as costas */ }
      else if (s.visual) VISUAL.andar(s, p.x - s.x, p.y - s.y);
      else if (p.x !== s.x) virarMonstro(s, p.x > s.x);
      s.setDepth(prof(passo.x, passo.y) + 0.5);
      this.escudos[id].setDepth(prof(passo.x, passo.y) + 0.6);
      if (!empurrado && !s.visual) EFEITOS.passo(this, s, dur, this.estado.atores[id].tipo);
      await this.tween({ targets: [s], x: p.x, y: p.y + 6, duration: dur,
        onUpdate: () => {
          this.escudos[id].setPosition(s.x, s.y - 22);
          if (id === 'jogador' && this.auraJogador && this.auraJogador.scene) this.auraJogador.setPosition(s.x, s.y - 2).setDepth(prof(passo.x, passo.y) - 0.1);
          if (this.marcasGigante?.[id]) { const pm = this.tela(passo.x, passo.y); this.marcasGigante[id].por(pm.x, pm.y, prof(passo.x, passo.y)); }
          if (this.aneisInimigos && this.aneisInimigos[id]) this.aneisInimigos[id].setPosition(s.x, s.y - 2).setDepth(prof(passo.x, passo.y) - 0.1);
        } });
    }
    if (s.visual) VISUAL.parar(s);
    this.encarar();
  }

  async animarTodos(eventos) {
    for (const ev of eventos) await this.animar(ev);
    if (this.sys && this.sys.isActive()) this.desenharChao(); // skills podem mudar o chão sem avisar
  }

  async animar(ev) {
    if (!this.sys || !this.sys.isActive()) return;
    if (ev.tipo === 'mover') {
      if (!ev.passos || !ev.passos.length) return;
      if (ev.ator === 'jogador') this.olharId = null; // andou por conta própria: volta a olhar para o monstro focado
      await this.andarPor(ev.ator, ev.passos, 150);
    } else if (ev.tipo === 'salto') {
      if (!ev.passos || !ev.passos.length) return;
      const s = this.sprites[ev.ator];
      this.tweens.add({ targets: s, scaleY: 1.15, duration: 90, yoyo: true });
      await this.andarPor(ev.ator, ev.passos, 140);
    } else if (ev.tipo === 'teleporte') {
      if (!ev.passos || !ev.passos.length) return;
      const s = this.sprites[ev.ator], fim = ev.passos[ev.passos.length - 1], p = this.tela(fim.x, fim.y);
      EFEITOS.fumaca(this, s.x, s.y - 18); EFEITOS.fumaca(this, p.x, p.y - 12);
      await this.tween({ targets: s, alpha: 0, duration: 140 });
      s.setPosition(p.x, p.y + 6).setDepth(prof(fim.x, fim.y) + 0.5);
      this.escudos[ev.ator].setPosition(s.x, s.y - 22);
      await this.tween({ targets: s, alpha: 1, duration: 160 });
      this.encarar();
    } else if (ev.tipo === 'troca') {
      const a = this.estado.atores[ev.a], b = this.estado.atores[ev.b];
      const sa = this.sprites[ev.a], sb = this.sprites[ev.b], pa = this.tela(a.x, a.y), pb = this.tela(b.x, b.y);
      await Promise.all([this.tween({ targets: sa, x: pa.x, y: pa.y + 6, duration: 220 }), this.tween({ targets: sb, x: pb.x, y: pb.y + 6, duration: 220 })]);
      sa.setDepth(prof(a.x, a.y) + 0.5); sb.setDepth(prof(b.x, b.y) + 0.5);
      this.encarar();
    } else if (ev.tipo === 'tiroInvocacao') {
      const alvoS = this.sprites[ev.alvo];
      if (!alvoS || !ev.de) return;
      const p0 = this.tela(ev.de.x, ev.de.y);
      await EFEITOS.tiro(this, { x: p0.x, y: p0.y - 26 }, { x: alvoS.x, y: alvoS.y - 22 }, { elem: EFEITOS.elemento(null, '', ev.cor || 'anil') });
    } else if (ev.tipo === 'explosao') {
      const s = this.sprites[ev.alvo];
      if (!s) return;
      EFEITOS.batida(this, s.x, s.y - 20, 'fogo', true);
      const a = this.estado.atores[ev.alvo];
      if (a) await EFEITOS.brotar(this, [a, ...hexVizinhos(a)], a, 'fogo', { tam: 0.6, passo: 40 });
      await this.esperar(120);
    } else if (ev.tipo === 'aviso') {
      const de = this.sprites[ev.ator];
      this.texto(de, '⚠ ' + ev.nome, '#ffb050', 16, -66);
      this.registrarLog('mon', `${this.estado.atores[ev.ator]?.nome || 'Chefe'} prepara <b>${ev.nome}</b>: saia das casas marcadas.`);
      this.cameras.main.shake(120, 0.002);
      this.desenharAvisos();
      await this.tween({ targets: {}, duration: 420 });
    } else if (ev.tipo === 'estouro') {
      const de = this.sprites[ev.ator];
      this.texto(de, ev.nome, '#ff7a3c', 16, -66);
      await this.animarEstouro(ev);
    } else if (ev.tipo === 'mortal') {
      const s = REGRAS.situacaoMortal(this.estado, this.estado.atores[ev.ator], this.estado.atores.jogador);
      this.texto(this.sprites[ev.ator], '☠ ' + ev.nome, '#ff5a4a', 20, -78);
      this.registrarLog('mon', `${this.estado.atores[ev.ator]?.nome || 'Chefão'} prepara <b>${ev.nome}</b>, um golpe mortal.${s ? ' ' + s.txt + '.' : ''}`);
      this.cameras.main.shake(300, 0.004);
      this.atualizarUi();
      await this.esperar(700);
    } else if (ev.tipo === 'mortalFim') {
      await this.animarMortal(ev);
    } else if (ev.tipo === 'chao') {
      this.desenharChao();
    } else if (ev.tipo === 'empurrao') {
      if (!ev.passos || !ev.passos.length) return;
      await this.andarPor(ev.alvo, ev.passos, 90, true);
    } else if (ev.tipo === 'uso') {
      const de = this.sprites[ev.ator];
      const h = REGRAS.HABILIDADES[ev.hab];
      // o alvo vem no evento: procurar pela casa errava quando a habilidade empurrava, puxava ou matava o monstro
      const alvoAtor = ev.alvo && ev.alvo !== ev.ator ? this.estado.atores[ev.alvo] : null;
      if (alvoAtor) { this.virarPara(ev.ator, alvoAtor.id); if (ev.ator === 'jogador') this.olharId = alvoAtor.id; }
      else this.virarParaCasa(ev.ator, ev.x, ev.y);
      if (h) {
        this.texto(de, h.nome, '#e8e8ee', 13, -62);
        this.registrarLog(ev.ator === 'jogador' ? 'eu' : 'mon', `${ev.ator === 'jogador' ? 'Você' : this.estado.atores[ev.ator]?.nome} usou <b>${h.nome}</b>.`);
      } else if (ev.nome) {
        this.texto(de, ev.especial ? `⚡ ${ev.nome}` : ev.nome, ev.especial ? '#ffd166' : '#e8d6c0', ev.especial ? 16 : 13, -66);
        this.registrarLog(ev.ator === 'jogador' ? 'eu' : 'mon', `${ev.ator === 'jogador' ? 'Você' : this.estado.atores[ev.ator]?.nome} usou <b>${ev.nome}</b>${ev.especial ? ' ⚡' : ''}.`);
        if (ev.hab === 'defender') EFEITOS.redoma(this, de);
        else if (ev.especial) {
          this.cameras.main.shake(140, 0.004);
          EFEITOS.impulso(this, de, EFEITOS.monstroElem(this.estado.atores[ev.ator]?.tipo));
        }
      }
      const distancia = ev.distancia || (h && (h.visao || h.alvo === 'zona' || (h.alvo === 'inimigo' && h.alcance && h.alcance[1] > 1 && !h.teleAdj && !h.avancar)));
      const pl = EFEITOS.plano(h, ev.hab, this.estado.atores[ev.ator]);
      if (h && (h.alvo === 'zona' || h.alvo === 'area')) await this.efeitoDeArea(ev.ator, de, h, ev, pl); // mesmo com um inimigo no centro
      else if (alvoAtor && distancia) {
        const para = this.sprites[alvoAtor.id];
        const dx = para.x - de.x, dy = para.y - de.y, L = Math.hypot(dx, dy) || 1, ox = de.x, oy = de.y;
        // arma o tiro, recua com o disparo e volta
        this.contorno(de, pl.cor, 420);
        const pose = VISUAL.golpear(de, 0);
        await this.tween({ targets: de, x: ox - dx / L * 4, y: oy - dy / L * 4, duration: pose ? 110 : 60 });
        if (pose) VISUAL.golpear(de, 1);
        this.tweens.add({ targets: de, x: ox, y: oy, duration: 110, onComplete: () => de.scene && de.setPosition(ox, oy) });
        await EFEITOS.disparar(this, { x: ox + dx / L * 14, y: oy - EFEITOS.alturaDe(de) + dy / L * 8 }, { x: para.x, y: para.y - EFEITOS.alturaDe(para) }, h, pl, !!ev.especial);
        if (pose) VISUAL.parar(de);
      } else if (alvoAtor) {
        const para = this.sprites[alvoAtor.id];
        const ox = de.x, oy = de.y;
        const dx = para.x - ox, dy = para.y - oy, L = Math.hypot(dx, dy) || 1, avanco = Math.min(L * 0.5, 34), lado = dx >= 0 ? 1 : -1, pose = VISUAL.golpear(de, 0), gira = pose ? 0.35 : 1; // com a pose desenhada, o corpo quase não inclina
        // golpe em três tempos: puxa o corpo para trás, avança com o corte, volta
        this.contorno(de, pl.cor, 420);
        await this.tween({ targets: de, x: ox - dx / L * 7, y: oy - dy / L * 7, angle: -6 * lado * gira, duration: pose ? 110 : 80, ease: 'Quad.easeOut' });
        if (pose) VISUAL.golpear(de, 1);
        const alto = EFEITOS.alturaDe(para);
        EFEITOS.corte(this, para.x, para.y - alto, dx, dy, pl.elem, { modo: pl.modo, forte: !!ev.especial });
        await this.tween({ targets: de, x: ox + dx / L * avanco, y: oy + dy / L * avanco, angle: 9 * lado * gira, duration: 70, ease: 'Quad.easeIn' });
        EFEITOS.batida(this, para.x, para.y - alto, pl.elem, !!ev.especial);
        if (h && (h.rouboPct || h.curaSi)) EFEITOS.drenar(this, { x: para.x, y: para.y - alto }, { x: ox, y: oy - 40 }, h.rouboPct ? 'sangue' : 'cura');
        await this.tween({ targets: de, x: ox, y: oy, angle: 0, duration: 120, delay: pose ? 40 : 0, ease: 'Quad.easeOut' });
        de.setPosition(ox, oy).setAngle(0);
        if (pose) VISUAL.parar(de);
      } else if (h) EFEITOS.emSi(this, de, h, pl, { x: ev.x, y: ev.y });
    } else if (ev.tipo === 'dano') {
      const s = this.sprites[ev.alvo];
      if (!s) return;
      const txt = (ev.critico ? 'CRÍTICO -' : '-') + ev.dano
        + (ev.flanco ? ' FLANCO' : '')
        + (ev.elem === 'fraqueza' ? ' ▲FRAQ!' : ev.elem === 'resistido' ? ' ▼res' : '')
        + (ev.absorvido ? ` (esc ${ev.absorvido})` : '')
        + (ev.sangue ? ' sangue' : '') + (ev.batida ? ' batida' : '');
      const corDano = ev.critico ? '#ffd166' : ev.elem === 'fraqueza' ? '#8ef09a' : ev.elem === 'resistido' ? '#b8bcc8' : '#ff6b6b';
      this.texto(s, txt, corDano, ev.critico ? 22 : 20, -48);
      this.registrarLog(ev.alvo === 'jogador' ? 'dano-j' : 'dano-m', `${ev.alvo === 'jogador' ? 'Você' : this.estado.atores[ev.alvo]?.nome} sofreu <b>${txt}</b>.`);
      if (ev.critico) this.cameras.main.shake(120, 0.005);
      // quem apanha acende em volta e treme no lugar: dourado no crítico, verde na fraqueza, cinza quando resiste, vermelho no resto
      this.contorno(s, Phaser.Display.Color.HexStringToColor(corDano).color, ev.critico ? 420 : 320, ev.critico ? 3 : 2);
      const xs = s.x;
      this.tweens.add({ targets: s, x: xs + (ev.critico ? 5 : 3), duration: 40, yoyo: true, repeat: 2, onComplete: () => s.scene && s.setX(xs), onStop: () => s.scene && s.setX(xs) });
      const atorAlvo = this.estado.atores[ev.alvo];
      if (atorAlvo && atorAlvo.lado === 'monstro' && atorAlvo.vida <= 0) {
        this.tweens.add({ targets: s, alpha: 0, scaleY: 0.25, duration: 360 });
        EFEITOS.desfazer(this, s, EFEITOS.monstroElem(atorAlvo.tipo));
        if (this.aneisInimigos && this.aneisInimigos[ev.alvo]) this.aneisInimigos[ev.alvo].setVisible(false);
      }
      this.atualizarUi();
      await this.esperar(300);
    } else if (ev.tipo === 'cura') {
      this.texto(this.sprites[ev.alvo], '+' + ev.valor, '#7ee08a', 20, -48);
      EFEITOS.cura(this, this.sprites[ev.alvo]);
      this.registrarLog('cura', `${ev.alvo === 'jogador' ? 'Você' : this.estado.atores[ev.alvo]?.nome} curou <b>+${ev.valor}</b>.`);
      this.atualizarUi();
      await this.esperar(280);
    } else if (ev.tipo === 'escudo') {
      this.texto(this.sprites[ev.alvo], '🛡 Escudo ' + ev.valor, '#9fd3ff', 16, -48);
      EFEITOS.redoma(this, this.sprites[ev.alvo]);
      this.atualizarUi();
      await this.esperar(260);
    } else if (ev.tipo === 'runa') {
      const s = this.sprites[ev.alvo];
      if (s) {
        const corR = ev.runa === 'poder' ? 0xff6b4a : ev.runa === 'energia' ? 0xffe478 : 0x74c8ff;
        const corClaro = ev.runa === 'poder' ? 0xffc4a8 : ev.runa === 'energia' ? 0xfff8cc : 0xd0eeff;
        const a1 = this.add.circle(s.x, s.y - 16, 10, corR, 0.34).setStrokeStyle(3, corClaro).setDepth(60000);
        const a2 = this.add.circle(s.x, s.y - 16, 16, corClaro, 0.14).setStrokeStyle(2, corR).setDepth(60000);
        this.tweens.add({ targets: a1, radius: 56, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => a1.destroy() });
        this.tweens.add({ targets: a2, radius: 74, alpha: 0, duration: 480, ease: 'Cubic.easeOut', onComplete: () => a2.destroy() });
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8;
          const fa = this.add.circle(s.x, s.y - 18, 3, i % 2 ? corClaro : corR, 0.95).setDepth(60001);
          this.tweens.add({
            targets: fa,
            x: s.x + Math.cos(ang) * 44,
            y: s.y - 18 + Math.sin(ang) * 28 - 10,
            alpha: 0,
            scale: 0.2,
            duration: 420,
            ease: 'Quad.easeOut',
            onComplete: () => fa.destroy(),
          });
        }
        this.texto(s, '✦ ' + ev.texto, '#fff0a8', 16, -74);
      }
      this.registrarLog('sis', `${ev.alvo === 'jogador' ? 'Você' : this.estado.atores[ev.alvo]?.nome} ativou <b>${ev.texto}</b>.`);
      this.atualizarUi();
      await this.esperar(280);
    } else if (ev.tipo === 'ressonancia') {
      const s = this.sprites[ev.alvo];
      if (s) {
        const a1 = this.add.circle(s.x, s.y - 18, 10, 0xf2dc96, 0.22).setStrokeStyle(3, 0xffe7a8).setDepth(60000);
        const a2 = this.add.circle(s.x, s.y - 18, 16, 0xbe96e6, 0.14).setStrokeStyle(2, 0xbe96e6).setDepth(60000);
        this.tweens.add({ targets: a1, radius: 58, alpha: 0, duration: 400, onComplete: () => a1.destroy() });
        this.tweens.add({ targets: a2, radius: 70, alpha: 0, duration: 440, onComplete: () => a2.destroy() });
        this.texto(s, ev.texto, '#ffe89a', 16, -80);
      }
      this.registrarLog('sis', `<b>${ev.texto}</b>`);
      this.atualizarUi();
      await this.esperar(260);
    } else if (ev.tipo === 'status') {
      this.texto(this.sprites[ev.alvo], ev.texto, '#c9a7ff', 15, -66);
      this.registrarLog('sis', `${ev.alvo === 'jogador' ? 'Você' : this.estado.atores[ev.alvo]?.nome}: ${ev.texto}`);
      this.atualizarUi();
      await this.esperar(240);
    }
  }

  // área em volta de quem usa (área) ou na casa escolhida (zona): o elemento aparece nas casas que a habilidade pega de verdade
  async efeitoDeArea(id, de, h, casa, pl) {
    const a = this.estado.atores[id], e = this.estado, dentro = (c) => c.x >= 0 && c.y >= 0 && c.y < e.casas.length && c.x < e.casas[0].length && !BLOQUEIA.has(e.casas[c.y][c.x]);
    const centro = h.alvo === 'zona' ? { x: casa.x, y: casa.y } : { x: a.x, y: a.y }, raio = h.alvo === 'zona' ? 1 : h.raioArea || 1, casas = [];
    for (let y = centro.y - raio; y <= centro.y + raio; y++) for (let x = centro.x - raio; x <= centro.x + raio; x++) {
      const c = { x, y }, d = hexDist(c, centro);
      if (d <= raio && (d || h.alvo === 'zona') && dentro(c)) casas.push(c);
    }
    this.contorno(de, pl.cor, 420);
    const pose = VISUAL.golpear(de, 0);
    if (pose) { await this.esperar(100); VISUAL.golpear(de, 1); }
    if (h.campo) await EFEITOS.brotar(this, casas, centro, pl.elem, { tam: 0.55 });
    else if (h.alvo === 'zona' && (!h.dano || h.invisivel || /Nuvem/.test(h.nome))) await EFEITOS.nevoa(this, casas, centro, pl.elem);
    else if (h.alvo === 'zona') await EFEITOS.chuva(this, casas, centro, pl.elem);
    else {
      if (a.classe === 'guardiao' || a.classe === 'lamina') EFEITOS.corte(this, de.x, de.y - 14, 1, 0, pl.elem, { modo: 'giro', forte: raio > 1 });
      // golpe de aço em volta: faíscas, sem levantar pedra do chão
      if (pl.elem === 'aco' && a.classe !== 'tecelao') { for (const c of casas) { const p = this.tela(c.x, c.y); EFEITOS.lascas(this, p.x, p.y - 12, 'aco', 4, 18); } await this.esperar(170); }
      else await EFEITOS.brotar(this, casas, centro, pl.elem, { tam: raio > 2 ? 0.5 : 0.66, passo: 50 });
      await this.esperar(90);
    }
    if (pose) VISUAL.parar(de);
  }

  // cada chefe tem um efeito: o que foi escolhido para ele ou o da sua cor
  efeitoGolpe(tipo) {
    const m = REGRAS.MONSTROS[tipo] || {};
    const nome = m.especial?.avisado?.efeito || { rubro: 'fogo', anil: 'gelo', aureo: 'luz', violeta: 'peste' }[m.cor] || 'cinza';
    return { nome, cores: { fogo: [0xff7a1e, 0xffd060], gelo: [0x8fd4ff, 0xffffff], luz: [0xffd050, 0xfffbe0], peste: [0xa458dc, 0xa8f060], cinza: [0x9a9eac, 0xf0f2f8], eclipse: [0x8a30d8, 0xffd0ff], prisma: [0xffb8e8, 0xffffff] }[nome] };
  }
  limparAvisos() {
    for (const o of [...(this.avisosVis || []), ...(this.setasSeguras || [])]) { this.tweens.killTweensOf(o); if (o.scene) o.destroy(); }
    this.avisosVis = []; this.setasSeguras = [];
  }
  // casas que o chefe marcou: estouram na próxima vez dele
  desenharAvisos() {
    this.limparAvisos();
    if (this.estado.fim) return;
    for (const m of REGRAS.monstrosVivos(this.estado)) for (const c of m.golpeAvisado?.casas || []) {
      const p = this.tela(c.x, c.y), o = this.add.image(p.x, p.y, 'marca_' + this.efeitoGolpe(m.tipo).nome).setDepth(-8940).setAlpha(0.62);
      this.avisosVis.push(o);
    }
    // casas seguras da maré: douradas e com seta, para não se confundir com as verdes de andar
    for (const m of REGRAS.monstrosVivos(this.estado)) for (const c of m.mortal?.casas || []) {
      const p = this.tela(c.x, c.y), g = this.add.graphics().setDepth(-8935).setAlpha(0.8), seta = this.add.graphics({ x: p.x, y: p.y - 30 }).setDepth(64000);
      g.fillStyle(0xffc21e, 0.95); g.fillPoints(pontosHex(p.x, p.y, 0), true);
      g.fillStyle(0xfff3b0, 1); g.fillPoints(pontosHex(p.x, p.y, 13), true);
      g.lineStyle(4, 0x3a2204, 1); g.strokePoints(pontosHex(p.x, p.y, 0), true);
      seta.fillStyle(0x3a2204, 1); seta.fillTriangle(-14, -14, 14, -14, 0, 8);
      seta.fillStyle(0xffd23c, 1); seta.fillTriangle(-9, -11, 9, -11, 0, 3);
      this.avisosVis.push(g); this.setasSeguras.push(seta);
    }
    if (this.setasSeguras.length) this.tweens.add({ targets: this.setasSeguras.slice(), y: '-=9', duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (this.avisosVis.length) this.tweens.add({ targets: this.avisosVis.slice(), alpha: 1, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  // golpe mortal que se resolve pela posição: contorno dourado em toda casa onde este jogador ficaria a salvo agora
  desenharPosicao() {
    const e = this.estado, j = e?.atores.jogador, m = !e?.fim && j?.vida > 0 ? REGRAS.monstrosVivos(e).find((o) => ['longe', 'junto', 'separados'].includes(o.mortal?.tipo)) : null;
    const k = m ? Object.values(e.atores).filter((a) => a !== j && a.vida > 0).map((a) => a.id + a.x + ',' + a.y).join('|') + m.mortal.vence : '';
    if (k === (this.posicaoVista || '')) return;
    this.posicaoVista = k; this.posicaoG?.destroy(); this.posicaoG = null;
    if (!m) return;
    const g = this.posicaoG = this.add.graphics().setDepth(-8934);
    e.casas.forEach((linha, y) => linha.forEach((_, x) => {
      if (BLOQUEIA.has(e.casas[y][x]) || (m.x === x && m.y === y) || !REGRAS.situacaoMortal(e, m, { ...j, x, y }).ok) return;
      const p = this.tela(x, y);
      g.fillStyle(0xffc21e, 0.42); g.fillPoints(pontosHex(p.x, p.y, 3), true);
      g.lineStyle(2, 0x5a3a08, 0.55); g.strokePoints(pontosHex(p.x, p.y, 3), true);
      g.lineStyle(2, 0xffe27a, 0.95); g.strokePoints(pontosHex(p.x, p.y, 7), true);
    }));
  }
  // o golpe mortal estoura: clarão na cor do chefão e uma coluna em cima de quem não cumpriu a tarefa
  async animarMortal(ev) {
    this.limparAvisos();
    const chefe = this.estado.atores[ev.ator], [cor, claro] = this.efeitoGolpe(ev.tipoChefe || chefe?.tipo).cores, c = Phaser.Display.Color.IntegerToRGB(cor);
    const localizar = (id) => this.sprites[id] || this.aliados?.get(this.estado.atores[id]?.uid)?.sprite;
    this.texto(this.sprites[ev.ator], '☠ ' + ev.nome, '#ff5a4a', 20, -78);
    this.registrarLog('sis', ev.caem.length ? `<b>${ev.nome}</b> derrubou quem não cumpriu a tarefa.` : `<b>${ev.nome}</b> não derrubou ninguém!`);
    this.cameras.main.shake(ev.caem.length ? 480 : 220, ev.caem.length ? 0.012 : 0.005);
    this.cameras.main.flash(320, c.r, c.g, c.b);
    await Promise.all(ev.caem.map(localizar).filter(Boolean).map((s) => {
      const col = this.add.rectangle(s.x, s.y + 6, 30, 220, cor, 0.75).setOrigin(0.5, 1).setStrokeStyle(3, claro).setScale(0.2, 1).setDepth(s.depth + 1);
      return this.tween({ targets: col, scaleX: 1.2, duration: 160, yoyo: true, hold: 220 }).then(() => col.destroy());
    }));
    if (!ev.caem.length) await this.esperar(260);
  }
  async animarEstouro(ev) {
    this.limparAvisos();
    const casas = ev.casas, chefe = this.estado.atores[ev.ator], tipo = ev.tipoChefe || chefe?.tipo;
    if (!casas.length) return;
    const { nome, cores } = this.efeitoGolpe(tipo), forma = REGRAS.MONSTROS[tipo]?.especial?.avisado?.forma, muitas = casas.length > 24;
    // onda, leque e rachaduras correm a partir do chefe; os outros abrem do meio para fora
    const origem = chefe && ['onda', 'leque', 'perto', 'vortice', 'estrela'].includes(forma) ? chefe : casas[Math.floor(casas.length / 2)];
    const esperas = [], subindo = [];
    this.cameras.main.shake(260, 0.007);
    for (const c of casas) {
      const p = this.tela(c.x, c.y), d = Math.min(8, hexDist(c, origem)) * 55, prf = prof(c.x, c.y) + 0.7, n0 = (c.x + c.y * 2) % 3;
      const brilho = this.add.image(p.x, p.y, 'marca_' + nome).setDepth(-8940);
      this.tweens.add({ targets: brilho, alpha: 0, delay: d + 120, duration: 420, onComplete: () => brilho.destroy() });
      // cada casa começa num quadro, lado e altura diferentes
      const base = 'estouro_' + nome + (nome === 'prisma' ? (c.x + c.y * 3) % 4 : '');
      const o = this.add.image(p.x, p.y + 9, base + n0).setOrigin(0.5, 1).setScale(0.9, 0).setFlipX((c.x + c.y) % 2 === 1).setDepth(prf);
      subindo.push([o, base, n0]);
      esperas.push(this.tween({ targets: o, scaleY: 1 + n0 * 0.1, delay: d, duration: 150, ease: 'Quad.easeOut', hold: 230 })
        .then(() => this.tween({ targets: o, scaleY: 0.25, alpha: 0, duration: 260 })).then(() => o.destroy()));
      for (let i = 0; i < (muitas ? 1 : 3); i++) {
        const f = this.add.rectangle(p.x + (i - 1) * 9, p.y - 6, 3, 3, cores[i % 2]).setDepth(prf + 0.1).setAlpha(0);
        this.tweens.add({ targets: f, y: p.y - 34 - i * 6, x: f.x + (i - 1) * 8, alpha: { from: 1, to: 0 }, delay: d + 60, duration: 420, onComplete: () => f.destroy() });
      }
    }
    let q = 0;
    const troca = this.time.addEvent({ delay: 80, loop: true, callback: () => { q++; for (const [o, base, n] of subindo) if (o.scene) o.setTexture(base + ((n + q) % 3)); } });
    await Promise.all(esperas);
    troca.remove();
  }

  // fogo, gelo, espinhos, mato, água, armadilhas e estandarte
  desenharChao() {
    const g = this.camadaChao; if (!g) return;
    this.desenharAvisos();
    g.clear();
    for (const o of this.runasVis || []) {
      this.tweens.killTweensOf(o);
      if (o && o.scene) o.destroy();
    }
    this.runasVis = [];
    const losango = (p, cor, alfa, borda) => {
      const pts = pontosHex(p.x, p.y, 3);
      g.fillStyle(cor, alfa); g.fillPoints(pts, true);
      if (borda) { g.lineStyle(1.5, borda, 0.9); g.strokePoints(pts, true); }
    };
    for (const [k, c] of Object.entries(this.estado.chao || {})) {
      const [x, y] = k.split(',').map(Number), p = this.tela(x, y);
      if (c.agua) losango(p, 0x3a6aa8, 0.75, 0x9ac4f0);
      if (c.bosque) { losango(p, 0x3c7a46, 0.45, 0x7ec88a); for (const [dx, dy] of [[-10, 2], [8, -2], [0, 5]]) { g.fillStyle(0x6fbf7a, 0.9); g.fillTriangle(p.x + dx - 3, p.y + dy, p.x + dx + 3, p.y + dy, p.x + dx, p.y + dy - 8); } }
      if (c.espinho) { losango(p, 0x2e4a30, 0.5, 0x9ad0a0); g.lineStyle(1.5, 0xb8e0b0, 0.9); for (const dx of [-12, -4, 4, 12]) g.lineBetween(p.x + dx, p.y + 3, p.x + dx + 2, p.y - 6); }
      if (c.poca) { losango(p, 0x2f6fb8, 0.4, 0x8fd4ff); g.lineStyle(1.2, 0xcdeeff, 0.8); g.strokeEllipse(p.x - 4, p.y + 1, 14, 5); g.strokeEllipse(p.x + 8, p.y - 3, 8, 3); }
      if (c.gelo) losango(p, 0xbfe4ff, 0.45, 0xe8f6ff);
      if (c.fonte) { losango(p, 0x8fd4ff, 0.28, 0xd8f4ff); g.fillStyle(0xe8fbff, 0.9); for (const [dx, dy] of [[-9, 1], [0, -4], [8, 2]]) g.fillCircle(p.x + dx, p.y + dy, 2); }
      if (c.santuario) { losango(p, 0xffe070, 0.3, 0xfff3b0); g.fillStyle(0xfffbe0, 0.9); g.fillRect(p.x - 1, p.y - 7, 2, 10); g.fillRect(p.x - 5, p.y - 3, 10, 2); }
      if (c.nevoa) { losango(p, 0x8a9be0, 0.34, 0xc8d0ff); g.fillStyle(0xdfe4ff, 0.35); for (const [dx, dy, l] of [[-7, 2, 20], [6, -3, 18], [0, -8, 14]]) g.fillEllipse(p.x + dx, p.y + dy, l, 6); }
      if (c.nuvem) { losango(p, 0x6a3aa0, 0.32, 0xc084ff); g.fillStyle(0x9be85a, 0.85); for (const [dx, dy] of [[-10, 2], [-2, -6], [7, 0], [2, 5]]) g.fillCircle(p.x + dx, p.y + dy, 2); }
      if (c.fogoFatuo) { losango(p, 0x6a2a90, 0.42, 0xff8ad0); for (const [dx, dy] of [[-8, 2], [6, 0], [0, -4]]) { g.fillStyle(0xb050ff, 0.95); g.fillTriangle(p.x + dx - 4, p.y + dy + 3, p.x + dx + 4, p.y + dy + 3, p.x + dx, p.y + dy - 10); g.fillStyle(0xffb0e8, 0.95); g.fillTriangle(p.x + dx - 2, p.y + dy + 3, p.x + dx + 2, p.y + dy + 3, p.x + dx, p.y + dy - 4); } }
      if (c.muro) { losango(p, 0x8fd4ff, 0.5, 0xf2fcff); for (const [dx, alt, l] of [[-9, 22, 6], [0, 32, 7], [9, 18, 6]]) { g.fillStyle(0x3d8fdc, 1); g.fillTriangle(p.x + dx - l, p.y + 4, p.x + dx + l, p.y + 4, p.x + dx, p.y - alt); g.fillStyle(0xd8f4ff, 0.95); g.fillTriangle(p.x + dx - l, p.y + 4, p.x + dx, p.y + 4, p.x + dx, p.y - alt); } }
      if (c.chamas) { losango(p, 0xd0601e, 0.45, 0xffb060); for (const [dx, dy] of [[-8, 2], [6, 0], [0, -3]]) { g.fillStyle(0xffa040, 0.95); g.fillTriangle(p.x + dx - 4, p.y + dy + 3, p.x + dx + 4, p.y + dy + 3, p.x + dx, p.y + dy - 9); g.fillStyle(0xffe08a, 0.95); g.fillTriangle(p.x + dx - 2, p.y + dy + 3, p.x + dx + 2, p.y + dy + 3, p.x + dx, p.y + dy - 4); } }
      if (c.armadilha && c.armadilha.lado === 'jogador') { g.lineStyle(2, 0xc0e8a0, 0.95); g.strokeCircle(p.x, p.y, 7); g.lineBetween(p.x - 5, p.y - 5, p.x + 5, p.y + 5); g.lineBetween(p.x + 5, p.y - 5, p.x - 5, p.y + 5); }
      if (c.mina && c.mina.lado === 'jogador') { g.fillStyle(0x2a2420, 1); g.fillCircle(p.x, p.y, 6); g.fillStyle(0xffa040, 1); g.fillCircle(p.x, p.y - 2, 2); }
      if (c.estandarte) { g.lineStyle(3, 0x6a4a30, 1); g.lineBetween(p.x, p.y + 2, p.x, p.y - 44); g.fillStyle(0xf2dc96, 1); g.fillTriangle(p.x, p.y - 44, p.x + 18, p.y - 38, p.x, p.y - 30); }
      if (c.invocacao) {
        const corI = c.invocacao.cor === 'rubro' ? 0xff6242 : c.invocacao.cor === 'violeta' ? 0x9a5ce0 : 0x64bfff;
        const claroI = c.invocacao.cor === 'rubro' ? 0xffd2a8 : c.invocacao.cor === 'violeta' ? 0xe2c8ff : 0xd8f4ff;
        g.fillStyle(corI, 0.25); g.fillEllipse(p.x, p.y + 2, 34, 16);
        g.lineStyle(1.5, claroI, 0.9); g.strokeEllipse(p.x, p.y + 2, 32, 15);
        g.fillStyle(0x2a2434, 1); g.fillRoundedRect(p.x - 6, p.y - 26, 12, 26, 3);
        g.lineStyle(1.4, claroI, 0.9); g.strokeRoundedRect(p.x - 6, p.y - 26, 12, 26, 3);
        g.fillStyle(corI, 1);
        g.fillPoints([
          new Phaser.Geom.Point(p.x, p.y - 39), new Phaser.Geom.Point(p.x + 8, p.y - 29),
          new Phaser.Geom.Point(p.x, p.y - 19), new Phaser.Geom.Point(p.x - 8, p.y - 29),
        ], true);
        g.fillStyle(0xffffff, 0.85); g.fillCircle(p.x, p.y - 29, 2.5);
      }
      if (c.runa) {
        const estiloR = c.runa === 'poder'
          ? { cor: 0xff4e3a, claro: 0xffcfb0, meio: 0xff8a4c, tipo: 'poder' }
          : c.runa === 'energia'
            ? { cor: 0xf4cc3e, claro: 0xfff8c8, meio: 0xffe478, tipo: 'energia' }
            : { cor: 0x4caeff, claro: 0xd6f2ff, meio: 0x8ad2ff, tipo: 'escudo' };
        // Círculo rúnico arcano no chão (2 anéis concêntricos + estrela hexagonal)
        g.fillStyle(estiloR.cor, 0.18);
        g.fillEllipse(p.x, p.y + 1, 44, 22);
        g.lineStyle(1.6, estiloR.claro, 0.85);
        g.strokeEllipse(p.x, p.y + 1, 42, 21);
        g.lineStyle(1, estiloR.meio, 0.7);
        g.strokeEllipse(p.x, p.y + 1, 28, 14);
        for (let r = 0; r < 6; r++) {
          const ang = (r * Math.PI) / 3;
          g.lineBetween(p.x + Math.cos(ang) * 12, p.y + 1 + Math.sin(ang) * 6, p.x + Math.cos(ang) * 20, p.y + 1 + Math.sin(ang) * 10);
        }
        // Halo pulsante no chão
        const halo = this.add.ellipse(p.x, p.y + 1, 40, 19, estiloR.cor, 0.22)
          .setStrokeStyle(1.5, estiloR.claro, 0.9).setDepth(-9400);
        this.tweens.add({ targets: halo, scaleX: 1.16, scaleY: 1.16, alpha: 0.48, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.runasVis.push(halo);

        // Pilar de luz sutil + cristal prismático multifacetado + símbolo vetorial
        const rg = this.add.graphics();
        rg.fillStyle(estiloR.cor, 0.14);
        rg.fillRect(-7, -34, 14, 34);
        rg.fillStyle(estiloR.cor, 0.28);
        rg.fillCircle(0, -14, 13);
        rg.fillStyle(estiloR.cor, 0.96);
        rg.fillPoints([
          new Phaser.Geom.Point(0, -28), new Phaser.Geom.Point(10, -14),
          new Phaser.Geom.Point(0, 0), new Phaser.Geom.Point(-10, -14),
        ], true);
        rg.fillStyle(estiloR.claro, 0.78);
        rg.fillPoints([
          new Phaser.Geom.Point(0, -28), new Phaser.Geom.Point(10, -14),
          new Phaser.Geom.Point(0, -11), new Phaser.Geom.Point(-4, -17),
        ], true);
        rg.lineStyle(1.4, 0xffffff, 0.95);
        rg.strokePoints([
          new Phaser.Geom.Point(0, -28), new Phaser.Geom.Point(10, -14),
          new Phaser.Geom.Point(0, 0), new Phaser.Geom.Point(-10, -14),
        ], true);
        // Símbolo geométrico limpo no centro do cristal
        rg.lineStyle(1.6, 0xffffff, 0.95);
        if (estiloR.tipo === 'poder') {
          rg.lineBetween(-3, -10, 3, -18); rg.lineBetween(-2, -16, 2, -12);
        } else if (estiloR.tipo === 'energia') {
          rg.lineBetween(1, -20, -3, -14); rg.lineBetween(-3, -14, 3, -14); rg.lineBetween(3, -14, -1, -8);
        } else {
          rg.strokePoints([
            new Phaser.Geom.Point(0, -19), new Phaser.Geom.Point(4, -16),
            new Phaser.Geom.Point(3, -11), new Phaser.Geom.Point(0, -9),
            new Phaser.Geom.Point(-3, -11), new Phaser.Geom.Point(-4, -16),
          ], true);
        }
        rg.fillStyle(estiloR.claro, 0.95);
        rg.fillCircle(-12, -18, 1.7);
        rg.fillCircle(12, -11, 1.5);
        rg.fillCircle(0, -32, 1.6);
        const cont = this.add.container(p.x, p.y - 2, [rg]).setDepth(prof(x, y) + 0.15);
        this.tweens.add({ targets: cont, y: p.y - 9, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.runasVis.push(cont);
      }
    }
  }

  texto(sprite, conteudo, cor, tamanho, dy) {
    conteudo = ICONES.limpo(conteudo);
    const t = this.add.text(sprite.x, sprite.y + dy, conteudo, {
      fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: Math.round(tamanho * 1.22) + 'px', color: cor, stroke: '#111', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(70000).setResolution(2);
    this.tweens.add({ targets: t, y: t.y - 30, alpha: 0, duration: 1000, onComplete: () => t.destroy() });
  }

  // A vitória não chegou ao servidor: o jogador escolhe tentar de novo ou sair sem o prêmio.
  perguntarGravar() {
    return new Promise((ok) => {
      const painel = document.createElement('div');
      painel.className = 'fim-combate';
      painel.innerHTML = `<div class="fim-topo"><h2>Vitória!</h2></div>
        <p>A internet falhou e o prêmio ainda não foi salvo. Confira a conexão e tente de novo.</p>
        <button type="button" data-r="1">Tentar de novo</button> <button type="button" data-r="">Sair sem o prêmio</button>`;
      painel.querySelectorAll('button').forEach((b) => { b.onclick = () => { painel.remove(); ok(!!b.dataset.r); }; });
      this.ui.appendChild(painel);
      this.events.once('shutdown', () => ok(false));
    });
  }

  async checarFim() {
    const e = this.estado;
    if (!e.fim) return false;
    if (this.fimMostrado) return true;
    this.fimMostrado = true;
    clearInterval(this.relogio);
    this.relogio = null;
    this.limparRealces();
    this.atualizarUi();
    const vitoria = e.fim === 'vitoria';
    if (vitoria) {
      for (const mid of this.monstrosIds) {
        const sp = this.sprites[mid];
        if (sp && sp.alpha > 0.05) this.tweens.add({ targets: sp, alpha: 0, scaleY: 0.2, duration: 400 });
      }
      // A gravação corre junto com a animação, antes do clique em Continuar.
    } else await this.tween({ targets: this.sprites.jogador, alpha: 0.2, angle: 80, duration: 500 });
    if (!this.ui) return true;
    let gravacao=vitoria?await SERVIDOR.finalizarLuta(this.dados.mundo,this.jogadas):null;
    while(this.ui && gravacao?.tentar && !SERVIDOR.perdeuPosse && await this.perguntarGravar()) gravacao=await SERVIDOR.finalizarLuta(this.dados.mundo,this.jogadas);
    if(!this.ui) return true;
    if(vitoria && (!gravacao || gravacao.erro)) {
      this.dados.aoTerminar({fim:e.fim,gravacao:gravacao||{erro:'Sem conexão.'}});
      return true;
    }
    if (this.dados.torre) { TORRE_PRISMA.fimDeLuta(this, vitoria, gravacao); return true; }
    const {xp=0,moedas=0,drops={},reliquias=[],perdidos=0,pinceladas=0}=gravacao?.resposta||{};
    const textoDrops=Object.entries(drops).map(([m,q])=>q+'x '+REGRAS.MATERIAIS[m].nome).join(', ');
    const relHtml=reliquias.map(it=>{
      const rar=REGRAS.RARIDADES[it.raridade];
      return '<div class="drop-reliquia" style="--rc:'+rar.cor+'">★ '+rar.nome+' · <b>'+it.nome+'</b><br><small>'+REGRAS.descreverItem(it)+'</small></div>';
    }).join('');
    const resumo = REGRAS.notaCombate ? REGRAS.notaCombate(e) : null;
    const rankHtml = resumo && vitoria ? `<div class="rank-luta rank-${resumo.nota}">Rank ${resumo.nota}</div>` : '';
    const statsHtml = resumo ? `<div class="stats-fim">
      <div><small>Turnos</small><b>${resumo.turnos}</b></div>
      <div><small>Dano Total</small><b>${resumo.danoCausado}</b></div>
      <div><small>Dano/Turno</small><b>${resumo.dpt}</b></div>
      <div><small>Maior Golpe</small><b>${resumo.maiorGolpe}</b></div>
      <div><small>Críticos</small><b>${resumo.criticos}</b></div>
      <div><small>Mitigado</small><b>${resumo.danoAbsorvido}</b></div>
      <div><small>Combo Máx</small><b>x${resumo.comboMax}</b></div>
      <div><small>Runas / Ress.</small><b>${resumo.runas} / ${resumo.ressonancias}</b></div>
    </div>` : '';
    const painel = document.createElement('div');
    painel.className = 'fim-combate';
    painel.innerHTML = `<div class="fim-topo"><h2>${vitoria ? 'Vitória!' : 'Derrota'}</h2>${rankHtml}</div>
      <p>${vitoria ? `+${xp} XP · +${moedas} moedas${pinceladas ? ` · +${pinceladas} ${pinceladas === 1 ? 'pincelada' : 'pinceladas'}` : ''}${textoDrops ? `<br>Pegou: ${textoDrops}` : ''}` : 'Você volta ao começo da região, sem perder nada.'}</p>
      ${statsHtml}
      ${relHtml}
      ${perdidos ? `<p><b>Mochila cheia:</b> ${perdidos === 1 ? 'uma peça caiu e ficou' : perdidos + ' peças caíram e ficaram'} para trás.</p>` : ''}
      <button>Continuar</button>`;
    this.ui.appendChild(painel);
    const btn = painel.querySelector('button');
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = 'Salvando...';
      this.dados.aoTerminar({ fim: e.fim, gravacao, xp, drops, jogadas: this.jogadas });
    });
    return true;
  }
}
