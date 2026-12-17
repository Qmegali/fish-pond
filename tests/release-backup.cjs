// Run with node tests/release-backup.cjs from the repository root.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const game=fs.readFileSync('progress.js','utf8');
const key='fish-pond:v1:/fish-pond/';
const backup='fish-pond:previous:'+key;
const legacy='{"normal":50, "golden":10,"rainbow":8,"cloud":2,"player":{"money":75,"owned":["fisher"]}}';
function pond(initial={},script=game) {
  const data=new Map(Object.entries(initial));
  const writes=[];
  const window={addEventListener(){}};
  window.parent=window;
  const storage={
    getItem:k=>data.get(k)??null,
    setItem(k,v){writes.push(k);data.set(k,v);}
  };
  const ctx=vm.createContext({URL,URLSearchParams,window,navigator:{},crypto:require('node:crypto'),
    location:new URL('https://example.org/fish-pond/'),settings:{},localStorage:storage,
    refreshSwellTiming(){},renderCounters(){}});
  const run=code=>vm.runInContext(code,ctx);
  run(script);
  run('applyProgress(readProgress())');
  assert.deepEqual(writes,[]);
  return {run,writes,data,storage,read:()=>JSON.parse(data.get(key)),catchOne:()=>run('changeProgress(c=>addCatch(c,"normal",{}))')};
}
const first=pond();
first.catchOne();
const meta=first.read().meta;
assert.ok(meta.saveId && meta.createdAt>0 && meta.createdAt===meta.lastSavedAt);
assert.deepEqual(first.writes,[key]);
const release=meta.gameVersion;
const upgrade=pond({[key]:legacy});
upgrade.run('changeProgress(()=>false)');
assert.deepEqual(upgrade.writes,[]);
upgrade.catchOne();
assert.deepEqual(upgrade.writes,[key,backup]);
assert.equal(upgrade.data.get(backup),legacy);
assert.equal(upgrade.read().meta.createdAt,undefined);
assert.equal(upgrade.read().player.money,75);
const id=upgrade.read().meta.saveId;
for(let i=0;i<100;i++) upgrade.catchOne();
assert.equal(upgrade.writes.length,102);
assert.equal(upgrade.read().normal,151);
assert.equal(upgrade.read().meta.saveId,id);
assert.equal(upgrade.data.get(backup),legacy);
// A later release rotates the same slot. A cached tab cannot rotate it back.
const newer=pond(Object.fromEntries(upgrade.data),game.replace('const pondRelease='+release,'const pondRelease='+(release+1)));
newer.catchOne();
assert.equal(newer.data.get(backup),upgrade.data.get(key));
assert.equal(newer.data.size,2);
const cached=pond(Object.fromEntries(newer.data));
cached.catchOne();
assert.equal(cached.read().meta.gameVersion,release+1);
assert.deepEqual(cached.writes,[key]);
const imported=pond({[key]:legacy,[backup]:newer.data.get(backup)});
imported.catchOne();
assert.deepEqual(imported.writes,[key]);
for (const raw of ['{broken','{}']) {
  const bad=pond({[key]:raw,[backup]:legacy});
  bad.catchOne();
  assert.deepEqual(bad.writes,[]);
}
const missing=pond({[backup]:legacy});
missing.catchOne();
assert.deepEqual(missing.writes,[key]);
assert.equal(missing.data.get(backup),legacy);
const quota=pond({[key]:legacy});
const write=quota.storage.setItem;
quota.storage.setItem=(k,v)=>{if(k===backup)throw Error('Quota');write(k,v);};
quota.catchOne();
quota.catchOne();
assert.equal(quota.read().normal,52);
assert.equal(quota.run('storageAvailable'),true);
const tight=pond({[key]:legacy});
const set=tight.storage.setItem;
tight.storage.setItem=(k,v)=>{if(JSON.parse(v).meta)throw Error('Quota');set(k,v);};
tight.catchOne();
assert.equal(tight.read().normal,51);
assert.deepEqual(tight.writes,[key]);
const full=pond({[key]:legacy,[backup]:first.data.get(key)});
full.storage.setItem=()=>{throw Error('Quota');};
full.catchOne();
assert.equal(full.data.get(backup),first.data.get(key));
assert.equal(full.data.get(key),legacy);
console.log('Release backup checks passed');
