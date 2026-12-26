// Build a clean, named checkout and attest the exact loopback payload.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {summarizeBuild} from '../build-size-report.mjs';

const [checkout,revision,out]=process.argv.slice(2);
const git=(...args)=>execFileSync('git',args,{cwd:checkout,encoding:'utf8'}).trim();
function verify(){
  if(!/^[0-9a-f]{40}$/.test(revision)||git('rev-parse','HEAD')!==revision||git('status','--porcelain'))
    throw Error('Expected a clean checkout of '+revision);
}
verify();
execFileSync('npm',['run','build','--','--base=./'],{cwd:checkout,stdio:'inherit'});
verify();
const root=resolve(checkout,'dist'),sum=summarizeBuild(root);
const files=[],groups={},copies=new Map(),hash=createHash('sha256');
function collect(dir){
  for(const ent of readdirSync(join(root,dir),{withFileTypes:true})){
    const name=dir+ent.name;
    if(ent.isDirectory())collect(name+'/');else if(ent.isFile())files.push(name);
    else throw Error('Unexpected build entry');
  }
}
collect('');
const sizes=[];
for(const path of files.sort()){
  const bytes=readFileSync(join(root,path)),digest=createHash('sha256').update(bytes).digest('hex');
  hash.update(path+'\0'+digest+'\n');
  if(!copies.has(digest))copies.set(digest,[]);
  copies.get(digest).push(path);
  const group=path.includes('/')?path.split('/')[0]:'root';
  groups[group]=(groups[group]??0)+bytes.length;
  if(!/\.(css|js)$/.test(path))sizes.push({path,bytes:bytes.length});
}
const preloads={};
for(const page of ['index.html','nyc.html']){
  const html=readFileSync(join(root,page),'utf8');
  preloads[page]=[...html.matchAll(/<link rel="(?:module)?preload"[^>]*href="([^"]+)"/g)].map(m=>m[1]);
}
const audit={revision,tree:git('rev-parse','HEAD^{tree}'),sha256:hash.digest('hex'),node:process.version,
  count:files.length,totalBytes:Object.values(groups).reduce((a,b)=>a+b,0),groups,preloads,
  duplicates:[...copies.values()].filter(a=>a.length>1),totals:sum.totals,largestCode:sum.files.slice(0,6),
  largestAssets:sizes.sort((a,b)=>b.bytes-a.bytes).slice(0,10),
  suspect:files.filter(x=>/^(offline|scripts|tests|docs)\/|\.(geojson|shp|gpkg|map)$/.test(x))};
writeFileSync(out,JSON.stringify(audit,null,2)+'\n');
