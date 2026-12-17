'use strict';
/* 1,000 distinct texts with regional openings, misspellings and exact cents.
   Each case uses the production parser + confirmation + ledger, no personal data. */
const assert=require('node:assert/strict');
const {parse}=require('../finance-assistant-parser');
const {create}=require('../finance-assistant-controller');
const {stage}=require('../finance-assistant-ledger');
const formats=[
 ['','contos'],['Oxe, ','reais'],['Bah, ','pilas'],['Uai, ','conto'],['Oxente, ','mangos'],
 ['Égua, ','reais'],['Visse, ','reais'],['Mano, ','contos'],['Bora ','contos'],['Cê consegue ','reais'],
];
const cases=new Set(), groups={conta:0,cartao:0,despesa:0,receita:0},diffs=[];
for(let i=0;i<25;i++)for(const [opening,unit] of formats){
 const cents=1050+i*479, amount=(cents/100).toFixed(2).replace('.',',')+' '+unit;
 const phrase=[
  ['conta',opening+'cadstra conta bancaria Inter '+String.fromCharCode(65+i)+', com saldo de '+amount],
  ['cartao',opening+'cadastra um crtão Neo '+String.fromCharCode(65+i)+' com limite '+amount+', feicha dia 21 e vense dia 7'],
  ['despesa',opening+'gstei '+amount+' no mercado onti na conta Aurora'],
  ['receita',opening+'recibi '+amount+' com freelance na conta Aurora'],
 ];
 for(const [group,message] of phrase){
  assert.ok(!cases.has(message));cases.add(message);
  try{
   const baseline={settings:{currency:'BRL'},accounts:[{id:'ac1',name:'Aurora',type:'corrente',initial:0}],cards:[],
     categories:[{id:'out1',name:'Outros',type:'despesa'},{id:'out2',name:'Outros',type:'receita'}],transactions:[]};
   let result;
   let serial=0;
   const c=create({parse,read:()=>({...baseline,locked:false,currency:'BRL',today:'2026-12-17',revision:0}),
     commit:items=>{result=stage(baseline,items,{today:'2026-12-17',id:()=>String(++serial)});return true;},token:()=>'aprovar'});
   const p=c.send(message);
   assert.ok(p.preview,p.message);
   assert.equal(result,undefined);
   c.confirm(p.preview.token);
   assert.ok(result,'confirmação não registrou');
   if(group==='conta'){assert.equal(result.accounts.at(-1).initial,cents);assert.match(result.accounts.at(-1).name,/^Inter [A-Z]$/);}
   if(group==='cartao'){assert.equal(result.cards.at(-1).limit,cents);assert.equal(result.cards.at(-1).closeDay,21);assert.equal(result.cards.at(-1).dueDay,7);}
   if(group==='despesa'||group==='receita'){const tx=result.transactions[0];assert.equal(tx.value,cents);assert.equal(tx.accountId,'ac1');assert.equal(tx.type,group);if(group==='despesa')assert.equal(tx.date,'2026-12-16');}
   groups[group]++;
  }catch(e){diffs.push({group,message,why:e.message});}
 }
}
assert.equal(cases.size,1000);
console.log(JSON.stringify({total:cases.size,aprovados:cases.size-diffs.length,groups,errors:diffs.slice(0,14)},null,2));
if(diffs.length)process.exitCode=1;
