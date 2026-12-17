/* Small allowlist shared by the local assistant and its tests. */
(function (root, factory) {
  const api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.FluxoAssistantLedger=api;
})(globalThis,function(){
  'use strict';
  const norm=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/\s+/gu,' ');
  const types=new Set(['corrente','poupanca','dinheiro','digital','investimento','outra']);
  const methods=['Pix','Dinheiro','Cartão de débito','Cartão de crédito','Boleto','Transferência','Débito automático','Outro'];
  function cents(v,min) {
    if(typeof v!=='number'||!Number.isFinite(v)||v<min||Math.abs(v)>100000000||Math.abs(v*100-Math.round(v*100))>.00001)
      throw Error('Valor inválido.');
    return Math.round(v*100);
  }
  function text(v,size,label,optional=false) {
    if(optional&&(v==null||v===''))return '';
    if(typeof v!=='string'||!v.trim()||v.trim().length>size||/[\u0000-\u001f\u007f]/u.test(v))
      throw Error(label+' inválido.');
    return v.trim();
  }
  const day=(v,d)=>{
    if(v==null)return d;
    if(!Number.isInteger(v)||v<1||v>28)throw Error('Use um dia de cartão entre 1 e 28.');
    return v;
  };
  function dateOf(s) {
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||s>'2200-12-31') throw Error('Data inválida.');
    const date=new Date(s+'T00:00:00.000Z');
    if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==s) throw Error('Data inválida.');
    return s;
  }
  function resolve(list,name,label) {
    if(!name) throw Error(label+': escolha um registro já cadastrado.');
    const hits=list.filter(x=>norm(x.name)===norm(name));
    if(hits.length!==1) throw Error(label+(hits.length?': há mais de um registro com esse nome.':': o nome não foi encontrado.'));
    return hits[0];
  }
  function stage(source,actions,{today,id}) {
    if(!Array.isArray(actions)||!actions.length||actions.length>8)throw Error('Quantidade de cadastros inválida.');
    const newState={...source,accounts:[...source.accounts],cards:[...source.cards],transactions:[...source.transactions]};
    for(const {name,args:a} of actions) {
      if(name==='criar_conta') {
        const label=text(a.nome,40,'Nome da conta'), type=a.tipo||'corrente';
        if(!types.has(type)) throw Error('Tipo de conta inválido.');
        if(newState.accounts.some(x=>norm(x.name)===norm(label))) throw Error('Já existe uma conta com esse nome.');
        newState.accounts.push({id:id(),createdAt:dateOf(today),name:label,type,institution:text(a.instituicao||a.banco,40,'Instituição',true),initial:cents(a.saldo_inicial??0,-100000000),note:''});
      } else if(name==='criar_cartao') {
        const label=text(a.nome,30,'Nome do cartão');
        if(newState.cards.some(x=>norm(x.name)===norm(label))) throw Error('Já existe um cartão com esse nome.');
        newState.cards.push({id:id(),name:label,bank:text(a.banco,30,'Banco',true),limit:cents(a.limite??0,0),closeDay:day(a.dia_fechamento,27),dueDay:day(a.dia_vencimento,6),color:'#0e6b4f',active:true});
      } else if(name==='lancar_transacao') {
        if(a.tipo!=='despesa'&&a.tipo!=='receita') throw Error('Tipo de lançamento inválido.');
        const date=dateOf(a.data||today), status=a.status||'pendente';
        if(status!=='pendente'&&status!=='pago') throw Error('Status inválido.');
        if(status==='pago'&&date>today)throw Error('Não marque um lançamento futuro como pago.');
        const allowedCategories=source.categories.filter(c=>c.type===a.tipo);
        const category=resolve(allowedCategories,a.categoria||'Outros','Categoria');
        const card=a.cartao?resolve(newState.cards.filter(c=>c.active!==false),a.cartao,'Cartão'):null;
        if(card&&a.tipo!=='despesa') throw Error('Use uma conta para registrar receitas.');
        const account=(!card||a.conta||status==='pago')?resolve(newState.accounts,a.conta,'Conta'):null;
        const pay=card?'Cartão de crédito':a.forma_pagamento?methods.find(x=>norm(x)===norm(a.forma_pagamento)):'Outro';
        if(!pay||(!card&&pay==='Cartão de crédito')) throw Error('Forma de pagamento inválida sem cartão.');
        newState.transactions.push({id:id(),type:a.tipo,desc:text(a.descricao,90,'Descrição'),value:cents(a.valor,.01),date,
          categoryId:category.id,accountId:account?.id??null,cardId:card?.id??null,payMethod:pay,status,note:'',...(status==='pago'?{paidDate:date}:{})});
      } else throw Error('Operação não permitida.');
    }
    return newState;
  }
  return {stage};
});
