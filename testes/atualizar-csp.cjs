/* Normalize HTML's script newlines as the browser does before hashing. */
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
for(const file of ['index.html','login.html','fluxo-cards.html']){
 const p=path.join(__dirname,'..',file), raw=fs.readFileSync(p,'utf8');
 let html=raw.replace(/\r\n/g,'\n').replace(/^<meta http-equiv="Content-Security-Policy"[^\n]*>\n/m,'');
 const hashes=[...html.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
   .filter(m=>!/(?:^|\s)src\s*=/i.test(m[1])).map(m=>"'sha256-"+createHash('sha256').update(m[2]).digest('base64')+"'");
 const policy=`default-src 'self'; script-src 'self' ${hashes.join(' ')}; script-src-attr 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`;
 html=html.replace(/(<meta charset="UTF-8">\n)/i,`$1<meta http-equiv="Content-Security-Policy" content="${policy}">\n`);
 if(file!=='fluxo-cards.html'||raw.includes('\r\n'))html=html.replace(/\n/g,'\r\n');
 if(process.argv.includes('--check')){if(html!==raw){console.error('CSP precisa ser atualizada em',file);process.exitCode=1}}
 else if(html!==raw)fs.writeFileSync(p,html);
}
