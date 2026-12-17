// Run with node tests/saves.cjs from the repository root.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const current=fs.readFileSync('progress.js','utf8');
const key='fish-pond:v1:/fish-pond/';
function pond(raw,src=current,url='https://example.org/fish-pond/') {
  const notice={hidden:true};
  const state={raw,notice,writes:0};
  const window={addEventListener(type,fn){state[type]=fn;}};
  window.parent=window;
  const context=vm.createContext({
    window,URL,URLSearchParams,location:new URL(url),navigator:{},
    document:{getElementById(){return notice;}},
    settings:{pauseGoldenThreshold:5,basketRainThreshold:5},debugPanel:{open:false},
    refreshSwellTiming(){},renderCounters(){},
    localStorage:{
      getItem(k){assert.equal(k,key);return state.raw;},
      setItem(k,v){
        assert.equal(k,key);
        if (state.full) throw Error('Quota');
        state.raw=v;
        state.writes++;
      }
    }
  });
  state.run=code=>vm.runInContext(code,context);
  state.run(src);
  state.run('applyProgress(readProgress())');
  state.catchFish=()=>state.run('changeProgress(c=>addCatch(c,"normal",{}))');
  state.view=()=>JSON.parse(state.run('JSON.stringify(sessionProgress)'));
  return state;
}
const first={normal:123,golden:6,rainbow:7,cloud:9};
const weather={...first,rain:12,flying:3,lightning:2};
const hats={...weather,player:{money:456,owned:['fisher'],wearing:'fisher',
  questVersion:2,fisherCatches:21,peak:{flying:24},extra:99}};
const rod={...hats,player:{...hats.player,wearing:null},wearing:'rod',
  hats:{rod:{owned:true,progress:3},future:{owned:true}},futureFish:72};
for (const record of [first,weather,hats,rod]) {
  const p=pond(JSON.stringify(record));
  assert.equal(p.writes,0);
  p.catchFish();
  p.catchFish();
  const next=pond(p.raw).view();
  assert.equal(next.normal,125);
  assert.equal(next.rain,record.rain??0);
  assert.equal(next.player.money,record.player?.money??0);
  if (record.player) {
    assert.equal(next.player.peak.flying,24);
    assert.ok(next.player.owned.includes('fisher'));
    assert.equal(JSON.parse(p.raw).player.extra,99);
  }
  if (record===hats) assert.equal(next.player.fisherCatches,23);
  if (record===rod) {
    assert.equal(next.player.wearing,'rod');
    assert.equal(JSON.parse(p.raw).futureFish,72);
    assert.ok(JSON.parse(p.raw).hats.future.owned);
  }
}
for (const raw of ['{broken','{}',JSON.stringify({...first,normal:-1}),
    JSON.stringify({...first,saveFormat:99}),JSON.stringify({...first,player:[]})]) {
  const p=pond(raw);
  p.catchFish();
  assert.equal(p.raw,raw);
  assert.equal(p.writes,0);
  assert.equal(p.notice.hidden,false);
}
for (const notify of [true,false]) {
  const p=pond(JSON.stringify(hats));
  p.raw=null;
  if (notify) p.storage({key:null});
  p.catchFish();
  assert.equal(p.view().normal,124);
  assert.equal(p.raw,null);
  assert.equal(p.notice.hidden,false);
}
const fresh=pond(null);
fresh.catchFish();
fresh.catchFish();
assert.equal(pond(fresh.raw).view().normal,2);
assert.ok(fresh.notice.hidden);
const full=pond(JSON.stringify(first));
full.full=true;
full.catchFish();
assert.equal(full.view().normal,124);
assert.equal(full.raw,JSON.stringify(first));
assert.equal(full.notice.hidden,false);
const preview=pond(null,current,'https://example.org/fish-pond/?playtest=ticks');
preview.catchFish();
assert.equal(preview.writes,0);
assert.ok(preview.notice.hidden);
// Simulate a future serializer accidentally dropping currency during migration.
const broken=current.replace('next.saveFormat=saveFormat;', 'next.player.money=0; next.saveFormat=saveFormat;');
assert.notEqual(broken,current);
const migration=pond(JSON.stringify(hats),broken);
migration.catchFish();
assert.equal(migration.raw,JSON.stringify(hats));
assert.equal(migration.notice.hidden,false);
// An older tab can still change the live counts after migration.
const tabs=pond(JSON.stringify(hats));
tabs.catchFish();
tabs.raw=JSON.stringify({...JSON.parse(tabs.raw),normal:200});
tabs.catchFish();
assert.equal(pond(tabs.raw).view().normal,201);
console.log('Save tests passed');
