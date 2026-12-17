const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

let guard;
try {
  const scope = {};
  vm.runInNewContext(fs.readFileSync(__dirname + '/../finance-data-guard.js', 'utf8'), scope);
  guard = scope.FinanceDataGuard;
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}

const fixture = () => ({
  settings: {currency:'BRL',dateFormat:'dd/mm/aaaa',theme:'dark',monthStart:25},
  categories:[{id:'cat_01',name:'Compras & lazer',type:'despesa',icon:'bag',color:'#123ABC'}],
  accounts:[{id:'acc_01',name:'Conta',type:'corrente',institution:'Banco',initial:-1250,note:'Observação'}],
  cards:[{id:'card_01',name:'Cartão',bank:'Banco',limit:300000,closeDay:27,dueDay:8,color:'#2040a0',active:true}],
  transactions:[{id:'tx_01',type:'despesa',desc:'Compra',value:0,date:'2024-02-29',categoryId:'cat_01',accountId:null,cardId:'card_01',payMethod:'Cartão de crédito',status:'pendente',note:'Com aspas "retas"',groupId:'p_01',installment:2,installments:3}],
  recurrences:[{id:'rec_01',type:'despesa',desc:'Café',value:450,categoryId:'cat_01',accountId:'old_account',cardId:null,payMethod:'Pix',freq:'dias',every:7,start:'2025-12-01',nextDate:'2025-12-08',endMode:'count',endDate:null,count:12,note:'',active:true,generated:1}],
  transfers:[{from:'acc_01',to:'old_account',value:1000,date:'2025-12-01',desc:'Transf',payMethod:'Pix',note:''}],
  budgets:{monthly:45000,categories:{cat_01:30000}},
  goals:{saveMonthly:25000,netWorth:100000},demo:false,initialized:true
});
const normalize = (...args) => {
  assert.equal(typeof guard?.normalize, 'function', 'the finance guard must be available');
  return guard.normalize(...args);
};
const backup = (...args) => {
  assert.equal(typeof guard?.backup, 'function', 'the backup guard must be available');
  return guard.backup(...args);
};
test('reads the existing backup shape without changing financial records or legacy optional fields', () => {
  const source = fixture();
  const n = backup({meta:{app:'fluxo',version:1,exportedAt:'2026-12-17T10:00:00.000Z'},data:source});
  assert.deepEqual(JSON.parse(JSON.stringify(n.data)), source);
  assert.notEqual(n.data, source);
  assert.notEqual(n.data.transactions, source.transactions);
});
test('does not let nested metadata replace the envelope or leak unknown fields into app state', () => {
  const data = fixture();
  data.meta = {app:'other'};
  data.unknown = 5;
  data.accounts[0].unknown = 8;
  const n = backup({meta:{app:'fluxo',version:1},data});
  assert.equal(n.meta.app,'fluxo');
  assert.equal(n.data.meta,undefined);
  assert.equal(n.data.unknown,undefined);
  assert.equal(n.data.accounts[0].unknown,undefined);
});
test('rejects malformed data without rewriting it', () => {
  for (const patch of [
    n=>{n.accounts=[null];}, n=>{n.transactions[0].date='2025-02-29';},
    n=>{n.transactions[0].value=12.34;}, n=>{n.transactions[0].id='id with space';},
    n=>{n.cards[0].dueDay=0;}, n=>{n.recurrences[0].every=0;},
    n=>{n.transactions.push({...n.transactions[0]});}
  ]) {
    const data = fixture(); patch(data);
    assert.throws(()=>normalize(data), /inválido|duplicado/);
  }
  assert.throws(()=>backup({meta:{app:'other'},data:fixture()}), /compatível/);
  assert.throws(()=>backup({meta:{app:'fluxo',version:2},data:fixture()}), /compatível/);
  assert.throws(()=>backup({meta:{app:'fluxo',version:1},data:{}}), /compatível/);
});
test('normalizes cosmetic fields and tolerates missing optional legacy arrays', () => {
  const data = fixture();
  data.categories[0].color = 'not a color';
  data.categories[0].icon = 'not an icon name';
  data.cards[0].color = '#abc';
  delete data.recurrences;
  const n = normalize(data);
  assert.equal(n.categories[0].color, '#8d99ae');
  assert.equal(n.categories[0].icon, 'dots');
  assert.equal(n.cards[0].color, '#aabbcc');
  assert.equal(n.recurrences,undefined);
});
test('CSV distinguishes spreadsheet-sensitive free text from amount fields', () => {
  assert.equal(typeof guard?.csvText, 'function', 'the spreadsheet guard must be available');
  assert.equal(guard.csvText('Compras; "mercado"'), '"Compras; ""mercado"""');
  assert.equal(guard.csvText('  -desconto'), "\"'  -desconto\"");
  assert.equal(guard.csvField('-25,50'), '"-25,50"');
});

test('preserves an icon offered by the original category picker', () => {
  const data = fixture();
  data.categories[0].icon = 'inbox';
  assert.equal(normalize(data).categories[0].icon, 'inbox');
});

test('recorrências fracionárias legadas conservam o intervalo e teto que o agendador usava',()=>{
  const raw=fixture();
  raw.recurrences[0].every=1.5;
  raw.recurrences[0].count=3.5;
  raw.recurrences[0].endMode='count';
  const result=guard.normalize(raw);
  assert.equal(result.recurrences[0].every,1);
  assert.equal(result.recurrences[0].count,4);
});
