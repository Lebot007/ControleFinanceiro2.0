'use strict';
/* Datas de fatura e edição: trechos reais do site, dados fictícios, sem rede. */
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const html=readFileSync(process.argv[2]||'index.html','utf8');
const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)+a.length));
const code=cut('const pad =','const monthKey =') + cut('const monthKey =','const daysBetween =') +
  cut('const catById ','function accountBalance(') + cut('function invoiceMonthKey(', '/* Seleção em lote */') +
  cut('function openTxModal(','function openRecurrenceModal(');
function app(date=[2026,11,17,12]) {
  class Calendar extends Date {
    constructor(...args) { super(...(args.length ? args : date)); }
  }
  const fields=Object.fromEntries(Object.entries({
    '#f-desc':'Mercado','#f-value':3000,'#f-date':'2026-12-16','#f-cat':'cat1',
    '#f-method':'Pix','#f-acc':'acc1','#f-note':''
  }).map(([key,value])=>[key,{value,style:{}}]));
  const fakeContext=vm.createContext({
    Date:Calendar,currencySymbol:()=>"R$", state:{accounts:[{id:'acc1'}], categories:[{id:'cat1'}], transactions:[], cards:[]}, fields,
    opt:()=>'', icon:()=>'', catOptions:()=>'', accOptions:()=>'', cardOptions:()=>'', methodOptions:()=>'',
    initMoney:()=>{}, setMoney:(field,value)=>{field.value=value;},getMoney:field=>field.value,setTimeout:()=>{},
    openModal:()=>({_close(){},querySelector(key){
      if(key==='#tg-inst'||key==='#tg-rec')return null;
      return fields[key]||=( {style:{},querySelectorAll:()=>[]} );
    }}),
    save:()=>true, render:()=>{}, toast:()=>{}
  });
  const run=source=>vm.runInContext(source,fakeContext);
  run(code);
  return run;
}
test('compra feita ontem não vence antes da fatura; compra depois do fechamento passa ao próximo mês',()=>{
  const run=app();
  const row=JSON.parse(run(`
    const card={id:'card',closeDay:10,dueDay:15,limit:99999}; state.cards=[card];
    const row=(date,value)=>({cardId:'card',type:'despesa',date,value,status:'pendente'});
    state.transactions=[row('2026-12-16',100),row('2026-12-10',200),row('2026-11-30',300)];
    JSON.stringify({status:state.transactions.map(txStatus),overdue:cardStats(card).overdue});
  `));
  assert.deepEqual(row,{status:['pendente','vencido','vencido'],overdue:500});
});
test('vencimento antes do dia de fechamento passa ao próximo mês; no próprio dia ainda não está atrasada',()=>{
  const run=app([2027,0,6,12]);
  assert.deepEqual(JSON.parse(run(`
    state.cards=[{id:'card',closeDay:27,dueDay:6}];
    const row=(date,status='pendente')=>({cardId:'card',type:'despesa',date,status});
    const samples=[row('2026-12-27'),row('2026-12-28'),row('2026-11-27'),row('2026-11-27','pago'),{type:'despesa',date:'2027-01-05'}];
    JSON.stringify(samples.map(txStatus));
  `)), ['pendente','pendente','vencido','pago','vencido']);
});
test('editar status grava a data real do pagamento, conserva se já pago e limpa ao reabrir',()=>{
  const run=app();
  assert.deepEqual(JSON.parse(run(`
    const t={id:'t1',type:'despesa',desc:'Mercado',value:3000,date:'2026-12-16',status:'pendente',accountId:'acc1'};
    const setStatus=(value)=>{ openTxModal({tx:t}); fields['#f-status'].onclick({target:{closest:()=>({dataset:{s:value}})}}); fields['[data-save]'].onclick(); };
    setStatus('pago'); const paid=t.paidDate;
    t.paidDate='2026-12-14'; setStatus('pago'); const preserve=t.paidDate;
    setStatus('pendente'); JSON.stringify([paid,preserve,Object.hasOwn(t,'paidDate'),t.status]);
  `)), ['2026-12-17','2026-12-14',false,'pendente']);
});
