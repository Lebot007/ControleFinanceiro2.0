'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {create}=require('../finance-assistant-controller.js');
const {parse}=require('../finance-assistant-parser.js');
test('pergunta sobre configuração funciona sem BRL, não grava nada e invalida prévia antiga',()=>{
  let locked=false,currency='BRL',writes=0,parses=0,helps=0;
  const action={name:'criar_conta',args:{nome:'Conta teste',tipo:'corrente',saldo_inicial:10}};
  const app=create({parse:()=>{parses++;return {kind:'action',actions:[action]};},help:text=>{
    helps++;return text==='Como mudo o tema?'?{kind:'info',topic:'tema',text:'Troque o tema em Configurações.'}:null;
  },read:()=>({locked,currency,revision:'a',accounts:[],cards:[],categories:[],today:'2026-12-17'}),commit:()=>{writes++;return true;},token:()=>'teste'});
  const initial=app.send('Nova conta');assert.ok(initial.preview);
  currency='EUR';
  const explanation=app.send('Como mudo o tema?');
  assert.match(explanation.message,/tema em Configurações/);assert.equal(explanation.preview,undefined);assert.equal(parses,1);
  currency='BRL';app.confirm(initial.preview.token);assert.equal(writes,0);
  locked=true;const before=helps;
  assert.match(app.send('Como mudo o tema?').message,/Desbloqueie/);assert.equal(helps,before);
});
test('esclarecimentos do assistente não exibem notação de expressão regular',()=>{
  const ctx={accounts:[{name:'Nubank'}],cards:[],categories:[],today:'2026-12-17'};
  for(const query of ['cria uma conta verde com saldo', 'cria um cartão Neon', 'gastei no mercado']){
    const reply=parse(query,ctx);assert.equal(reply.kind,'ask',query);assert.match(reply.text,/reais\?/u,query);
    assert.doesNotMatch(reply.text,/\(\?:/u,query);
  }
});
