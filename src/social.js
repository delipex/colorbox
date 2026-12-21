// Comandos de sala são validados pela função jogo. Broadcast só serve de aviso.
const SOCIAL = {
  async pedir(c,d) {
    try {
      const {data,error}=await c.rede.sb.functions.invoke('jogo',{body:{acao:'sessaoPX',dados:d,personagem:c.personagem.id}});
      if(error) {
        let msg;
        try{msg=(await error.context.json()).erro;}catch{}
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
    const destinos=c.rede.partyLista().filter(m=>m.zona===c.zona).map(m=>m.id);
    let r=await this.pedir(c,convite?{op:'entrar',tipo:'party',sala:convite.salaId,sementeDungeon:batalha.sementeDungeon,faixaTier:batalha.faixaTier}:{op:'party',destinos,batalha});
    if(!r.erro && !convite) c.rede.convidarCombateParty({salaId:r.sala,zona:c.zona,monstroIdx:batalha.monstro,centro:batalha.centro});
    while(!r.erro && !r.fim && !r.arena && c.sys.isActive()) {
      c.mostrarAviso('Party · '+Object.keys(r.membros).length+' na sala · aguardando convites ('+Math.max(0,Math.ceil((r.ate-r.agora)/1000))+'s)',1800);
      await new Promise(resolve=>setTimeout(resolve,1450));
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
    let ocupado=false,timer;
    function fechar(){clearInterval(timer);box.remove();}
    async function enviar(op){
      if(ocupado)return;
      ocupado=true;
      const a=await SOCIAL.pedir(c,{sala:r.sala,v:r.v,op,itens:[...selecao]});
      ocupado=false;
      if(a.erro) {
        if(a.erro.includes('expirada'))fechar();
        if(box.querySelector('output'))box.querySelector('output').textContent=a.erro;
        return;
      }
      if(a.v!==r.v || a.fim){r=a;desenhar();}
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
        ok.onclick=()=>enviar('confirmar');
      }
      criar('button','Cancelar').onclick=()=>enviar('cancelar');
      criar('output','');
    }
    box.oncancel=e=>{e.preventDefault();enviar('cancelar');};
    timer=setInterval(()=>enviar('ler'),2000);
    c.events.once('shutdown',fechar);
    desenhar();
  }
};
