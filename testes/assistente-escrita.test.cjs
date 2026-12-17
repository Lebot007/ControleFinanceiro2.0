'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {parse,parseMoney}=require('../finance-assistant-parser.js');
const {stage}=require('../finance-assistant-ledger.js');
const fixture=()=>({
  today:'2026-12-17',
  accounts:[{id:'ac-1',name:'Nubank',type:'corrente'}],
  cards:[],
  categories:[
    {id:'cat-1',name:'Alimentação',type:'despesa'},
    {id:'cat-2',name:'Outros',type:'despesa'},
    {id:'cat-3',name:'Salário',type:'receita'},
    {id:'cat-4',name:'Outros',type:'receita'}
  ],
  transactions:[]
});
const proposal=(query,ctx)=>{
  const result=parse(query,ctx);
  assert.equal(result.kind,'action',query+': '+(result.text||'sem prévia'));
  assert.equal(result.actions.length,1,query);
  return result.actions;
};
const entry=(query,ctx=fixture())=>{
  const actions=proposal(query,ctx);
  assert.equal(actions[0].name,'lancar_transacao',query);
  return stage(ctx,actions,{today:ctx.today,id:()=> 'tx-1'}).transactions[0];
};
test('cadastra conta bancária Inter com saldo explícito e evita nome duplicado',()=>{
  const ctx=fixture(), q='cadastre conta bancaria Inter, com saldo de 1700 reais';
  const actions=proposal(q,ctx);
  assert.deepEqual(actions,[{name:'criar_conta',args:{nome:'Inter',saldo_inicial:1700,tipo:'corrente'}}]);
  const saved=stage(ctx,actions,{today:ctx.today,id:()=> 'ac-2'});
  assert.equal(saved.accounts.at(-1).initial,170000);
  assert.equal(parse(q,saved).kind,'blocked');
});
test('preserva centavos em valores por extenso, mistos e isolados',()=>{
  const cases=[
    ['gastei vinte e cinco reais e cinquenta centavos na padaria pela conta Nubank',2550,'padaria'],
    ['gastei 25 e cinquenta centavos na padaria pela conta Nubank',2550,'padaria'],
    ['gastei 13 reais e cinco centavos com café na conta Nubank',1305,'café'],
    ['recebi cento e dez reais e doze centavos do salário na conta Nubank',11012,'salário'],
    ['recebi cinquenta centavos do salário pela conta Nubank',50,'salário'],
    ['recebi vinte e cinco centavos do salário pela conta Nubank',25,'salário'],
    ['recebi 28 centavos do salário pela conta Nubank',28,'salário']
  ];
  for(const [query,value,desc] of cases){
    const saved=entry(query);
    assert.equal(saved.value,value,query);
    assert.equal(saved.desc,desc,query);
  }
  assert.equal(parseMoney('mil e duzentos e três reais e setenta e quatro centavos'),1203.74);
});
test('lança conta a pagar/receber como pendente, sem criar conta bancária',()=>{
  assert.equal(entry('cria uma conta a pagar aluguel de 100 reais na conta Nubank').status,'pendente');
  assert.equal(entry('cadastra uma conta a receber salário de 100 reais na conta Nubank').status,'pendente');
});
test('reconhece feicha/vense no mesmo cartão e pede correção de data inválida ou nome longo',()=>{
  const ctx=fixture();
  const a=proposal('cadastra um cartão Ouro com limite de 1000 reais, feicha dia 12 e vense dia 20',ctx);
  assert.equal(a[0].args.dia_fechamento,12);
  assert.equal(a[0].args.dia_vencimento,20);
  assert.equal(parse('cadastra um cartão Ouro com limite 1000 e fecha dia 31',ctx).pending.slot,'dia_fechamento');
  const x=parse('cadastra cartão Premium Personalizado Titular Ouro com limite 1000',ctx);
  assert.equal(x.pending?.slot,'nome');
});
test('sugere uma categoria disponível em vez de preview inviável',()=>{
  const ctx=fixture();
  ctx.categories=ctx.categories.filter(c=>c.name!=='Outros');
  const q='gastei R$ 15 com embalagem na conta Nubank';
  const first=parse(q,ctx);
  assert.equal(first.kind,'ask');
  assert.equal(first.pending.slot,'categoria');
  assert.deepEqual(first.choices,['Alimentação']);
  const a=proposal('Alimentação',{...ctx,pending:first.pending});
  assert.equal(stage(ctx,a,{today:ctx.today,id:()=> 'tx-1'}).transactions[0].categoryId,'cat-1');
  const missing=parse(q,{...ctx,categories:[]});
  assert.equal(missing.kind,'blocked');
  assert.match(missing.text,/Configurações/);
});
test('não propõe marcar lançamento futuro como pago',()=>{
  const r=parse('gastei 15 no mercado amanhã já pago na conta Nubank',fixture());
  assert.equal(r.kind,'blocked');
  assert.match(r.text,/futuro/);
});

test('preserva tipo bancário escrito sem preposição e respeita nomes explícitos',()=>{
  const ctx=fixture();
  assert.deepEqual(proposal('cadastre uma conta poupança Inter com saldo inicial de mil reais',ctx)[0].args,
    {nome:'Inter',saldo_inicial:1000,tipo:'poupanca'});
  assert.deepEqual(proposal('cadastre uma conta chamada Digital Principal com saldo de 1 real',ctx)[0].args,
    {nome:'Digital Principal',saldo_inicial:1,tipo:'corrente'});
});
test('não confunde plural de contas a pagar com contas bancárias',()=>{
  const r=parse('cria contas a pagar aluguel de 100 reais',fixture());
  assert.equal(r.kind,'blocked');
  assert.match(r.text,/por mensagem/);
});
test('mantém compra a prazo pendente e não adivinha forma de pagamento em conflito',()=>{
  const ctx=fixture();
  assert.equal(entry('gastei 50 no mercado a prazo na conta Nubank',ctx).status,'pendente');
  ctx.cards=[{name:'Ouro',id:'card-1'}];
  const r=parse('gastei 12 no mercado no cartão Ouro no débito automático',ctx);
  assert.equal(r.kind,'blocked');
  assert.match(r.text,/outra forma de pagamento/);
});
