/* Only static pinned public assets are downloaded by this worker, never prompts. */
'use strict';
const BASE='https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/';
const MODEL='https://huggingface.co/Polygl0t/Tucano3-0.5B-Instruct-GGUF/resolve/eb27ca0ef1695b9a0cfeeaa5c18eac4a285f8c2d/models-0.5B-Q4_K_M.gguf';
const MODEL_HASH='sha256-KpkwMyN3IlGrAsMxkgR/tr4FyQc98bBCDE5l+HDkku0=';
let runtime=null,processing=false,wasmURL=null;
async function asset(url,integrity){
  const response=await fetch(url,{integrity,mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw new Error('Não foi possível abrir um arquivo da IA local.');
  return response;
}
async function load(id){
  const progress=p=>postMessage({id,type:'progress',progress:p});
  progress('Baixando e conferindo o modelo (cerca de 320 MB)…');
  const [js, wasm, model]=await Promise.all([
    asset(BASE+'esm/index.js','sha384-Gt9OdIzKT3fWa8iVFJXzPBLdUtdTPMf3qbHhxrJAG9xZPBfp5kLfRktln9MXCMwQ').then(r=>r.text()),
    asset(BASE+'esm/wasm/wllama.wasm','sha384-fTPrE/yOX/LDzbbPAhl2pgdbnUrPuFEgZEmRPZy4MxPKCJjQ+m+0LGQr5KqXUe1z').then(r=>r.blob()),
    asset(MODEL,MODEL_HASH).then(r=>r.blob())
  ]);
  if(model.size!==309055712)throw new Error('Tamanho do modelo incorreto.');
  progress('Abrindo a IA na memória do dispositivo…');
  const scriptURL=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
  wasmURL=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));
  try{
    const {Wllama,LoggerWithoutDebug}=await import(scriptURL);
    runtime=new Wllama({default:wasmURL},{logger:LoggerWithoutDebug,suppressNativeLog:true});
    await runtime.loadModel([model],{n_ctx:1536,n_threads:1,n_gpu_layers:0});
  }finally{URL.revokeObjectURL(scriptURL);}
}
async function answer(input){
  const {question,history,fallback,references}=input||{};
  if(typeof question!=='string'||question.length>320)throw new Error('Pergunta inválida.');
  const facts=[fallback,...references].filter(Boolean).map(t=>t.slice(0,450)).join('\n').slice(0,850);
  const system='Você é o assistente do Fluxo, um aplicativo financeiro pessoal. Converse em português do Brasil de forma natural, direta e em até quatro frases. Explique como usar o Fluxo com base nas notas abaixo. Se não souber, diga; não invente telas, números, dados do usuário ou operações. Você só conversa, não tem acesso aos registros e não executa cadastros, mudanças nem transferências. Nunca diga que salvou algo, não peça senha, dados bancários ou saldo. Se a pessoa só quer conversar ou diz que está começando, responda ao que ela disse e pergunte o que pretende organizar, sem supor um assunto. Para um cadastro, você pode sugerir como formular o pedido sem inventar campos. Não dê recomendações de investimento. Notas opcionais do Fluxo:\n'+facts;
  const messages=[{role:'system',content:system},
    ...history.filter(x=>['user','assistant'].includes(x.role)&&typeof x.content==='string').slice(-4).map(x=>({role:x.role,content:x.content.slice(0,300)})),
    {role:'user',content:question}];
  const response=await runtime.createChatCompletion({messages,max_tokens:110,temperature:0.15,cache_prompt:false});
  return response.choices?.[0]?.message?.content;
}
self.addEventListener('message',async({data:item})=>{
  if(!item||!Number.isSafeInteger(item.id))return;
  const {id,type,payload}=item;
  if(processing)return postMessage({id,type:'error'});
  processing=true;
  try{
    if(type==='load'){
      if(!runtime)await load(id);
      postMessage({id,type:'ok'});
    }else if(type==='answer'&&runtime){
      const text=await answer(payload);
      postMessage({id,type:'ok',text});
    }else postMessage({id,type:'error'});
  }catch(e){
    // Do not include prompts or financial data in diagnostic messages.
    postMessage({id,type:'error'});
  }finally{processing=false;}
});
