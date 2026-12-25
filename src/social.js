/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Comandos de sala são validados pela função jogo. Broadcast só serve de aviso.
const SOCIAL = {
  // O canal carrega apenas a versão. Estado, resultados e ofertas vêm da função jogo.
  // "folga": espera a mais antes de ler, para a jogada pronta (acompanhar) chegar antes.
  observar(c,sala,versao,avisar,folga=()=>0) {
    const sb=c.rede.sb;
    const canal=sb.channel('px-sala-'+sala,{config:{broadcast:{self:false}}});
    let pronto=false,fechado=false,ping=0,timer,ultimo=0,semFalta=false,visto=0;
    const ler=v=>{
      if(fechado || document.hidden) return;
      const aviso=Number.isSafeInteger(v);
      if(aviso)visto=Math.max(visto,v);
      else semFalta=true; // voltou à tela ou à internet: lê de qualquer jeito
      clearTimeout(timer);
      timer=setTimeout(()=>{
        if(!semFalta && visto<=versao())return; // a jogada já chegou pronta
        semFalta=false;
        ultimo=Date.now();
        avisar();
      },Math.max(15,60-(Date.now()-ultimo))+(aviso?folga():0));
    };
    function publicar(v) {
      if(fechado)return;
      if(!pronto){ping=Math.max(ping,v);return;}
      canal.send({type:'broadcast',event:'v',payload:{v}}).catch(()=>{});
    }
    canal.on('broadcast',{event:'v'},({payload})=>{
      if(Number.isSafeInteger(payload?.v) && payload.v>versao()) ler(payload.v);
    }).subscribe(status=>{
      pronto=status==='SUBSCRIBED';
      if(pronto && !fechado) {
        if(ping){publicar(ping);ping=0;}
        ler();
      }
    });
    document.addEventListener('visibilitychange',ler);
    window.addEventListener('online',ler);
    function fechar(){
      if(fechado)return;
      fechado=true;
      clearTimeout(timer);
      window.removeEventListener('online',ler);
      document.removeEventListener('visibilitychange',ler);
      setTimeout(()=>sb.removeChannel(canal).catch(()=>{}),350);
    }
    return {publicar,fechar,conectado:()=>pronto&&!fechado};
  },
  // Aqui o servidor entrega a jogada pronta. Só quem está na luta escuta, e nenhum navegador escreve.
  acompanhar(c,sala,receber) {
    const sb=c.rede.sb, canal=sb.channel('px-luta-'+sala,{config:{private:true}});
    let entregou=false,fechado=false;
    canal.on('broadcast',{event:'e'},({payload})=>{
      if(fechado || !Number.isSafeInteger(payload?.v)) return;
      entregou=true;
      receber(payload);
    }).subscribe(status=>{ if(status!=='SUBSCRIBED') entregou=false; });
    return {
      entregando:()=>entregou&&!fechado, // só confia depois de receber a primeira
      fechar(){ if(fechado)return; fechado=true; setTimeout(()=>sb.removeChannel(canal).catch(()=>{}),350); },
    };
  },
  async pedir(c,d) {
    if(SERVIDOR.perdeuPosse)return {erro:'Sua conta entrou em outro lugar.'};
    try {
      const controle=new AbortController();
      const prazo=setTimeout(()=>controle.abort(),12000);
      const {data,error}=await c.rede.sb.functions.invoke(FUNCAO_JOGO.nome,{signal:controle.signal,body:{acao:'sessaoPX',dados:d,personagem:c.personagem.id,sessao:SERVIDOR.sessao}}).finally(()=>clearTimeout(prazo));
      if(error) {
        FUNCAO_JOGO.conferir(error);
        let msg;
        try{const corpo=await error.context.json();msg=corpo.erro;if(corpo.outroLugar)SERVIDOR.outroLugar(c.rede);}catch{}
        if(!d.repetiu && (msg?.includes('Progresso alterado')||!msg) && ['ler','entrar'].includes(d.op)) {
          await new Promise(ok=>setTimeout(ok,400+Math.random()*400));
          return this.pedir(c,{...d,repetiu:true});
        }
        return {erro:msg||'Falha de conexão.'};
      }
      if(data.erro) return {erro:data.erro};
      if(data.personagem?.inventario) {
        const n=c.personagem.nivel;
        Object.assign(c.personagem,REGRAS.normalizar({...c.personagem,...data.personagem}));
        SERVIDOR.sincronizarPersonagem(c,n);
      }
      return data.resposta;
    }catch{return {erro:'Falha de conexão.'};}
  },
  async reunir(c,batalha,convite) {
    const destinos=c.rede.partyLista().filter(m=>m.zona===c.zona&&!m.ausente).map(m=>m.id);
    const ap=typeof VISUAL!=='undefined'?VISUAL.aparenciaDe(c.personagem):c.personagem.aparencia||null;
    const cor=typeof VISUAL!=='undefined'?VISUAL.corPrincipal(c.personagem):'neutro';
    let r=await this.pedir(c,convite?{op:'entrar',tipo:'party',sala:convite.salaId,sementeDungeon:batalha.sementeDungeon,faixaTier:batalha.faixaTier,mapaV:batalha.mapaV,aparencia:ap,cor}:{op:'party',destinos,batalha,aparencia:ap,cor});
    if(!r.erro && !convite) c.rede.convidarCombateParty({salaId:r.sala,zona:c.zona,monstroIdx:batalha.monstro,centro:batalha.centro});
    while(!r.erro && !r.fim && !r.arena && c.sys.isActive()) {
      c.mostrarAviso('Party · '+Object.keys(r.membros).length+' na sala · aguardando convites ('+Math.max(0,Math.ceil((r.ate-r.agora)/1000))+'s)',1800);
      await new Promise(resolve=>setTimeout(resolve,Math.min(900,Math.max(250,r.ate-r.agora+120))));
      r=await this.pedir(c,{op:'ler',sala:r.sala,v:r.v});
    }
    if(r.fim && r.resultado)c.mostrarAviso('Batalha encerrada · '+r.fim,4000);
    if(!r.arena||r.fim) return {erro:r.erro||r.fim||'Convite encerrado.'};
    return {resposta:{...r.inicio,sessao:r}};
  },
  async troca(c,alvo,convite) {
    if(c.emCombate||c.iniciandoCombate||document.getElementById('px-troca')) return;
    const box=document.createElement('dialog');
    box.id='px-troca';
    box.textContent='Abrindo troca…';
    document.body.append(box); box.oncancel=e=>e.preventDefault(); box.showModal();
    const eu=c.personagem.id;
    let r=await this.pedir(c,convite?{op:'entrar',tipo:'troca',sala:convite}:{op:'troca',destinos:[alvo]});
    if(r.erro||r.tipo!=='troca'){box.remove();c.mostrarAviso(r.erro||'Convite inválido.');return;}
    if(!convite)c.rede.convidarTroca(alvo,r.sala);
    const selecao=new Set();
    let ocupado=false,timer,pendente=null;
    const canal=SOCIAL.observar(c,r.sala,()=>r.v,()=>enviar('ler'));
    if(r.mudou)canal.publicar(r.v);
    const expira=Date.now()+Math.max(0,r.ate-r.agora);
    function fechar(){clearInterval(timer);canal.fechar();box.remove();c.events.off('shutdown',fechar);}
    async function enviar(op){
      if(!box.isConnected)return;
      if(ocupado){if(op!=='ler'||!pendente)pendente={op,v:r.v};return;}
      ocupado=true;
      if(op!=='ler')box.querySelectorAll('button').forEach(b=>b.disabled=true);
      const a=await SOCIAL.pedir(c,{sala:r.sala,v:r.v,op,itens:[...selecao]});
      ocupado=false;
      if(!box.isConnected)return;
      if(a.erro&&op==='cancelar'){fechar();c.mostrarAviso('Troca fechada. Se o servidor não recebeu, ela se encerra sozinha em até 2 minutos.',4500);return;}
      if(pendente){
        const prox=pendente;pendente=null;
        setTimeout(()=>{
          // a oferta mudou entre o toque e agora: confirmar de novo, vendo os itens
          if(prox.op==='confirmar'&&prox.v!==r.v){const s=box.querySelector('output');if(s)s.textContent='A oferta mudou. Confira os itens.';return;}
          enviar(prox.op);
        },150);
      }
      if(a.erro) {
        if(op!=='ler') {desenhar();setTimeout(()=>enviar('ler'),350);}
        if(a.erro.includes('expirada'))fechar();
        if(box.querySelector('output'))box.querySelector('output').textContent=a.erro;
        return;
      }
      if(a.mudou)canal.publicar(a.v);
      if(a.v!==r.v || a.fim || op!=='ler'){r=a;desenhar();}
    }
    const criar=(tag,txt,pai=box)=>{
      const el=document.createElement(tag);el.textContent=txt;pai.append(el);return el;
    };
    function desenhar(){
      box.replaceChildren();
      criar('h2','Troca de equipamentos');
      if(r.fim){
        fechar();c.mostrarAviso(r.fim,4000);
        if(r.fim==='Troca concluída')document.querySelectorAll('.painel-lateral').forEach(n=>n.remove());
        return;
      }
      const descrever=it=>it.nome+' +'+(it.aprimoramento||0)+' · Nv '+REGRAS.nivelRequeridoEquip(it)+' · '+(it.raridade||'')+' · '+REGRAS.descreverItem(it);
      if(Object.keys(r.membros).length<2)criar('p','Aguardando o outro jogador aceitar…');
      else {
        for(const [id,m] of Object.entries(r.membros)){
          criar('h3',(id===eu?'Sua oferta':m.nome)+(r.ok[id]?' ✓ Confirmada':''));
          for(const it of r.ofertas[id]||[])criar('p',descrever(it));
        }
        criar('small','Marque até 6 itens da mochila. Alterar a oferta desfaz as duas confirmações.');
        const lista=criar('section','');
        for(const it of c.personagem.inventario.itens){
          if(Object.values(c.personagem.equipados).includes(it.id)||it.vinculado||it.intransferivel||it.missao)continue;
          const label=criar('label','',lista), input=criar('input','',label);
          input.type='checkbox';input.checked=selecao.has(it.id);
          input.onchange=()=>{if(input.checked && selecao.size>=6){input.checked=false;return;}if(input.checked)selecao.add(it.id);else selecao.delete(it.id);};
          label.append(document.createTextNode(descrever(it)));
        }
        criar('button','Atualizar oferta').onclick=()=>enviar('ofertar');
        const ok=criar('button',r.ok[eu]?'Confirmado ✓':'Confirmar troca');
        ok.disabled=!!r.ok[eu]||!Object.keys(r.membros).every(k=>r.ofertas[k]?.length);
        ok.onclick=()=>{
          const enviada=r.ofertas[eu]||[];
          if(enviada.length!==selecao.size||enviada.some(it=>!selecao.has(it.id))){
            box.querySelector('output').textContent='Atualize sua oferta antes de confirmar.';return;
          }
          enviar('confirmar');
        };
      }
      criar('button','Cancelar').onclick=()=>enviar('cancelar');
      criar('output','');
    }
    box.oncancel=e=>{e.preventDefault();enviar('cancelar');};
    timer=setInterval(()=>{if(!document.hidden)enviar('ler');},30000);
    setTimeout(()=>enviar('ler'),Math.max(500,expira-Date.now()+200));
    c.events.once('shutdown',fechar);
    desenhar();
  }
};
