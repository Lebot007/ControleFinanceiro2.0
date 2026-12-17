'use strict';
/* Verifica as rotinas reais da página, com dados fictícios e sem rede. */
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = readFileSync(process.argv[2] || 'index.html', 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a) + a.length));
const core = cut('const pad =', 'const monthKey =') +
  cut('function recurrencePlan(', 'const groupMates =') +
  cut('function openRecurrenceModal(', 'function openCategoryModal(');
class Calendar extends Date {
  constructor(...args) { super(...(args.length ? args : [2026,11,17,12])); }
}
function app() {
  const fields = Object.fromEntries(Object.entries({
    '#r-desc':'Mensalidade', '#r-value':2000, '#r-start':'2030-01-31', '#r-cat':'ct1',
    '#r-method':'Pix', '#r-type':'despesa', '#r-acc':'ac1', '#r-freq':'mensal',
    '#r-end':'count', '#r-count':3, '#r-note':'', '#r-date':'', '#r-every':1
  }).map(([k,value])=>[k,{value,style:{}}]));
  const context = vm.createContext({
    Date: Calendar, currencySymbol: () => "R$",
    state: {transactions:[]}, fields, FREQ_LABEL:{mensal:'Mensal'},
    icon: () => '', opt: () => '', methodOptions: () => '', accOptions: () => '', cardOptions: () => '',
    catOptions: () => '', initMoney: () => {}, setMoney: () => {}, getMoney: x => x.value,
    openModal: () => ({_close() {}, querySelector(k) { return fields[k] ||= {style:{}}; }}),
    save: () => {}, render: () => {}, toast: () => {}, uid: (() => {let i=0;return ()=>`t${++i}`;})()
  });
  const run = x => vm.runInContext(x, context);
  run(core);
  return run;
}
test('datas inválidas não rolam para outro mês; bissexto válido funciona', () => {
  const run = app();
  for (const [date,expect] of [['2026-02-29',false],['2028-02-29',true],['2026-04-31',false],['2026-03-00',false],['2026-12-17',true],['2026-12-17\n',false],['0001-01-01',true],['0000-01-01',false]]) {
    assert.equal(run(`validDate(${JSON.stringify(date)})`), expect, date);
  }
});
test('recorrência mensal volta ao dia 31 depois de fevereiro', () => {
  const run = app();
  const dates = run(`materializeRecurrence({id:'rec',active:true,start:'2027-01-31',nextDate:'2027-01-31',freq:'mensal',every:1,endMode:'count',count:4,generated:0}); JSON.stringify(state.transactions.map(t=>t.date))`);
  assert.deepEqual(JSON.parse(dates), ['2027-01-31','2027-02-28','2027-03-31','2027-04-30']);
});
test('recorrência anual mantém âncora bissexta', () => {
  const run = app();
  const dates = run(`materializeRecurrence({id:'rec',active:true,start:'2028-02-29',nextDate:'2028-02-29',freq:'anual',every:1,endMode:'count',count:5,generated:0}); JSON.stringify(state.transactions.map(t=>t.date))`);
  assert.deepEqual(JSON.parse(dates), ['2028-02-29','2029-02-28','2030-02-28','2031-02-28','2032-02-29']);
});
test('editar início grava a nova data e preserva lançamentos já pagos', () => {
  const run = app();
  const result = JSON.parse(run(`
    let rec = {id:'rec',type:'despesa',desc:'Mensalidade',value:2000,start:'2030-01-10',nextDate:'2030-04-10',active:true,freq:'mensal',every:1,generated:2,categoryId:'ct1',accountId:'ac1',endMode:'count',count:3};
    state.transactions = [{id:'ja-pago',recurrenceId:'rec',date:'2030-01-10',status:'pago'},{id:'antigo',recurrenceId:'rec',date:'2030-02-10',status:'pendente'}];
    openRecurrenceModal(rec); fields['[data-save]'].onclick();
    JSON.stringify({start:rec.start,tx:state.transactions.map(t=>[t.id,t.date,t.status])});
  `));
  assert.equal(result.start,'2030-01-31');
  assert.equal(result.tx.filter(t=>t[0]==='ja-pago').length,1);
  assert.equal(result.tx.filter(t=>t[0]==='antigo').length,0);
  assert.deepEqual(result.tx.filter(t=>t[0]!=='ja-pago').map(t=>t[1]),['2030-01-31','2030-02-28','2030-03-31']);
});
test('parcelamento não cria valores zerados', () => {
  const run = app();
  assert.throws(() => run(`createInstallments({value:1,firstDate:'2027-01-31',n:2})`), /parcela/i);
  assert.equal(run('state.transactions.length'), 0);
});
test('parcelamento válido conserva o total, o início e todas as parcelas', () => {
  const run = app();
  const rows = JSON.parse(run(`createInstallments({value:1000,firstDate:'2027-01-31',n:3}); JSON.stringify(state.transactions.map(t=>[t.value,t.date,t.installment]))`));
  assert.deepEqual(rows,[[334,'2027-01-31',1],[333,'2027-02-28',2],[333,'2027-03-31',3]]);
});

