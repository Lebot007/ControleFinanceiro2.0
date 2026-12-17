/* Conversation state and explicit approval; no storage, network, or DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FluxoAssistantController = api;
})(globalThis, function () {
  'use strict';
  const fields = {
    criar_conta: { nome:'Nome', tipo:'Tipo', saldo_inicial:'Saldo inicial', banco:'Banco', instituicao:'Instituição' },
    criar_cartao: { nome:'Nome', banco:'Banco', limite:'Limite', dia_fechamento:'Fechamento', dia_vencimento:'Vencimento' },
    lancar_transacao: { descricao:'Descrição', tipo:'Tipo', valor:'Valor', conta:'Conta', cartao:'Cartão', categoria:'Categoria', data:'Data', status:'Status', forma_pagamento:'Pagamento' },
  };
  const titles = { criar_conta:'Nova conta', criar_cartao:'Novo cartão', lancar_transacao:'Novo lançamento' };
  const cash = new Intl.NumberFormat('pt-BR',{ style:'currency',currency:'BRL' });
  const money = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 100000000 &&
    Math.abs(v * 100 - Math.round(v * 100)) < .00001;
  function sanitized(action) {
    if (!action || !Object.hasOwn(fields,action.name) || !action.args || Object.getPrototypeOf(action.args) !== Object.prototype) return null;
    const {name,args}=action;
    const keys=Object.keys(args);
    if(keys.some(k=>!Object.hasOwn(fields[name],k))) return null;
    const clean={};
    for(const k of keys) {
      const v=args[k];
      if(v==null || v==='') continue;
      if(['valor','limite','saldo_inicial'].includes(k)) {
        if(!money(v) || (k==='valor' && v<=0) || (k==='limite' && v<0)) return null;
      } else if(k.startsWith('dia_')) {
        if(!Number.isInteger(v) || v<1 || v>28) return null;
      } else if(typeof v!=='string' || v.length> (k==='descricao'?90:k==='nome'&&name==='criar_cartao'?30:100) || /[\u0000-\u001f\u007f]/.test(v)) return null;
      clean[k]=typeof v==='string'?v.trim():v;
    }
    if(name==='lancar_transacao') {
      if(!clean.descricao || !clean.valor || !['despesa','receita'].includes(clean.tipo)) return null;
    } else if(!clean.nome || clean.nome.length>(name==='criar_cartao'?30:40)) return null;
    return {name,args:clean};
  }
  function create({parse,help,read,commit,now=Date.now,token=()=>globalThis.crypto.randomUUID()}) {
    let pending=null, preview=null;
    function reset() { pending=null;preview=null; }
    function cancel() { reset(); return {message:'Cancelado. Nada foi salvo.'}; }
    function send(text) {
      preview=null;
      const ctx=read();
      if(ctx.locked) {reset();return {message:'Desbloqueie o Fluxo para usar o assistente.'};}
      if(typeof help==='function') {
        let guidance;
        try {guidance=help(text);} catch (_) {return {message:'Não consegui consultar a ajuda do Fluxo agora. Nada foi salvo.'};}
        if(guidance?.kind==='info' && typeof guidance.text==='string')
          return {kind:"info",message:guidance.text};
      }
      if(ctx.currency && ctx.currency!=='BRL') {reset();return {message:'Por enquanto o assistente cadastra valores em reais. Use o formulário para outras moedas.'};}
      const {accounts,cards,categories,today}=ctx;
      let result;
      try {result=parse(text,{accounts,cards,categories,today,pending});} catch (_) {reset();return {message:'Não consegui interpretar isso com segurança. Tente um cadastro por vez.'};}
      if(result?.kind==='cancel') return cancel();
      if(result?.kind==='ask') {
        pending=result.pending??null;
        const choices=(result.choices||[]).slice(0,8).map(x=>typeof x==='string'?{label:x,value:x}:x)
          .filter(x=>typeof x?.label==='string'&&typeof x?.value==='string');
        return {message:result.text||'Qual informação falta?',choices};
      }
      pending=null;
      if(result?.kind!=='action') return {kind:result?.kind||'unknown',message:result?.text||'Posso cadastrar conta, cartão, despesa ou receita. Para tirar dúvidas, pergunte como usar o Fluxo. Nenhum dado foi alterado.'};
      if(!Array.isArray(result.actions) || result.actions.length<1 || result.actions.length>8) return {message:'Peça até oito registros por vez. Nada foi salvo.'};
      const actions=result.actions.map(sanitized);
      if(actions.some(x=>!x)) return {message:'Há informação inválida ou uma operação que não posso fazer. Nada foi salvo.'};
      const id=token(), expires=now()+180000;
      const summary=actions.flatMap(({name,args},i)=>Object.entries(args).map(([key,val])=>({
        label:(actions.length>1?`${i+1}. `:'')+fields[name][key],
        value: typeof val==='number'&&!key.startsWith('dia_')?cash.format(val):String(val)
      })));
      preview={token:id,expires,revision:ctx.revision,actions};
      return {message:'Confira os dados. Só salvo quando você confirmar.',preview:{token:id,title:actions.length===1?titles[actions[0].name]:`${actions.length} cadastros`,fields:summary}};
    }
    function confirm(id) {
      if(!preview || typeof id!=='string' || id!==preview.token) return {message:'Não há confirmação válida. Nada foi salvo.'};
      const p=preview;reset();
      const ctx=read();
      if(ctx.locked || now()>=p.expires || ctx.revision!==p.revision || (ctx.currency&&ctx.currency!=='BRL'))
        return {message:'A confirmação venceu ou os dados mudaram. Revise o pedido antes de tentar novamente.'};
      try {
        const outcome=commit(p.actions,p.revision);
        const ok=outcome===true || outcome?.ok===true;
        return {message:outcome?.message || (ok?'Salvo neste navegador.':'Não foi possível salvar. Nenhuma alteração foi aplicada.')};
      } catch (_) {return {message:'Não foi possível salvar. Confira o armazenamento do navegador.'};}
    }
    return {send,confirm,cancel,reset};
  }
  return {create};
});
