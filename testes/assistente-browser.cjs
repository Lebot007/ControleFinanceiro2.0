#!/usr/bin/env node
"use strict";

/* Testa o app real com dados fictícios e perfil descartável.
 * Uso: node testes/assistente-browser.cjs [diretório-do-app]
 * Ou:  node testes/assistente-browser.cjs --url https://lebot007.github.io/ControleFinanceiro2.0/
 * Playwright e Chromium são dependências de teste, não do site. */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const parseArgs = process.argv.slice(2);
const deployment = parseArgs[0] === "--url";
const root = path.resolve(parseArgs[0] || path.join(__dirname, ".."));
const siteBase = "/ControleFinanceiro2.0/";
const defaultURL = "https://lebot007.github.io" + siteBase;
const playwright = require(process.env.FLUXO_PLAYWRIGHT_MODULE || "playwright");
const executablePath = process.env.FLUXO_CHROMIUM;
const selectors = {
  trigger:"#fluxo-assistant-trigger", dialog:"#fluxo-assistant-dialog",
  input:"#fluxo-assistant-input", preview:"#fluxo-assistant-preview",
  confirm:"#fluxo-assistant-confirm", cancel:"#fluxo-assistant-cancel",
  log:"#fluxo-assistant-log", close:"#fluxo-assistant-close",
};
const cameras = {
  "desktop 1440x900": { viewport:{width:1440,height:900} },
  "tablet 820x1180": { viewport:{width:820,height:1180}, hasTouch:true, isMobile:true },
  "Android 360x800": { viewport:{width:360,height:800}, hasTouch:true, isMobile:true },
  "compacto 320x568": { viewport:{width:320,height:568}, hasTouch:true, isMobile:true },
  "paisagem 844x390": { viewport:{width:844,height:390}, hasTouch:true, isMobile:true },
};
const mime = {
  ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8",
  ".webmanifest":"application/manifest+json; charset=utf-8",
  ".jpg":"image/jpeg", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2",
};
const dbFrom = page => page.evaluate(() => localStorage.getItem("fluxo.v1"));
const label = name => "Fixture " + name;
const fixedDate = "28/02/2026";
const fixedISO = "2026-02-28";
async function serverFor(dir) {
  const server = http.createServer(async (req, res) => {
    try {
      const uri = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
      if (!["GET", "HEAD"].includes(req.method) || !uri.startsWith(siteBase)) return res.writeHead(404).end();
      const file = path.resolve(dir, uri.slice(siteBase.length) || "index.html");
      const ext = path.extname(file);
      if (!file.startsWith(dir + path.sep) || !Object.hasOwn(mime, ext)) return res.writeHead(404).end();
      const bytes = await fs.readFile(file);
      return res.writeHead(200, {"Content-Type":mime[ext], "Content-Length":bytes.length}).end(req.method === "GET" ? bytes : "");
    } catch (_) { return res.writeHead(404).end(); }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return server;
}
async function isolate(browser, options, appURL, serviceWorkers = "block") {
  const context = await browser.newContext({ locale:"pt-BR", timezoneId:"America/Sao_Paulo", serviceWorkers, ...options });
  const origin = new URL(appURL).origin;
  let badTraffic = [];
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && url.pathname.startsWith(siteBase)) return route.continue();
    badTraffic.push({origin:url.origin,path:url.pathname,type:route.request().resourceType()});
    return route.abort("blockedbyclient");
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const pageErrors = [];
  page.on("pageerror", err => pageErrors.push(String(err?.message ?? err)));
  return {context, page, pageErrors,
    startTrafficCheck() { badTraffic = []; },
    unexpectedTraffic() {return badTraffic.slice();},
  };
}
async function enter(page, appURL) {
  const response = await page.goto(appURL, {waitUntil:"domcontentloaded"});
  assert.equal(response?.status(), 200, "documento principal");
  const onboarding = page.getByRole("button", {name:"Começar do zero"});
  if (await onboarding.isVisible()) await onboarding.click();
  const trigger = page.locator(selectors.trigger);
  await trigger.waitFor({state:"visible"});
  assert.equal(await page.locator(selectors.dialog).isVisible(), false, "painel começa fechado");
}
async function open(page) {
  const trigger = page.locator(selectors.trigger);
  await trigger.click();
  await page.locator(selectors.dialog).waitFor({state:"visible"});
  assert.equal(await page.locator(selectors.input).isVisible(), true, "mensagem está acessível");
}
async function showPreview(page, prompt, title, expectedText) {
  const input = page.locator(selectors.input);
  await input.fill(prompt);
  await input.press("Enter");
  const preview = page.locator(selectors.preview);
  await preview.waitFor({state:"visible"});
  assert.ok((await preview.textContent()).includes(title));
  if (expectedText) assert.ok((await preview.textContent()).includes(expectedText));
  assert.equal(await page.locator(selectors.confirm).isEnabled(), true);
}
async function question(page, prompt, answer) {
  const before = await dbFrom(page);
  const input = page.locator(selectors.input);
  await input.fill(prompt);
  await input.press("Enter");
  const message = page.locator(selectors.log).getByText(answer);
  await message.waitFor({state:"visible"});
  assert.equal(await page.locator(selectors.preview).isVisible(), false, "ajuda não abre confirmação");
  assert.equal(await dbFrom(page), before, "ajuda não escreve no banco");
}
async function confirm(page) {
  await page.locator(selectors.confirm).click();
  await page.locator(selectors.preview).waitFor({state:"hidden"});
  return JSON.parse(await dbFrom(page));
}
async function testProfile(browser, mode, options, appURL) {
  const env = await isolate(browser, options, appURL);
  const {context, page, pageErrors} = env;
  try {
    await enter(page, appURL);
    await page.evaluate(() => document.fonts?.ready);
    env.startTrafficCheck();
    await open(page);
    const dialogBounds = await page.locator(selectors.dialog).boundingBox();
    const layoutSize = await page.evaluate(() => ({
      w: document.documentElement.clientWidth, h: window.visualViewport?.height || innerHeight,
    }));
    assert.ok(dialogBounds?.width > 200 && dialogBounds.height > 180, "diálogo tem área legível");
    assert.ok(dialogBounds.x >= -1 && dialogBounds.y >= -1 &&
      dialogBounds.x + dialogBounds.width <= layoutSize.w + 1 &&
      dialogBounds.y + dialogBounds.height <= layoutSize.h + 1, "diálogo cabe no viewport: " + JSON.stringify({dialogBounds,layoutSize}));
    await question(page, "Como funciona o Fluxo?", /(?:Visão geral|navegador)/i);
    await question(page, "Como faço um backup?", /Configurações/i);
    let before = await dbFrom(page);
    await showPreview(page, "Cria uma conta " + label("Aurora") + " com saldo de R$ 1.234,56", "Nova conta", "1.234,56");
    assert.equal(await dbFrom(page), before, "prévia não gravou conta");
    let db = await confirm(page);
    const ac = db.accounts.find(a => a.name === label("Aurora"));
    assert.ok(ac?.id && ac.initial === 123456, "conta persistida em centavos");

    before = await dbFrom(page);
    await showPreview(page, "cadastra um crtão " + label("Brisa") + " com limite 3 mil vence dia 8 e fecha dia 25", "Novo cartão", "3.000,00");
    assert.equal(await dbFrom(page), before, "prévia não gravou cartão");
    db = await confirm(page);
    assert.ok(db.cards.some(c => c.name === label("Brisa") && c.limit === 300000 && c.closeDay === 25 && c.dueDay === 8));

    before = await dbFrom(page);
    await showPreview(page, "gstei 38,50 com mercado dia " + fixedDate + " pelo Pix na conta " + label("Aurora"), "Novo lançamento", "38,50");
    assert.equal(await dbFrom(page), before, "prévia não gravou despesa");
    db = await confirm(page);
    assert.ok(db.transactions.some(t => t.type === "despesa" && t.accountId === ac.id && t.value === 3850 &&
      t.date === fixedISO && t.payMethod === "Pix"), "despesa persistida com conta, data e pagamento");

    before = await dbFrom(page);
    await showPreview(page, "cria uma conta " + label("Cancelar") + " com saldo de 10", "Nova conta", "10,00");
    await page.locator(selectors.cancel).click();
    await page.locator(selectors.preview).waitFor({state:"hidden"});
    assert.equal(await dbFrom(page), before, "cancelar não grava");
    await page.locator(selectors.input).press("Escape");
    await page.locator(selectors.dialog).waitFor({state:"hidden"});
    assert.equal(await page.locator(selectors.trigger).evaluate(el => el === document.activeElement), true, "foco volta ao botão que abriu");
    assert.deepEqual(env.unexpectedTraffic(), [], "a conversa não deve enviar dados para outro domínio");
    assert.deepEqual(pageErrors, [], "erros JavaScript durante uso");

    await page.reload({waitUntil:"domcontentloaded"});
    await page.locator(selectors.trigger).waitFor({state:"visible"});
    db = JSON.parse(await dbFrom(page));
    assert.ok(db.accounts.some(a => a.id === ac.id) && db.cards.some(c => c.name === label("Brisa")) &&
      db.transactions.some(t => t.accountId === ac.id && t.value === 3850), "conta, cartão e despesa persistem ao reabrir");
    assert.deepEqual(pageErrors, [], "erros JavaScript ao reabrir");
    return {mode, tasks:["onboarding","ajuda geral e backup sem gravação","conta","cartão","despesa","cancelamento","foco","sem tráfego externo no chat","persistência"], status:"ok"};
  } finally { await context.close(); }
}
async function testOffline(browser, appURL) {
  const {context, page, pageErrors} = await isolate(browser, cameras["Android 360x800"], appURL, "allow");
  try {
    await enter(page, appURL);
    await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, {timeout:15000});
    await context.setOffline(true);
    assert.equal((await page.reload({waitUntil:"domcontentloaded"}))?.status(), 200, "cópia offline do app, com PWA instalado");
    await open(page);
    await question(page, "Como faço um backup?", /Configurações/i);
    const before = await dbFrom(page);
    await showPreview(page, "cria uma conta " + label("Offline") + " com saldo de 55", "Nova conta", "55,00");
    assert.equal(await dbFrom(page), before);
    const db = await confirm(page);
    assert.ok(db.accounts.some(a => a.name === label("Offline") && a.initial === 5500));
    assert.deepEqual(pageErrors, []);
    return {mode:"Android Chromium offline, PWA já instalado", tasks:["reabrir sem rede","ajuda offline","conta local"], status:"ok"};
  } finally { await context.close(); }
}
(async () => {
  let server, browser;
  const results = [];
  try {
    const suppliedURL = deployment ? new URL(parseArgs[1] || defaultURL) : null;
    if (suppliedURL) assert.equal(suppliedURL.href, defaultURL, "Executar somente no endereço Pages deste repositório");
    if (!deployment) server = await serverFor(root);
    const app = suppliedURL?.href ?? "http://127.0.0.1:" + server.address().port + siteBase;
    browser = await playwright.chromium.launch(executablePath ? {executablePath} : {});
    for (const [mode, options] of Object.entries(cameras)) {
      if (process.env.FLUXO_BROWSER_PROFILE && !mode.toLowerCase().includes(process.env.FLUXO_BROWSER_PROFILE.toLowerCase())) continue;
      try {results.push(await testProfile(browser, mode, options, app));}
      catch (e) {results.push({mode, status:"falhou", erro:String(e?.message ?? e)});}
    }
    if (!process.env.FLUXO_BROWSER_PROFILE) {
      try {results.push(await testOffline(browser, app));}
      catch (e) {results.push({mode:"PWA offline", status:"falhou", erro:String(e?.message ?? e)});}
    }
    console.log(JSON.stringify({app,engine:"Chromium " + browser.version(),profiles:results},null,2));
    assert.ok(results.length && results.every(r => r.status === "ok"));
  } finally {
    if (browser) await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
  }
})().catch(e => {console.error(e?.message ?? e);process.exitCode=1;});