test('reiniciar regra concluída não duplica um dia já pago', () => {
  const run = app();
  const result = JSON.parse(run(`
    let rec = {id:'rec',type:'despesa',desc:'Mensalidade',value:2000,start:'2029-12-31',nextDate:'2030-02-28',active:false,freq:'mensal',every:1,generated:2,categoryId:'ct1',accountId:'ac1',endMode:'count',count:2};
    state.transactions = [{id:'ja-pago',recurrenceId:'rec',date:'2030-01-31',status:'pago'}];
    openRecurrenceModal(rec); fields['[data-save]'].onclick();
    JSON.stringify({start:rec.start,tx:state.transactions.map(t=>[t.date,t.status])});
  `));
  assert.equal(result.start,'2030-01-31');
  assert.deepEqual(result.tx,[['2030-01-31','pago'],['2030-02-28','pendente'],['2030-03-31','pendente']]);
});

test('mudar frequência e número de ocorrências refaz apenas pendentes futuros',()=>{
 const run=app();
 const result=JSON.parse(run(`
 let r={id:'rec',type:'despesa',desc:'Mensalidade',value:2000,start:'2030-01-31',nextDate:'2030-01-31',active:true,freq:'mensal',every:1,generated:0,categoryId:'ct1',accountId:'ac1',endMode:'count',count:3};
 materializeRecurrence(r);
 state.transactions[0].status='pago';
 fields['#r-freq'].value='semanal';fields['#r-count'].value=2;
 openRecurrenceModal(r);fields['[data-save]'].onclick();
 JSON.stringify(state.transactions.map(({date,status})=>[date,status]));
 `));
 assert.deepEqual(result,[['2030-01-31','pago'],['2030-02-07','pendente']]);
});
test('não aceita fração nas ocorrências nem término anterior ao início',()=>{
 for(const props of [{f:'dias',e:'count',n:3.5,i:1.5,d:''},{f:'mensal',e:'date',n:3,i:1,d:'2030-01-30'}]){
 const run=app();const result=run(`
 const p=${JSON.stringify(props)};
 state.recurrences=[];
 fields['#r-freq'].value=p.f;fields['#r-end'].value=p.e;fields['#r-count'].value=p.n;fields['#r-every'].value=p.i;fields['#r-date'].value=p.d;
 openRecurrenceModal({type:'despesa'});fields['[data-save]'].onclick(); state.recurrences.length;
 `);assert.equal(result,0);
 }
});
test('campos monetários preservam centavos na colagem e no input móvel',()=>{
 const sandbox=vm.createContext({});
 const inspect=vm.runInContext(cut('function moneyMask(', 'const initMoney')+`
 (function(){
 const events={};const node={dataset:{},setAttribute(){},value:'',addEventListener(k,fn){events[k]=fn;}};
 moneyMask(node);
 const values=['R$ 150','R$ 150,9','R$ 1.234,56'].map(v=>{events.paste({preventDefault(){},clipboardData:{getData(){return v;}}});return getMoney(node);});
 node.value='50,00';events.input?.();values.push(getMoney(node));
 node.value='sem valor';events.input?.();values.push(getMoney(node),node.value);
 return JSON.stringify(values);
 })()
 `,sandbox);
 assert.deepEqual(JSON.parse(inspect),[15000,15090,123456,5000,5000,'50,00']);
});
