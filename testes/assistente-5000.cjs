#!/usr/bin/env node
"use strict";

// Valida as versões do parser, controlador e ledger que o index.html realmente carrega.
// O estado é inteiramente fictício; nenhuma renderização, rede ou localStorage real é usado.
// Uso: node testes/assistente-5000.cjs [diretório-do-app]
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const root = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const sha256 = source => crypto.createHash("sha256").update(source).digest("hex");
const loaded = new Map();
const forbid = label => () => { throw new Error("Dependência indisponível neste teste: " + label); };
const app = vm.createContext({
  console, Intl, Date, structuredClone, crypto: crypto.webcrypto,
  fetch: forbid("rede"), XMLHttpRequest: forbid("XMLHttpRequest"),
  localStorage: new Proxy({}, { get: forbid("localStorage") }),
});
app.window = app;
app.self = app;
const markup = index.replace(/<!--[\s\S]*?-->/g, "");
const srcOf = [...markup.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);
for (const src of srcOf) {
  if (!/(?:^|\/)finance-assistant-(parser|controller|ledger)\.js(?:\?|$)/i.test(src)) continue;
  const file = src.replace(/[?#].*$/, "").replace(/^\.\/+/, "");
  if (!/^[\w./-]+\.js$/.test(file) || file.split("/").includes("..")) continue;
  const code = fs.readFileSync(path.join(root, file), "utf8");
  vm.runInContext(code, app, { filename: file });
  loaded.set(file, sha256(code));
}
const parser = app.FluxoFinanceParser;
const controller = app.FluxoAssistantController;
const ledger = app.FluxoAssistantLedger;
assert.equal(typeof parser?.parse, "function", "index.html deve carregar FluxoFinanceParser");
assert.equal(typeof controller?.create, "function", "index.html deve carregar FluxoAssistantController");
assert.equal(typeof ledger?.stage, "function", "index.html deve carregar FluxoAssistantLedger");

const accounts = [
  { id: "tst-conta-a", name: "Conta Aurora", type: "corrente", initial: 100000 },
  { id: "tst-conta-b", name: "Banco Cedro", type: "corrente", initial: 150000 },
];
const cards = [
  { id: "tst-cartao-a", name: "Brisa", bank: "Banco Cedro", limit: 600000, closingDay: 22, dueDay: 8 },
];
const categories = [
  { id: "tst-cat-a", name: "Alimentação", type: "despesa" },
  { id: "tst-cat-b", name: "Transporte", type: "despesa" },
  { id: "tst-cat-c", name: "Outros", type: "despesa" },
];
const contexts = {
  accounts, cards, categories, today: "2026-03-01",
  revision: 0, locked: false,
};
const ascii = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
const words = ["Âmbar", "Amora", "Bruma", "Candeia", "Colina", "Cristal", "Duna", "Esmeralda", "Farol", "Flor", "Granito", "Horizonte", "Íris", "Jasmim", "Lago", "Lua", "Manacá", "Mira", "Montanha", "Névoa", "Nuvem", "Oliva", "Orvalho", "Pérola", "Pinheiro", "Pluma", "Pomar", "Rosa", "Sereno", "Sol", "Terra", "Vale", "Vento"];
const label = i => words[i % words.length] + " " + words[Math.floor(i / words.length) % words.length];
const vocab = ["mercado", "Uber", "padaria", "combustível", "farmácia", "almoço", "lanche", "livraria", "estacionamento", "papelaria", "cinema", "café", "pão", "ônibus", "hortifruti", "táxi"];
const ptMoney = cents => {
  assert.ok(Number.isSafeInteger(cents));
  return new Intl.NumberFormat("pt-BR", {minimumFractionDigits:2, maximumFractionDigits:2}).format(cents / 100);
};
const realCents = n => {
  assert.equal(typeof n, "number");
  assert.ok(Number.isFinite(n));
  return Math.round(n * 100);
};
const mkDate = (i) => {
  const d = i % 13 === 0 ? new Date("2024-02-29T00:00:00Z") : new Date(Date.UTC(2022 + i % 4, (i * 7) % 12, (i * 11) % 28 + 1));
  const iso = d.toISOString().slice(0, 10);
  return { iso, local: iso.slice(8) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) };
};

const cases = [];
function add(group, label, prompt, expected, options = {}) {
  cases.push({group, label, prompt, expected, ...options});
}
for (let i = 0; i < 900; i++) {
  const name = label(i);
  // Exercita integrais, centavos com zero à esquerda, agrupamentos e limites médios.
  const cents = i % 3 === 0 ? i * 100 : 103406 + 791 * i;
  const amount = i % 3 === 0 ? String(cents / 100) : "R$ " + ptMoney(cents);
  const prefix = ["cria uma conta ", "crie conta ", "cadastra uma conta "][i % 3];
  add("conta", name, prefix + name + " com saldo de " + amount,
      {name:"criar_conta", fields:{nome:name}, money:{saldo_inicial:cents}});
}
for (let i = 0; i < 100; i++) {
  const items = Array.from({length:2 + i % 4}, (_, j) => ({
    name:"criar_conta", fields:{nome:label(i * 5 + j)}, money:{saldo_inicial:200 + i * 1794 + j * 527},
  }));
  const parts = items.map(a=>a.fields.nome + " com " + ptMoney(a.money.saldo_inicial));
  const prompt = "crie as contas " + parts.slice(0,-1).join(", ") + " e " + parts.at(-1);
  add("lote de contas", String(i), prompt, {actions:items});
}
for (let i = 0; i < 1000; i++) {
  const name = label(i);
  const cents = i % 3 === 0 ? (i + 1) * 100000 : 18250 + i * 371;
  const amount = i % 3 === 0 ? String(cents / 100000) + " mil" : "R$ " + ptMoney(cents);
  const closes = 13 + i % 16;
  const due = 1 + (i * 7) % 12;
  const prefix = ["cadastra um cartão ", "cria um cartao ", "cadastra um crtão "][i % 3];
  add("cartão", name, prefix + name + " com limite " + amount + " vence dia " + due + " e fecha dia " + closes,
      {name:"criar_cartao", fields:{nome:name,dia_fechamento:closes,dia_vencimento:due},money:{limite:cents}});
}
for (let i = 0; i < 1600; i++) {
  const ac = accounts[i % accounts.length].name;
  const what = vocab[i % vocab.length];
  const cents = i % 5 < 2 ? (125 + i * 13) * 100 : 5177 + 181 * i;
  const amount = i % 5 < 2 ? String(cents / 100) + " conto" : "R$ " + ptMoney(cents);
  const date = i % 4 === 0 ? {iso:"2026-02-28", local:"ontem"} : i % 4 === 1 ? {iso:"2026-03-01",local:"hoje"} : mkDate(i);
  const verb = i % 5 === 0 ? "gstei " : "gastei ";
  const when = i % 4 <= 1 ? date.local : "dia " + date.local;
  const cardExpense = i % 4 === 2;
  const via = !cardExpense && i % 3 === 1 ? " pelo Pix" : "";
  const destination = cardExpense ? " no cartão " + cards[0].name : " na conta " + ac;
  const prompt = verb + amount + " com " + what + " " + when + via + destination;
  const knownCategory = ({mercado:"Alimentação",Uber:"Transporte"})[what];
  add(cardExpense ? "despesa no cartão" : "despesa na conta", String(i), prompt,
      {name:"lancar_transacao", fields:{tipo:"despesa",descricao:what,data:date.iso,
       ...(cardExpense ? {cartao:cards[0].name,status:"pendente",forma_pagamento:"Cartão de crédito"} : {conta:ac,...(via?{forma_pagamento:"Pix"}:{})}),
       ...(knownCategory?{categoria:knownCategory}:{})}, money:{valor:cents}});
}
for (let i = 0; i < 400; i++) {
  const ac = accounts[i % accounts.length].name;
  const what = vocab[i % vocab.length];
  const cents = 9779 + 137 * i;
  const prompt = "gastei R$ " + ptMoney(cents) + " com " + what + " ontem";
  add("esclarecimento", String(i), prompt,
      {name:"lancar_transacao",fields:{tipo:"despesa",descricao:what,conta:ac,data:"2026-02-28"},money:{valor:cents}},
      {followup:ac});
}
for (let i = 0; i < 500; i++) {
  const which = i % 3;
  const what = vocab[i % vocab.length];
  const amount = "R$ " + ptMoney(20000 + 19 * i);
  const prompt = which === 0
    ? "gastei " + amount + " com " + what + " dia 31/02/2026 na conta Conta Aurora"
    : which === 1
      ? "gastei -" + ptMoney(20000 + 19 * i) + " com " + what + " na conta Banco Cedro"
      : "cria um cartão " + label(i) + " com limite " + amount + " vence dia 35 e fecha dia 23";
  add("entrada inválida", String(i), prompt, null);
}
for (let i = 0; i < 500; i++) {
  const mode = ["cancelar","versão antiga","travar depois","token incorreto","falha de gravação","expirar","trocar moeda"][i % 7];
  const name = label(i);
  const cents = 20050 + 233 * i;
  const prompt = "cria uma conta " + name + " com saldo de " + ptMoney(cents);
  add("garantias de gravação", String(i), prompt, {name:"criar_conta",fields:{nome:name},money:{saldo_inicial:cents}}, { mode });
}

assert.equal(cases.length, 5000);
assert.equal(new Set(cases.map(c => c.prompt + "\u0000" + (c.followup || ""))).size, 5000, "todas as entradas devem ser diferentes");
const scope = process.env.FLUXO_TEST_GROUP;
let nPassed = 0;
const groupStats = Object.create(null);
const failures = [];
const select = process.env.FLUXO_TEST_DEV_LIMIT === undefined ? cases : cases.filter(c => !scope || c.group === scope).slice(0, Number(process.env.FLUXO_TEST_DEV_LIMIT));
if (select.length !== cases.length) console.log("Modo diagnóstico: a contagem abaixo não equivale à bateria final.");
function fixture(test) {
  const state = structuredClone(contexts);
  const writes = [];
  let tokenNo = 0, idNo = 0;
  let clock = Date.UTC(2026,2,1,12);
  let db = {...state, transactions:[]};
  const machine = controller.create({
    parse: parser.parse,
    read: () => structuredClone(state),
    now: () => clock,
    token: () => "dummy-token-" + (++tokenNo),
    commit: (actions, revision) => {
      assert.equal(revision, state.revision);
      assert.equal(state.locked, false);
      writes.push(structuredClone(actions));
      const staged = ledger.stage(db, actions, { today:state.today, id:()=> "fixture-dado-" + (++idNo) });
      if (test.mode === "falha de gravação") return {ok:false,message:"Gravação simulada indisponível."};
      db = staged;
      state.revision++;
      return {ok:true};
    },
  });
  return {state, writes, machine, saved:()=>db, expire:()=>{ clock += 180001; }};
}
function verifyAction(expected, writes) {
  assert.equal(writes.length, 1);
  const specs = expected.actions || [expected];
  assert.equal(writes[0].length, specs.length);
  for (let i=0;i<specs.length;i++) {
    const action=writes[0][i], spec=specs[i];
    assert.equal(action.name, spec.name);
    const args = action.args;
    for (const [k, v] of Object.entries(spec.fields ?? {}))
      assert.equal(typeof v === "string" && k !== "data" ? ascii(args[k]) : args[k], typeof v === "string" && k !== "data" ? ascii(v) : v, k);
    for (const [k, v] of Object.entries(spec.money ?? {}))
      assert.equal(realCents(args[k]), v, k);
  }
}
function verifyLedgerResult(expected, db) {
  const d = db.accounts.at(-1), c = db.cards.at(-1), t = db.transactions.at(-1);
  if (expected.actions) {
    assert.equal(db.accounts.length, accounts.length + expected.actions.length);
    assert.equal(db.cards.length,cards.length);
    assert.equal(db.transactions.length,0);
    expected.actions.forEach((a,i)=>{
      const entry=db.accounts[accounts.length+i];
      assert.equal(ascii(entry.name),ascii(a.fields.nome));
      assert.equal(entry.initial,a.money.saldo_inicial);
      assert.equal(entry.createdAt,contexts.today);
    });
  } else if(expected.name === "criar_conta") {
    assert.equal(db.accounts.length, accounts.length + 1);
    assert.equal(db.cards.length, cards.length);
    assert.equal(db.transactions.length, 0);
    assert.equal(ascii(d.name),ascii(expected.fields.nome));
    assert.equal(d.initial,expected.money.saldo_inicial);
    assert.equal(d.createdAt,contexts.today);
  } else if(expected.name === "criar_cartao") {
    assert.equal(db.accounts.length, accounts.length);
    assert.equal(db.cards.length, cards.length + 1);
    assert.equal(db.transactions.length, 0);
    assert.equal(ascii(c.name),ascii(expected.fields.nome));
    assert.equal(c.limit,expected.money.limite);
    assert.equal(c.closeDay,expected.fields.dia_fechamento);
    assert.equal(c.dueDay,expected.fields.dia_vencimento);
  } else if(expected.name === "lancar_transacao") {
    assert.equal(db.accounts.length, accounts.length);
    assert.equal(db.cards.length, cards.length);
    assert.equal(db.transactions.length, 1);
    assert.equal(ascii(t.desc),ascii(expected.fields.descricao));
    assert.equal(t.type,expected.fields.tipo);
    assert.equal(t.value,expected.money.valor);
    assert.equal(t.date,expected.fields.data);
    if(expected.fields.cartao) {
      assert.equal(t.cardId,cards.find(c=>c.name===expected.fields.cartao)?.id);
      assert.equal(t.accountId,null);
      assert.equal(t.status,"pendente");
    } else {
      assert.equal(t.accountId,accounts.find(a=>a.name===expected.fields.conta)?.id);
      assert.equal(t.cardId,null);
    }
    if(expected.fields.forma_pagamento) assert.equal(t.payMethod,expected.fields.forma_pagamento);
    if(expected.fields.categoria) assert.equal(t.categoryId,categories.find(c=>c.name===expected.fields.categoria)?.id);
    else assert.ok(categories.some(c=>c.id===t.categoryId && c.type===t.type));
  }
}
async function testOne(test) {
  const {machine, state, writes, saved, expire} = fixture(test);
  const before = JSON.stringify(saved());
  let result = await machine.send(test.prompt);
  assert.equal(writes.length, 0, "não grava durante a interpretação");
  const preview = () => result?.preview;
  assert.equal(JSON.stringify(saved()), before, "prévia não muda dados");
  if (!test.expected) { assert.equal(Boolean(preview()), false, "inválido não gera prévia para gravação"); return; }
  if (test.followup) {
    assert.equal(Boolean(preview()), false, "não adivinha entre duas contas");
    result = await machine.send(test.followup);
    assert.equal(writes.length, 0, "não grava durante desambiguação");
  }
  assert.equal(typeof preview()?.token, "string", result?.message ?? "prévia esperada");
  const token = preview().token;
  if (test.mode === "cancelar") await machine.cancel();
  if (test.mode === "versão antiga") state.revision++;
  if (test.mode === "travar depois") state.locked = true;
  if (test.mode === "expirar") expire();
  if (test.mode === "trocar moeda") state.currency = "USD";
  if (test.mode === "token incorreto") {
    await machine.confirm("dummy-token-diferente");
    assert.equal(writes.length, 0);
    assert.equal(JSON.stringify(saved()), before);
    return;
  }
  await machine.confirm(token);
  const shouldCommit = !test.mode || test.mode === "falha de gravação";
  if (shouldCommit) verifyAction(test.expected, writes);
  else assert.equal(writes.length, 0, "cancelamento/revisão/trava impedem gravação");
  if (!test.mode) verifyLedgerResult(test.expected, saved());
  else assert.equal(JSON.stringify(saved()), before, "dados anteriores foram preservados");
  const after = JSON.stringify(saved());
  const priorCount = writes.length;
  await machine.confirm(token);
  assert.equal(writes.length, priorCount, "token consumido não serve duas vezes");
  assert.equal(JSON.stringify(saved()), after);
}
(async function run() {
  for (const test of select) {
    const stats = groupStats[test.group] ??= {total:0,passed:0};
    stats.total++;
    try { await testOne(test); nPassed++; stats.passed++; }
    catch (err) {
      if (failures.length < 24) failures.push({group:test.group,case:test.label,prompt:test.prompt,error:String(err?.message ?? err)});
    }
  }
  console.log(JSON.stringify({total:select.length,passed:nPassed,groups:groupStats,integratedSources:Object.fromEntries(loaded),failures},null,2));
  if (nPassed !== select.length) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });

