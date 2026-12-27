// Test-only syntax analysis. No parser is shipped to the site or needed to build it.
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {parse} from 'acorn';
import {analyze} from 'eslint-scope';
import globals from 'globals';
import assert from 'node:assert/strict';

const owners=new Map(), references=new Map(), failures=[];
const level=file=>({
  'shared.js':0, 'image-io.js':1, 'registry.js':3, 'mount.js':4
}[file]??2);
const libraries=new Set(['QRCode','jsQR','marked','jsyaml','toast']);
const banned=new Set(['fetch','XMLHttpRequest','WebSocket','EventSource','Worker','localStorage','sessionStorage','history','eval','Function']);
for(const file of readdirSync('tools').filter(f=>f.endsWith('.js'))){
  const source=readFileSync('tools/'+file,'utf8');
  const tree=parse(source,{ecmaVersion:'latest',ranges:true,sourceType:'script'});
  const scope=analyze(tree,{ecmaVersion:2022,optimistic:true}).globalScope;
  for(const {name} of scope.variables){
    if(owners.has(name))failures.push(file+' redeclares '+name);
    owners.set(name,file);
  }
  references.set(file,new Set(scope.through.map(ref=>ref.identifier.name)));
  JSON.stringify(tree,(key,node)=>{
    if(node?.type==='ImportExpression'){
      const src=node.source.value?.split('?')[0];
      if(file!=='image-io.js'||!/^\.\/vendor\/[\w/-]+\.js$/.test(src)||!existsSync(src))failures.push(file+' imports '+src);
    }
    if(node?.type==='MemberExpression'&&['sendBeacon','fetch','localStorage','sessionStorage','XMLHttpRequest','WebSocket'].includes(node.property.name??node.property.value))failures.push(file+' uses network or storage');
    return node;
  });
}
for(const [file,names] of references){
  for(const name of names){
    const provider=owners.get(name);
    if(provider){
      if(level(provider)>=level(file)||level(provider)===2&&file!=='registry.js') failures.push(file+' -> '+provider+' via '+name);
    }else if(banned.has(name)||!(Object.hasOwn(globals.browser,name)||Object.hasOwn(globals.es2022,name)||libraries.has(name))){
      failures.push(file+' unexpected global '+name);
    }
  }
}
assert.deepEqual(failures,[]);
console.log(owners.size+' declarations, '+references.size+' files, acyclic dependencies');
