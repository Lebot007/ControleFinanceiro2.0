'use strict';
/* Opt-in smoke test with actual WASM + GGUF assets. No account data is used.
   FLUXO_MODEL_FIXTURES=/path/to/assets; files: package/esm/index.js,
   package/esm/wasm/wllama.wasm, tucano3.gguf. SRI still verifies all assets.
   Local fixture URLs replace only the transport, not the inference implementation. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const cp=process.env.FLUXO_CHROMIUM;
const root=path.join(__dirname,'..');
const {chromium}=require(process.env.FLUXO_PLAYWRIGHT_MODULE||'playwright');
if(!process.env.FLUXO_MODEL_FIXTURES)throw new Error('Informe FLUXO_MODEL_FIXTURES para testar a inferência real.');
const assets=process.env.FLUXO_MODEL_FIXTURES;
const prefix='https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/';
const model='https://huggingface.co/Polygl0t/Tucano3-0.5B-Instruct-GGUF/resolve/eb27ca0ef1695b9a0cfeeaa5c18eac4a285f8c2d/models-0.5B-Q4_K_M.gguf';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.gguf':'application/octet-stream'};
const faults=[];
function file(req,res){
  const fileName=new URL(req.url,'http://test').pathname;
  const known={'/model-fixtures/esm/index.js':'package/esm/index.js','/model-fixtures/esm/wasm/wllama.wasm':'package/esm/wasm/wllama.wasm','/model-fixtures/model.gguf':'tucano3.gguf'};
  if(known[fileName]){
    const p=path.join(assets,known[fileName]);
    res.writeHead(200,{'Content-Type':types[path.extname(p)],'Content-Length':fs.statSync(p).size});
    return fs.createReadStream(p).pipe(res);
  }
  const p=path.resolve(root,'.'+(fileName==='/'?'/index.html':fileName));
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||fs.statSync(p).isDirectory())return res.writeHead(404).end();
  const headers={'Content-Type':types[path.extname(p)]||'application/octet-stream'};
  if(fileName==='/finance-assistant-model.js'){
    const script=fs.readFileSync(p,'utf8').replace("if(d.type==='error')rec.reject", "if(d.testError)console.error(\"MODEL TEST: \"+d.testError);if(d.type==='error')rec.reject");
    return res.writeHead(200,headers).end(script);
  }
  if(fileName==='/finance-assistant-model-worker.js'){
    const worker=fs.readFileSync(p,'utf8').replace(prefix,'/model-fixtures/').replace(model,'/model-fixtures/model.gguf').replace("postMessage({id,type:'error'});\n  }finally","postMessage({id,type:'error', testError:String(e?.stack||e)});\n  }finally");
    // fetch inside a worker resolves the fixture paths against the same origin.
    return res.writeHead(200,headers).end(worker);
  }
  res.writeHead(200,headers);fs.createReadStream(p).pipe(res);
}
(async()=>{
 const server=http.createServer(file);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:cp,args:['--disable-gpu']});
  const ctx=await browser.newContext({serviceWorkers:'block',locale:'pt-BR'});
  const requests=[];
  await ctx.route('**/*',route=>{
    const u=new URL(route.request().url());return u.origin===origin?route.continue():route.abort();
  });
  ctx.on('request',rq=>requests.push(rq.url()));
  const page=await ctx.newPage();page.on('console',m=>{if(m.type()==='error'&&m.text().startsWith('MODEL TEST:'))faults.push(m.text());});page.on('pageerror',e=>faults.push(e.message));
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Começar do zero'}).click();
  await page.getByRole('button',{name:'Assistente financeiro'}).click();
  assert.ok(!requests.some(u=>u.includes('/model-fixtures/')),'não baixa o modelo antes de ativar');
  await page.getByRole('button',{name:'Ativar IA de conversa'}).click();
  const modelReady=page.getByRole('button',{name:'Desativar IA de conversa'});
  const modelFail=page.getByRole('button',{name:'Tentar ativar de novo'});
  await modelReady.or(modelFail).waitFor({timeout:95000});
  assert.ok(await modelReady.isVisible(),JSON.stringify({faults,requests,status:await page.locator('#fluxo-assistant-model-note').innerText()}));
  const before=await page.evaluate(()=>localStorage.getItem('fluxo.v1'));
  const n=reqCount();
  const input=page.locator('#fluxo-assistant-input');
  await input.fill('Oi, cê pode trocar uma ideia comigo? Tô só começando.');await input.press('Enter');
  await page.locator('.fa-message--assistant').last().waitFor({state:'visible',timeout:120000});
  const generated=await page.locator('.fa-message--assistant').last().innerText();
  assert.ok(generated.length>24&&!generated.includes('Nenhum dado foi alterado.'),generated);
  assert.equal(await page.evaluate(()=>localStorage.getItem('fluxo.v1')),before);
  assert.equal(reqCount(),n,'o prompt não dispara download ou requisição');
  await input.fill('cadastre conta bancaria Inter, com saldo de 1700 reais');await input.press('Enter');
  const preview=page.locator('#fluxo-assistant-preview');await preview.waitFor();assert.match(await preview.innerText(),/Inter[\s\S]*1\.700,00/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('fluxo.v1')),before);
  await preview.getByRole('button',{name:'Confirmar'}).click();
  await page.getByText('Cadastro salvo neste navegador.').waitFor();
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('fluxo.v1')).accounts.some(a=>a.name==='Inter'&&a.initial===170000)));
  await page.getByRole('button',{name:'Fechar assistente'}).click();
  await page.getByRole('button',{name:'Assistente financeiro'}).click();
  await page.getByRole('button',{name:'Ativar IA de conversa'}).waitFor();
  assert.equal(await page.locator('.fa-message').count(),0);
  assert.deepEqual(faults,[]);
  console.log(JSON.stringify({engine:'Chromium '+browser.version(),mode:'Wllama 4.1.0 real, Tucano3 0.5B GGUF e CPU',generated,checks:['ativação voluntária','frase inédita pelo modelo','sem gravação ou tráfego durante a resposta','exemplo Inter confirmado em centavos','histórico apagado ao fechar']}));
  function reqCount(){return requests.length;}
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
