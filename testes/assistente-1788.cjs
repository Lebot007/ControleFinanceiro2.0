#!/usr/bin/env node
"use strict";

/*
 * Bateria complementar do Fluxo: 1.788 cenários distintos em cinco grupos.
 * Roda o carregamento e a inicialização do assistente do index.html com um
 * ledger sintético; a camada DOM da conversa e o disco do navegador não são usados.
 * Uso: node testes/assistente-1788.cjs [diretorio-do-app]
 * FLUXO_GROUP pode selecionar um grupo para diagnóstico, nunca para a contagem final.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const root = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const html = fs.readFileSync(path.join(root, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
const inline = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].find(m => /function\s+mountAssistant\b/.test(m[1]))?.[1];
assert.ok(inline, "Ponto de montagem real do assistente não encontrado no index.html");
const boot = new vm.Script(inline, { filename:"index.html:mountAssistant" });
const sourceHash = src => crypto.createHash("sha256").update(src).digest("hex");
const mod = ["finance-data-guard.js", "finance-assistant-parser.js", "finance-assistant-help.js",
  "finance-assistant-controller.js", "finance-assistant-ledger.js"];
const loaded = new Map();
const sandbox = vm.createContext({Date, Intl, structuredClone, isFinite, console,
  fetch(){throw Error("Não deve acessar a rede");},
  XMLHttpRequest(){throw Error("Não deve acessar a rede");}
});
sandbox.window = sandbox;
sandbox.self = sandbox;
for (const match of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
  const file = match[1].split("?")[0].replace(/^\.\//, "");
  if (!mod.includes(file)) continue;
  const source = fs.readFileSync(path.join(root, file), "utf8");
  vm.runInContext(source, sandbox, {filename:file});
  loaded.set(file, sourceHash(source));
}
const guard = sandbox.FinanceDataGuard;
assert.equal(typeof guard?.backup, "function", "O index.html deve carregar a validação de backups");
assert.equal(typeof sandbox.FluxoAssistantController?.create, "function", "O index.html deve carregar o controlador");
assert.equal(typeof sandbox.FluxoAssistantLedger?.stage, "function", "O index.html deve carregar o ledger");
const json = v => JSON.parse(JSON.stringify(v));
const plain = v => String(v ?? "").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim().replace(/\s+/g," ");
const day = "2026-03-01";
const amount = n => new Intl.NumberFormat("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2}).format(n / 100);
const isoBR = iso => iso.slice(8) + "/" + iso.slice(5,7) + "/" + iso.slice(0,4);
const idOf = i => String(i).padStart(3,"0");
const oneOf = (items, i) => items[i % items.length];
const fresh = () => ({
  settings:{currency:"BRL",dateFormat:"dd/mm/aaaa",theme:"light",monthStart:1},
  accounts:[
    {id:"aurora", name:"Conta Aurora", type:"corrente", institution:"Aurora", initial:1250031, note:""},
    {id:"cedro", name:"Banco Cedro", type:"corrente", institution:"Cedro", initial:915625, note:""},
  ],
  cards:[{id:"brisa",name:"Brisa",bank:"Cedro",limit:800000,closeDay:24,dueDay:8,color:"#0e6b4f",active:true}],
  categories:[
    {id:"salary",name:"Salário",type:"receita",color:"#253047",icon:"briefcase"},
    {id:"services",name:"Serviços",type:"receita",color:"#204050",icon:"target"},
    {id:"otherIn",name:"Outros",type:"receita",color:"#204043",icon:"dots"},
    {id:"otherOut",name:"Outros",type:"despesa",color:"#112233",icon:"dots"}
  ],
  transactions:[], recurrences:[], transfers:[],
  budgets:{monthly:0,categories:{}},goals:{saveMonthly:0,netWorth:0},demo:false,initialized:true,
});
let serial = 0;
function fixture(opts = {}) {
  let state = fresh(), ui, writes = 0, reads = 0;
  let locked = opts.locked || false, seq = ++serial, ids = 0;
  if (opts.currency) state.settings.currency = opts.currency;
  if (opts.removeDefaultCategory) state.categories = state.categories.filter(c=>c.id !== "otherIn");
  let raw = JSON.stringify(state);
  const DB_KEY = "fluxo.v1";
  Object.assign(sandbox,{
    DB_KEY,LOCK_KEY:"test-lock",
    unreadableLedger:opts.unreadable || false,
    lastRaw:raw,state,
    todayISO:()=>day,
    lockGet:()=>locked,
    isUnlocked:()=>!locked,
    addEventListener:(name,cb)=>{ assert.equal(name,"storage"); },
    FluxoAssistantUI:{mount: handlers=>{ui = handlers;return{isOpen:()=>false};}},
    crypto:{randomUUID:()=>("fixture-"+seq+"-"+(++ids))},
    localStorage:{getItem:k=>{assert.equal(k,DB_KEY); reads++; return raw;}},
    persist: next=>{
      writes++; raw=JSON.stringify(next); sandbox.lastRaw=raw; return true;
    },
    render:()=>{}
  });
  boot.runInContext(sandbox);
  assert.equal(typeof ui?.onMessage, "function", "O index.html não iniciou o assistente");
  assert.equal(typeof ui?.onConfirm, "function");
  return {
    send:(msg)=>ui.onMessage(msg), confirm:id=>ui.onConfirm(id), cancel:()=>ui.onCancel(),
    bytes:()=>raw, state:()=>JSON.parse(raw), writes:()=>writes, reads:()=>reads,
    lock:()=>{locked=true;}, unreadable:()=>{sandbox.unreadableLedger=true;},
    concurrent:()=>{raw=JSON.stringify({...JSON.parse(raw),demo:true});}
  };
}

const cases = [];
function add(group, key, check) { cases.push({group,key,check}); }
const topics = {
  overview:["o aplicativo Fluxo",/fluxo/],
  capabilities:["o assistente financeiro",/conta|cadastro|despesa/],
  dashboard:["o painel inicial",/visao geral|saldo|resumo|patrimonio/],
  transactions:["os lançamentos",/lancamento|movimentacao/],
  recurring:["as recorrências",/recorr|repet|frequencia/],
  installments:["o parcelamento",/parcel/],
  bills:["as contas a pagar",/conta[s]? a pagar|venciment|penden/],
  income:["as receitas",/receita|entrada/],
  accounts:["as contas e carteiras",/conta|carteira/],
  cards:["os cartões de crédito",/cartao|cartoes/],
  invoice:["a fatura do cartão",/fatura|venciment/],
  transfers:["a transferência entre contas",/transfer/],
  planning:["o planejamento",/metas?|orcamento/],
  reports:["os relatórios",/relatorio|export/],
  settings:["as configurações do site",/configurac|preferencia/],
  currency:["a moeda",/moeda|brl|real/],
  dates:["o formato de data",/data|dia|dd/],
  period:["o início do mês",/mes|periodo/],
  theme:["o tema escuro",/tema|escuro|claro/],
  categories:["as categorias",/categori/],
  backup:["o backup",/backup|json/],
  csv:["a exportação CSV",/csv|planilha/],
  security:["o bloqueio por senha",/bloque|senha/],
  privacy:["a privacidade",/navegador|local|privacidade/],
  demo:["os dados de exemplo",/demo|exemplo|simul/],
  wipe:["apagar todos os dados",/apagar|excluir|limpar/],
  offline:["o modo offline",/offline|sem internet|sem rede/],
  search:["a busca",/busca|pesquis/],
  grimoire:["o Grimório",/grimorio|jornada|rpg/],
};
const forms = [
  x=>"Como funciona "+x+"?",
  x=>"Como que funciona "+x+"?",
  x=>"Me explica "+x+", por favor.",
  x=>"Pode me explicar "+x+"?",
  x=>"Você pode me explicar "+x+"?",
  x=>"Queria entender "+x+".",
  x=>"Quero saber mais sobre "+x+".",
  x=>"Tô com dúvida sobre "+x+".",
  x=>"Tenho uma dúvida sobre "+x+".",
  x=>"Pode tirar uma dúvida sobre "+x+"?",
  x=>"Me dá uma ajuda com "+x+".",
  x=>"Preciso de ajuda com "+x+".",
  x=>"Onde encontro "+x+"?",
  x=>"Onde vejo "+x+"?",
  x=>"Como acesso "+x+"?",
  x=>"Para que serve "+x+"?",
  x=>"Pra que serve "+x+"?",
  x=>"O que é "+x+"?",
  x=>"O que significa "+x+"?",
  x=>"Queria uma explicação sobre "+x+".",
  x=>"Dá pra explicar "+x+"?",
  x=>"Mano, como funciona "+x+"?",
  x=>"Oi, como faço pra usar "+x+"?",
  x=>"Me esplica "+plain(x)+" pfv.",
];
function guidance(f, question, topic, keywords) {
  const before = f.bytes(), wrote = f.writes();
  const help = sandbox.FluxoAssistantHelp?.answer(question);
  assert.equal(help?.kind,"info","o módulo deve reconhecer uma pergunta de ajuda");
  assert.equal(help.topic,topic,"tópico correto");
  assert.ok(keywords.test(plain(help.text)), "a resposta toca o tópico pedido");
  const result = f.send(question);
  assert.equal(result.message,help.text,"integração do index exibe a resposta de ajuda");
  assert.equal(result.preview,undefined,"uma pergunta não deve aprovar cadastro");
  assert.equal(f.bytes(),before,"ajuda não escreve no ledger");
  assert.equal(f.writes(),wrote);
}
for (const [topic,[label,keywords]] of Object.entries(topics))
  forms.forEach(form=>{const question=form(label); add("ajuda do site",question,()=>guidance(fixture(),question,topic,keywords));});

const accounts = [["Conta Aurora","aurora"],["Banco Cedro","cedro"]];
const jobs = ["consultoria","cachê","aula de violão","bônus","revisão de roteiro","freelance","licença de foto",
  "locução","diagramação","instalação","frete","demonstração","curso","aluguel","diária","comissão","venda"];
const decimals = ["um","dois","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze"];
const smallIntegers = ["dez","onze","doze","treze","quatorze","quinze","dezesseis","dezessete","dezoito","dezenove"];
function verifyIncome(f, spec, ret, before) {
  assert.ok(ret.preview,ret.message);
  assert.equal(f.bytes(),before,"prévia não persiste");
  const confirm = f.confirm(ret.preview.token);
  assert.match(plain(confirm.message),/salvo/);
  assert.equal(f.writes(),1,"confirmação grava exatamente uma vez");
  const tx = f.state().transactions[0];
  assert.equal(f.state().transactions.length,1);
  assert.equal(tx.type,"receita");
  assert.equal(tx.value,spec.cents,"centavos gravados");
  assert.equal(tx.status,spec.status||"pago");
  assert.equal(tx.date,spec.date||day);
  assert.equal(tx.paidDate,(spec.status||"pago")==="pago" ? (spec.date||day) : undefined);
  assert.equal(plain(tx.desc),plain(spec.job),"descrição gravada");
  assert.equal(tx.accountId,spec.acId);
  assert.equal(tx.cardId,null);
  assert.equal(tx.payMethod,spec.pay||"Outro");
  assert.equal(tx.categoryId,spec.category||"otherIn");
}
for(let i=0;i<360;i++) {
  const mode=i%12, variant=Math.floor(i/12);
  let [ac,acId]=oneOf(accounts,i+variant);
  let job=oneOf(jobs,i+variant);
  let cents=21223+i*257, date=day, status="pago", pay="Outro", category="otherIn", q;
  const dest=" na conta "+ac;
  let value="R$ "+amount(cents);
  if(mode===0) q="Recebi "+value+" de "+job+" hoje"+dest;
  if(mode===1) {q="Recibi "+value+" por "+job+" ontem"+dest; date="2026-02-28";}
  if(mode===2) {q="Caiu "+value+" por "+job+" amanhã"+dest; date="2026-03-02"; status="pendente";}
  if(mode===3) {cents=(i+17)*100;q="Ganhei "+cents/100+" conto de "+job+" hoje"+dest;}
  if(mode===4) {q="Registra uma receita de "+value+" de "+job+" na categoria Salário"+dest; category="salary";}
  if(mode===5) {q="Receby "+value+" por "+job+" pelo Pix"+dest;pay="Pix";}
  if(mode===6) {date="2024-02-29";q="Coloca uma receita de "+value+" por "+job+" dia "+isoBR(date)+dest;}
  if(mode===7) {date="2026-03-"+String(variant%25+2).padStart(2,"0");status="pendente";q="Entrou "+value+" de "+job+" dia "+isoBR(date)+dest;}
  if(mode===8) {cents=(i+18)*100;q="Recebi "+cents/100+" pilas de "+job+dest;}
  if(mode===9) {category="services";q="Ganhei "+value+" de "+job+" na categoria Serviços"+dest;}
  if(mode===10) {
    let sub=variant%12, n=variant%10;
    cents=(110+n)*100+1+sub;
    q="Recebi cento e "+smallIntegers[n]+" reais e "+decimals[sub]+" centavos de "+job+" hoje"+dest;
  }
  if(mode===11) {
    let sub=variant%12, n=variant+70;
    cents=n*100+1+sub;
    q="Ganhei "+n+" reais e "+decimals[sub]+" centavos por "+job+" hoje"+dest;
  }
  add("receitas de ponta a ponta",q,()=>{
    const f=fixture(), before=f.bytes();
    verifyIncome(f,{acId,job,cents,date,status,pay,category},f.send(q),before);
  });
}
for(let i=0;i<270;i++) {
  const mode=i%18;
  const txDate=i%7===0?"2024-02-29":"2026-02-"+String((i*7)%28+1).padStart(2,"0");
  add("backups e compatibilidade","arquivo-"+i+"-modo-"+mode,()=>{
    const data=fresh();
    data.settings.monthStart=i%28+1;
    data.settings.theme=i%2?"dark":"light";
    data.settings.dateFormat=oneOf(["dd/mm/aaaa","mm/dd/aaaa","aaaa-mm-dd"],Math.floor(i/2));
    data.accounts[0].initial=50000+i*43;
    const item={id:"prev-"+i,type:"despesa",desc:"Mercadoria "+String(i+31),value:98300+i*19,date:txDate,
      categoryId:"otherOut",accountId:"aurora",cardId:null,payMethod:"Pix",status:"pendente",note:"Revisão "+i};
    if (mode!==0) data.transactions.push(item);
    if (mode===2){ item.status="pago";item.paidDate=txDate; }
    if (mode===3){ item.type="receita";item.categoryId="services"; }
    if (mode===4){ item.accountId=null;item.cardId="brisa";item.payMethod="Cartão de crédito"; }
    if (mode===5) data.accounts[0].initial=-data.accounts[0].initial;
    if (mode===6) data.cards[0].active=false;
    if (mode===7) {item.date="2024-02-29";item.paidDate="2024-02-29";item.status="pago";}
    if (mode===8){ item.date="2025-12-31";item.groupId="g-"+i;item.installment=1;item.installments=3; }
    if ([9,10,11].includes(mode)) data.recurrences.push({id:"rec-"+i,type:"despesa",desc:"Mensalidade",
      value:1470+i,categoryId:"otherOut",accountId:"aurora",cardId:null,payMethod:"Pix",note:"",
      freq:oneOf(["mensal","anual","dias"],mode),every:mode===11?7:1,start:"2026-01-31",
      nextDate:"2026-02-28",endMode:mode===9?"never":mode===10?"date":"count",
      ...(mode===10?{endDate:"2030-01-31"}:mode===11?{count:i%20+2}:{}),active:true,generated:1});
    if (mode===12) data.transfers.push({id:"transf-"+i,from:"aurora",to:"cedro",date:txDate,value:1000+i,desc:"Poupança",
      payMethod:"Pix",note:"",createdAt:txDate+"T12:00:00.000Z"});
    if (mode===13) {data.goals.saveMonthly=80000+i;data.budgets.categories.otherOut=15700+i;}
    if (mode===14) data.settings.currency="USD";
    if (mode===15) data.settings.currency="EUR";
    if (mode===16) data.cards[0].dueDay=31;
    if (mode===17) {data.categories[2].name="Édicas, refeições e afins";item.note='Reserva "Família", R$ 100';}
    const legacy = JSON.stringify({meta:{app:"fluxo",version:1,exportedAt:txDate+"T12:01:00.000Z"},data});
    const output=json(guard.backup(JSON.parse(legacy)));
    assert.deepEqual(output.data,data,"round trip sem perder informações");
    assert.deepEqual(json(guard.backup(output)),output,"round trip canônico e estável");
  });
}

for(let i=0;i<252;i++){
  const mode=i%7;
  const name=["Jatobá","Itapuã","Maré","Carnaúba","Sapucaia","Praia","Capivara"][mode]+" "+idOf(i);
  const create="Cria uma conta "+name+" com saldo de R$ "+amount(45011+i*131);
  const q="Como funciona o backup?";
  add("confirmação e sessão",create,()=>{
    const f=fixture(mode===5 ? {currency:i%2?"USD":"EUR"} : {});
    let before=f.bytes();
    if(mode===5) {
      guidance(f,q,"backup",topics.backup[1]); // ajuda disponível mesmo se o cadastro BRL não estiver habilitado
      assert.equal(f.send(create).preview,undefined);
    } else if(mode===6) {
      const job=oneOf(jobs,i);
      const first=f.send("Recebi R$ "+amount(2303+i*31)+" de "+job+" hoje");
      assert.equal(first.preview,undefined);
      assert.match(plain(first.message),/conta/);
      guidance(f,q,"backup",topics.backup[1]);
      assert.equal(f.writes(),0);
    } else {
      const candidate=f.send(create);
      assert.ok(candidate.preview,candidate.message);
      assert.equal(f.bytes(),before);
      if(mode===0) f.cancel();
      if(mode===1) guidance(f,q,"backup",topics.backup[1]);
      if(mode===2) f.lock();
      if(mode===3) f.unreadable();
      if(mode===4) { f.concurrent(); before=f.bytes(); }
      f.confirm(candidate.preview.token);
    }
    assert.equal(f.bytes(),before);
    assert.equal(f.writes(),0);
  });
}

for(let i=0;i<210;i++){
  const mode=i%7, job=oneOf(jobs,i+2), [ac,acId]=oneOf(accounts,i);
  const cents=22401+i*491, val="R$ "+amount(cents);
  const name="Conta " + idOf(i);
  let p, q, testCents=cents, category="otherIn", expectedDate="2026-02-28";
  if(mode===0){p="Recebi "+val+" de "+job+" ontem";q=ac;}
  if(mode===1){p="Registra receita de "+job+" ontem na conta "+ac;q=val; }
  if(mode===2){p="Recebi "+val+" por "+job+" ontem"+(i%2?" na categoria Aulas Coletivas":"")+" na conta "+ac;q="Serviços";category="services";}
  if(mode===3){p="Recebi "+val+" de "+job+" ontem no cartão Brisa";q=ac;}
  if(mode===4){p="Recebi "+val+" de "+job+" já recebida amanhã na conta "+ac;}
  if(mode===5){p="Cadastra um cartão "+name+" com limite "+val+" vence dia 31 e fecha dia 25";q="dia "+(1+i%28);}
  if(mode===6){p="Recebi "+val+" de "+job+" dia 31/02/2026 na conta "+ac;q="28/02/2026";}
  add("correções em conversa",p+"\0"+(q||""),()=>{
    const f=fixture({removeDefaultCategory:mode===2&&i%2===0}), before=f.bytes();
    const first=f.send(p);
    if(mode===4) {
      if(first.preview) f.confirm(first.preview.token);
      assert.equal(f.bytes(),before,"receita com data futura não pode ser registrada como recebida");
      assert.equal(f.writes(),0);
      return;
    }
    assert.equal(first.preview,undefined,first.message);
    assert.equal(typeof first.message,"string");
    assert.ok(!first.message.includes("(?:")&&!first.message.includes("l|is"),"pergunta ao usuário sem código de regex");
    const second=f.send(q);
    if(mode===5) {
      assert.ok(second.preview,second.message);
      assert.equal(f.bytes(),before);
      assert.match(plain(f.confirm(second.preview.token).message),/salvo/);
      assert.equal(f.writes(),1);
      const card=f.state().cards.at(-1);
      assert.equal(plain(card.name),plain(name));
      assert.equal(card.limit,cents);
      assert.equal(card.dueDay,1+i%28);
      assert.equal(card.closeDay,25);
      return;
    }
    verifyIncome(f,{job,acId,cents:testCents,category,date:expectedDate},second,before);
  });
}

assert.equal(cases.length,1788,"contagem de cenários");
assert.equal(new Set(cases.map(x=>x.group+"\0"+x.key)).size,1788,"cenários distintos em sua respectiva categoria");
const only=process.env.FLUXO_GROUP;
const stats={};
const failures=[];
let runs=0;
for(const spec of cases) {
  if(only && !spec.group.includes(only)) continue;
  runs++;
  stats[spec.group] ||= {ok:0,failed:0};
  try {spec.check(); stats[spec.group].ok++;}
  catch(error) {
    stats[spec.group].failed++;
    failures.push({group:spec.group,case:spec.key,erro:error.message});
  }
}
console.log(JSON.stringify({suite:"1788",modo:only?"diagnóstico":"completo",
  executed:runs,passed:runs-failures.length,failed:failures.length,groups:stats,
  loaded:[...loaded].map(([file,sha256])=>({file,sha256})),
  failures:failures.slice(0, Number(process.env.FLUXO_MAX_ERRORS ?? 25))},null,2));
if(failures.length || (!only && runs!==1788) || runs===0) process.exitCode=1;
