/* On-device conversational option. The model receives plain text, never ledger access. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.FluxoAssistantModel=api;
})(globalThis,function(){
  'use strict';
  const normalized=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const common=new Set('agora ajuda ajudar apenas aplicativo comigo como comeco comecando coisa disse dispositivo estou estas este isso mesmo minha muito nesse neste nesta nosso onde outra outro para pela pelo pode podem posso preciso quero sabe sobre tambem tenho temos tudo voce voces fluxo chat consegue conversa ideia pode trocar fica falar'.split(' '));
  const tokens=s=>new Set((normalized(s).match(/\b[a-z][a-z0-9]{3,}\b/g)||[]).filter(w=>!common.has(w)));
  function references(ask,catalog){
    const query=tokens(ask);
    return catalog.filter(x=>typeof x?.text==='string').map((x,i)=>{
      const content=tokens(x.text);
      return {text:x.text.slice(0,500),rank:[...query].filter(w=>content.has(w)).length,i};
    }).sort((a,b)=>b.rank-a.rank||a.i-b.i).filter(x=>x.rank>0).slice(0,2).map(x=>x.text);
  }
  function create({engine,allowed,catalog}){
    let generation=0, active=null, ready=false, history=[];
    function stop(){
      generation++;
      ready=false; history=[];
      const previous=active; active=null;
      try{previous?.dispose();}catch(_){}
    }
    async function enable(progress=()=>{}){
      if(!allowed())return false;
      if(ready)return true;
      stop();
      const turn=generation;
      try{
        active=engine();
        await active.load(progress);
        if(turn!==generation)return false;
        if(!allowed()){stop();return false;}
        ready=true; return true;
      }catch(_){if(turn===generation)stop();return false;}
    }
    async function reply(text,fallback){
      // No generative result can cross the transaction or preview boundary.
      if(!ready||!allowed()||!['info','unknown'].includes(fallback?.kind))return fallback;
      if(fallback.kind==='info'){
        history.push({role:'user',content:text.slice(0,320)},{role:'assistant',content:fallback.message.slice(0,360)});
        history=history.slice(-4);
        return fallback;
      }
      const turn=generation;
      try{
        const output=await active.answer({question:text.slice(0,320),history:history.slice(-4),
          fallback:fallback.kind==='info'?fallback.message.slice(0,600):'',
          references:references(text,catalog())});
        if(turn!==generation||!allowed()||typeof output!=='string')return fallback;
        const message=output.replace(/<think>[\s\S]*?<\/think>/gi,'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,750);
        const outputKey=normalized(message);
        if(!message||/\b(?:salvei|cadastrei|registrei|apaguei|transferi|alterei|ativei|desativei|executei)\b/.test(outputKey)||
          /\b(?:digite|informe|passe|envie|mande|diga|preciso|forneca|insira|passar|informar)\b[^.!?\n]{0,55}\b(?:senha|cvv|token bancario|credenciais|numero (?:do|de) cartao)\b/.test(outputKey))return fallback;
        history.push({role:'user',content:text.slice(0,320)},{role:'assistant',content:message.slice(0,360)});
        history=history.slice(-4);
        return {message};
      }catch(_){if(turn===generation)stop();return fallback;}
    }
    return {enable,reply,stop,isReady:()=>ready};
  }
  function browserEngine(){
    const worker=new Worker(new URL('finance-assistant-model-worker.js',document.baseURI),{type:'module',name:'fluxo-modelo-local'});
    let next=0; const requests=new Map();
    function failed(){
      for(const p of requests.values()){clearTimeout(p.timer);p.reject(new Error('IA local indisponível.'));}
      requests.clear();
    }
    worker.addEventListener('error',failed);
    worker.addEventListener('message',({data:d})=>{
      const rec=requests.get(d?.id);if(!rec)return;
      if(d.type==='progress'){rec.progress?.(d.progress);return;}
      clearTimeout(rec.timer);requests.delete(d.id);
      if(d.type==='error')rec.reject(new Error('IA local indisponível.'));
      else rec.resolve(d.text);
    });
    function request(type,payload,progress){
      const id=++next;
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{requests.delete(id);reject(new Error('Tempo da IA local excedido.'));},type==='load'?300000:90000);
        requests.set(id,{resolve,reject,timer,progress});
        try{worker.postMessage({id,type,payload});}
        catch(e){clearTimeout(timer);requests.delete(id);reject(e);}
      });
    }
    return {load:progress=>request('load',null,progress),answer:payload=>request('answer',payload),dispose(){worker.terminate();failed();}};
  }
  return {create,browserEngine};
});
