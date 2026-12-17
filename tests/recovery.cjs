// Run from the repository root with node tests/recovery.cjs
const vm=require('node:vm');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const html=fs.readFileSync('diagnostics.html','utf8');
const script=html.split('<script>')[1].split('</script>')[0];
const key='fish-pond:v1:/fish-pond/';
const raw=JSON.stringify({normal:100,golden:10,rainbow:4,cloud:1,player:{money:50}});
const old=JSON.stringify({normal:500,golden:3,rainbow:5,cloud:10});
const corrupt='{"normal":';
const damaged=JSON.stringify({normal:'120',golden:7,rainbow:8,player:{money:'5'},unknown:45});
function page(initial,standalone=false) {
  const data=new Map(Object.entries(initial)), writes=[];
  const storage={
    get length(){return data.size;},
    key:i=>[...data.keys()][i],
    getItem:k=>data.get(k)??null,
    setItem(k,v){writes.push(k);data.set(k,v);}
  };
  // Minimal UI to exercise the actual page's event handlers.
  function node(){
    return {children:[],value:'',hidden:false,append(n){this.children.push(n);},
      add(opt){if(!this.children.length)this.value=opt.value;this.append(opt);},
      replaceChildren(...items){this.children=items;},insertRow:node,insertCell:node};
  }
  const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]));
  const window={addEventListener(){}};
  window.parent=window;
  const ctx=vm.createContext({window,URL,URLSearchParams,navigator:{standalone},
    location:new URL('https://example.org/fish-pond/diagnostics.html'),
    localStorage:storage,document:{getElementById:k=>elements[k],createElement:node},
    Option:function(label,value){this.label=label;this.value=value;},confirm:()=>true});
  const run=code=>vm.runInContext(code,ctx);
  for(const file of ['balance.js','progress.js'])run(fs.readFileSync(file,'utf8'));
  run(script);
  assert.equal(writes.length,0);
  return {run,data,writes,storage,ctx,ui:elements};
}
(async()=>{
  // The browser and Home Screen app have separate localStorage areas.
  const releaseKey='fish-pond:previous:'+key;
  const source=JSON.stringify({...JSON.parse(raw),meta:{saveId:'pond-5',gameVersion:2026121701}});
  const browser=page({[key]:source,[releaseKey]:old});
  assert.equal(browser.ui.context.textContent,'Browser');
  assert.equal(browser.ui.source.children[1].label,'Previous release');
  let copy;
  browser.ctx.navigator.clipboard={writeText:v=>{copy=v;}};
  await browser.ui.copy.onclick();
  const app=page({},true);
  assert.equal(app.ui.context.textContent,'Home Screen app');
  app.ui.paste.value=copy;
  app.ui.inspect.onclick();
  assert.match(app.ui.metadata.textContent,/pond-5/);
  assert.equal(app.writes.length,0);
  await app.ui.review.onclick();
  assert.equal(app.data.get(key),source);
  assert.equal(app.data.size,1);
  assert.equal(browser.writes.length,0);
  const fileApp=page({[key]:old},true);
  fileApp.ui.file.files=[{text:async()=>source}];
  await fileApp.ui.file.onchange();
  fileApp.ui.inspect.onclick();
  await fileApp.ui.review.onclick();
  assert.equal(fileApp.data.get(key),source);
  assert.equal(fileApp.data.get(fileApp.writes[0]),old);
  const p=page({[key]:raw,unrelated:'private','fish-pond:v1:/older/':old});
  assert.equal(p.ui.source.children.length,2);
  assert.equal(p.run('candidate'),raw);
  assert.equal(p.ui.apply.hidden,true);
  p.ui.source.value='fish-pond:v1:/older/';
  p.ui.source.onchange();
  assert.equal(p.run('candidate'),old);
  p.ctx.confirm=()=>false;
  await p.ui.review.onclick();
  assert.equal(p.writes.length,0);
  p.ctx.confirm=()=>true;
  p.ctx.navigator.locks={request:(name,fn)=>{assert.equal(name,key);return fn();}};
  await p.ui.review.onclick();
  const backup=p.writes[0];
  assert.ok(backup.startsWith('fish-pond:backup:'));
  assert.equal(p.data.get(backup),raw);
  assert.equal(p.data.get(key),old);
  assert.equal(p.data.get('unrelated'),'private');
  p.ui.source.value=backup;
  p.ui.source.onchange();
  await new Promise(resolve=>setTimeout(resolve,3));
  await p.ui.review.onclick();
  assert.equal(p.data.get(key),raw);
  const broken=page({[key]:damaged});
  const fields=broken.ui.fixes.children;
  assert.equal(broken.run('candidate'),null);
  fields.at(-1).onclick();
  assert.equal(broken.run('candidate'),null);
  fields[1].children[0].value='9';
  fields.at(-1).onclick();
  assert.equal(broken.writes.length,0);
  await broken.ui.review.onclick();
  assert.deepEqual(JSON.parse(broken.data.get(key)),{normal:120,golden:7,rainbow:8,cloud:9,player:{money:5},unknown:45});
  assert.equal(broken.data.get(broken.writes[0]),damaged);
  for(const invalid of [corrupt,'{}','null','{"saveFormat":99,"normal":1,"golden":2}']){
    const q=page({[key]:invalid});
    assert.equal(q.run('candidate'),null);
    assert.equal(q.ui.raw.value,invalid);
    q.ui.paste.value=old;
    q.ui.inspect.onclick();
    await q.ui.review.onclick();
    assert.equal(q.data.get(q.writes[0]),invalid);
    assert.equal(q.data.get(key),old);
  }
  for(const failure of ['full','badBackup','changed','sourceChanged','writeFailed']){
    const other='fish-pond:v1:/other/';
    const q=page({[key]:raw,[other]:old});
    q.ui.source.value=other;
    q.ui.source.onchange();
    if(failure==='changed') q.data.set(key,damaged);
    if(failure==='sourceChanged') q.data.set(other,damaged);
    if(failure==='full') q.storage.setItem=()=>{throw Error('Quota');};
    if(failure==='badBackup') q.storage.setItem=(k,v)=>q.data.set(k,'bad');
    if(failure==='writeFailed') q.storage.setItem=(k,v)=>{if(k===key)throw Error('Quota');q.data.set(k,v);};
    await q.ui.review.onclick();
    assert.equal(q.data.get(key),failure==='changed'?damaged:raw);
    assert.ok(q.ui.problem.textContent);
  }
  const fresh=page({});
  fresh.ui.paste.value=old;
  fresh.ui.inspect.onclick();
  await fresh.ui.review.onclick();
  assert.deepEqual(fresh.writes,[key]);
  assert.equal(fresh.data.get(key),old);
  console.log('Recovery checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
