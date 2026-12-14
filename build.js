/* Build a single offline page. Only Node's standard library is used. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
function build(preview=false){
  const read=v=>fs.readFileSync(path.join(__dirname,v),'utf8').replace(/\r\n/g,'\n').trimEnd();
  let raw=read('src/page.html');
  const notice=read('LICENSE');
  if(!notice.includes('MIT License')||notice.includes('--'))throw Error('Invalid license notice');
  raw=raw.replace('<meta charset="utf-8">',()=>'<meta charset="utf-8">\n<!--\n'+notice+'\n-->');
  for(const [token,value] of [
    ['/*STYLE*/',read('src/styles.css')+'\n'+read('src/small.css')],
    ['<!--STREET-->',read('src/street.svg')],
    ['/*MODEL*/',read('model.js')],['/*APP*/',read('src/ui.js')]]){
    if(raw.split(token).length!==2)throw Error('Missing or duplicate slot '+token);
    raw=raw.replace(token,()=>value);
  }
  const repo='https://github.com/jtcorthorn'+(preview?'':'/rent-or-buy');
  if(preview)raw=raw.replace('Read the source on GitHub','Visit the author on GitHub');
  raw=raw.replaceAll('REPOSITORY_URL',repo);
  return raw+'\n';
}
if(require.main===module){
  const page=build(process.argv.includes('--preview'));
  fs.writeFileSync(path.join(__dirname,'index.html'),page);
  console.log('Built index.html ('+Buffer.byteLength(page)+' bytes).');
}
module.exports=build;
