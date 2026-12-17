#!/usr/bin/env node
"use strict";
/*
 * Fluxo: regressões reais de responsividade e teclado no Chromium.
 * FLUXO_CHROMIUM=/tmp/chromium node testes/fluxo-layout-browser.cjs .
 * FLUXO_PLAYWRIGHT_MODULE pode apontar para uma instalação existente.
 * Cada perfil usa dados de demonstração descartáveis e serve só o checkout local.
 */
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const http=require("node:http");
const path=require("node:path");
const {chromium}=require(process.env.FLUXO_PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,".."));
const routes=["dashboard","lancamentos","contas","receitas","carteiras","cartoes","planejamento","relatorios","configuracoes"];
const screens=[[320,568],[360,800],[375,667],[390,844],[430,932],[640,800],[641,800],[768,1024],[844,390],[960,540],[961,540],[1024,768],[1280,720],[1440,900]];
const codecs={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",
  ".webmanifest":"application/manifest+json",".png":"image/png",".svg":"image/svg+xml",".jpg":"image/jpeg"};
async function serverFor(dir){
  const server=http.createServer(async(req,res)=>{
    try{
      if(!["GET","HEAD"].includes(req.method))return res.writeHead(405).end();
      const name=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname).replace(/^\/+/,"")||"index.html";
      const target=path.resolve(dir,name), type=codecs[path.extname(name)];
      if(!type||!target.startsWith(dir+path.sep))return res.writeHead(404).end();
      const body=await fs.readFile(target);
      res.writeHead(200,{"Content-Type":type,"Content-Length":body.length}).end(req.method==="GET"?body:undefined);
    }catch(_){res.writeHead(404).end();}
  });
  await new Promise((resolve,reject)=>{server.on("error",reject);server.listen(0,"127.0.0.1",resolve);});
  return server;
}
async function runProfile(browser,base,[width,height]){
  const compact=width<=960, context=await browser.newContext({viewport:{width,height},isMobile:compact,hasTouch:compact,
       locale:"pt-BR",reducedMotion:"reduce",serviceWorkers:"block",acceptDownloads:true});
  try{
    await context.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const page=await context.newPage(), errors=[];
    page.setDefaultTimeout(8000);
    page.on("pageerror",e=>errors.push(String(e.message)));
    assert.equal((await page.goto(base))?.status(),200);
    await page.getByRole("button",{name:"Ver com dados de exemplo"}).waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(()=>!!document.activeElement?.closest("#onboard")),true,"Tab não deve entrar na interface sob as boas-vindas");
    await page.getByRole("button",{name:"Ver com dados de exemplo"}).click();
    await page.locator("#onboard").waitFor({state:"hidden"});
    const menu=page.locator("#btn-menu");
    if(compact){
      assert.equal(await menu.getAttribute("aria-expanded"),"false");
      await menu.focus();
      await page.keyboard.press("Shift+Tab");
      assert.equal(await page.evaluate(()=>!!document.activeElement?.closest("#sidebar")),false,"o menu oculto não recebe foco");
      await menu.press("Enter");
      assert.equal(await menu.getAttribute("aria-expanded"),"true");
      assert.equal(await page.evaluate(()=>!!document.activeElement?.closest("#sidebar")),true,"o menu aberto direciona o foco");
      await page.keyboard.press("Escape");
      assert.equal(await menu.getAttribute("aria-expanded"),"false");
      assert.equal(await page.evaluate(()=>document.activeElement?.id),"btn-menu");
    }
    async function gotoRoute(route){
      await page.evaluate(r=>{location.hash="#/"+r;},route);
      await page.waitForFunction(r=>document.querySelector('#nav [data-nav="'+r+'"]')?.getAttribute("aria-current")==="page",route);
    }
    for(const route of routes){
      await gotoRoute(route);
      const box=await page.evaluate(()=>{
        const w=innerWidth;
        const outside=[...document.querySelectorAll("#view :is(button,a,input,select,textarea)")].filter(el=>el.getClientRects().length)
          .filter(el=>!el.closest(".table-wrap,.table-scroll")).filter(el=>{const b=el.getBoundingClientRect();return b.left<-4||b.right>w+4;})
          .slice(0,6).map(el=>(el.getAttribute("aria-label")||el.textContent||el.id).trim().slice(0,50));
        return {layout:w,scroll:document.documentElement.scrollWidth,view:document.querySelector("#view").scrollWidth,outside};
      });
      assert.ok(box.scroll<=box.layout+4&&box.view<=box.layout+4&&!box.outside.length,"overflow em "+route+": "+JSON.stringify(box));
    }
    await gotoRoute("carteiras");
    const search=page.locator("#global-search");
    await search.fill("alimentação");
    await page.getByRole("button",{name:"Ver categoria Alimentação"}).waitFor();
    const sb=await page.evaluate(()=>{
      const f=document.querySelector("#global-search"),list=document.querySelector("#search-results"), actions=document.querySelector(".top-actions"), style=getComputedStyle(f);
      const rect=f.getBoundingClientRect(), popup=list.getBoundingClientRect();
      return {text:rect.width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),popup:popup.width,
        overlap:rect.right-actions.getBoundingClientRect().left,right:popup.right,viewport:innerWidth};
    });
    assert.ok(sb.text>=50&&sb.overlap<=1&&sb.popup>=215&&sb.right<=sb.viewport+1,"busca cabe e mostra resultados: "+JSON.stringify(sb));
    await search.press("Escape");
    await gotoRoute("configuracoes");
    const category=page.getByRole("button",{name:"Editar categoria Alimentação"});
    await category.focus();await category.press("Enter");
    const categoryName=page.getByLabel(/Nome/).filter({visible:true});
    assert.equal(await categoryName.getAttribute("id"),"c-name");
    await page.keyboard.press("Escape");
    await page.locator("#modal-root .overlay").waitFor({state:"hidden"});
    assert.equal(await category.evaluate(el=>el===document.activeElement),true,"Escape devolve o foco à categoria");
    const quick=page.locator(compact?"#fab":"#btn-new-top");
    await quick.click();
    await page.waitForFunction(()=>!!document.activeElement?.closest("#modal-root"));
    for(const key of ["Shift+Tab",...Array(15).fill("Tab")]){
      await page.keyboard.press(key);
      assert.equal(await page.evaluate(()=>!!document.activeElement?.closest("#modal-root")),true,key+" fica no modal");
    }
    await page.keyboard.press("Escape");
    await page.locator("#modal-root .overlay").waitFor({state:"hidden"});
    assert.equal(await quick.evaluate(el=>el===document.activeElement),true,"Escape retorna ao botão Novo lançamento");
    await page.getByRole("button",{name:"Assistente financeiro"}).click();
    const dim=await page.evaluate(()=>{
      const d=document.querySelector("#fluxo-assistant-dialog").getBoundingClientRect(), c=document.querySelector("#fluxo-assistant-input").getBoundingClientRect();
      return {x:d.x,y:d.y,w:d.width,h:d.height,composer:c.bottom,ww:innerWidth,wh:innerHeight};
    });
    assert.ok(dim.x>=-1&&dim.y>=-1&&dim.w>=200&&dim.h>=170&&dim.x+dim.w<=dim.ww+1&&dim.y+dim.h<=dim.wh+1&&dim.composer<=dim.wh+1,"diálogo e campo cabem: "+JSON.stringify(dim));
    if(process.env.FLUXO_LAYOUT_SCREENSHOTS&&[320,1440].includes(width)){
      await page.screenshot({path:path.join(process.env.FLUXO_LAYOUT_SCREENSHOTS,"fluxo-"+width+".png")});
    }
    await page.locator("#fluxo-assistant-close").click();
    if(width===320){
      await page.getByRole("button",{name:"Criar senha de acesso"}).click();
      await page.locator("#lk-new1").fill("FluxoTeste#123");
      await page.locator("#lk-new2").fill("FluxoTeste#123");
      const next=page.waitForEvent("download");
      await page.getByRole("button",{name:"Salvar"}).click();
      await (await next).delete();
      const lock=page.getByRole("button",{name:"Bloquear site"});
      assert.ok(await lock.isVisible(),"bloqueio direto visível no celular");
      await lock.click();
      await page.waitForURL("**/login.html");
      assert.equal(await page.locator('input[type="password"]').first().isVisible(),true,"bloqueio leva à tela de senha");
    }
    assert.deepEqual(errors,[]);
    return {width,height,checks:"ok",routes:routes.length,keyboardDrawer:compact,lockOnSmall:width===320};
  }finally{await context.close();}
}
(async()=>{
  const server=await serverFor(root);
  let browser;
  try{
    const base="http://127.0.0.1:"+server.address().port+"/";
    const binary=process.env.FLUXO_CHROMIUM;
    browser=await chromium.launch(binary?{executablePath:binary}:{});
    const runs=[];
    for(const view of screens){
      try{runs.push(await runProfile(browser,base,view));}
      catch(err){runs.push({width:view[0],height:view[1],checks:"fail",message:String(err.message)});}
    }
    console.log(JSON.stringify({chromium:browser.version(),profiles:screens.length,routes:routes.length,
      totalRouteViews:runs.reduce((t,x)=>t+(x.routes||0),0),runs},null,2));
    assert.ok(runs.every(x=>x.checks==="ok"),"algum perfil não passou");
  }finally{
    if(browser)await browser.close();
    await new Promise(r=>server.close(r));
  }
})().catch(err=>{console.error(err.message);process.exitCode=1;});
