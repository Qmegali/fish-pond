// A GitHub Pages account can have several games on the same origin.
const progressKey = 'fish-pond:v1:' + new URL('.',location.href).pathname;
const emptyProgress = Object.freeze({normal:0,golden:0,rainbow:0,cloud:0,flying:0,rain:0,lightning:0});
// Rarity follows the inventory order, independent of the configured prices.
const fishKinds=Object.keys(emptyProgress);
// Save cumulative catches so the first unlock carries over from older saves.
// Upgrade goals count new catches after the first unlock.
const hatQuests={
  fisher:{counter:'fisherCatches',reveal:10,steps:[{goal:100},{goal:5000}]},
  robin:{counter:'robinCatches',reveal:1,steps:[
    {goal:10,kind:'golden'},
    {goal:50,streak:true,task:'Catch 50 fish in a row without missing any'}
  ]},
  propeller:{counter:'propellerCatches',reveal:5,steps:[
    {goal:50,zone:'peak'},
    {goal:25,kind:'rainbow',zone:'peak'},
    {goal:100,kind:'cloud',zone:'cloudPeak'}
  ]},
  halo:{counter:'haloCatches',reveal:1,steps:[
    {goal:10,kind:'golden',zone:'escape'},
    {goal:25,kind:'rainbow',zone:'escape'},
    {goal:100,kind:'flying',zone:'escape'}
  ]},
  umbrella:{counter:'umbrellaProgress',reveal:1,steps:[
    {goal:1,storm:'nonRain',task:'Catch every non-rain fish in a single rainstorm without catching any rain fish'},
    {goal:100,kind:'rain',byHand:true,task:'Catch 100 rain fish with your bare hands'},
    {goal:1,storm:'rain',task:'Catch every rain fish in a single rainstorm'}
  ]},
  rod:{counter:'rodProgress',reveal:5,steps:[
    {goal:50,withinMs:200,task:'Catch 50 fish just after they appear',debug:'Quick catches'},
    {goal:10,perStrike:3,task:'Catch 3 lightning fish in a single strike 10 times',debug:'Strikes with 3 catches'},
    {goal:20,basketStrike:true,task:'Have the basket struck by lightning 20 times',debug:'Basket strikes'},
    {goal:1,perStrike:'all',task:'Catch every lightning fish in a single strike',debug:'Perfect strikes'}
  ]}
};
for (const quest of Object.values(hatQuests)) {
  quest.total=0;
  for (const step of quest.steps) {
    step.start=quest.total;
    quest.total+=step.goal;
  }
}

function hatTier(player,id) {
  const {counter,steps}=hatQuests[id];
  const n=player[counter] ?? 0;
  let tier=0;
  while (tier<steps.length && n>=steps[tier].start+steps[tier].goal) tier++;
  return tier;
}

const hatBonuses={
  spawn:{id:'fisher',label:'fish spawn rate',values:[0,10,20],format:n=>'+'+n+'%'},
  margin:{id:'robin',label:'fish hitbox size',values:[0,2,4],format:n=>'+'+n+' px'},
  speed:{id:'robin',label:'fish speed',values:[0,5,10],format:n=>'-'+n+'%'},
  cloud:{id:'propeller',label:'cloud fish spawn rate',values:[0,1.25,1.5,2],format:n=>(n || 1)+'x'},
  flying:{id:'halo',label:'flying fish spawn rate',values:[0,1.25,1.5,2],format:n=>(n || 1)+'x'},
  rain:{id:'umbrella',label:'rain chance',values:[0,1.5,2,3],format:n=>(n || 1)+'x'},
  storm:{id:'rod',label:'storm chance',tiers:[0,1,2,4],values:[0,1.25,1.5,2],format:n=>(n || 1)+'x'},
  thunder:{id:'rod',label:'thunderstorm chance',tiers:[0,1,2],values:[0,1.5,2],format:n=>(n || 1)+'x'},
  electrify:{id:'rod',label:'basket electrify chance',tiers:[0,3],values:[0,25],format:n=>(n || settings.basketElectrifyChance)+'%'},
  frequency:{id:'rod',label:'lightning strike frequency',tiers:[0,4],values:[0,2],format:n=>(n || 1)+'x'}
};

// Some quests upgrade only a subset of a hat's effects. Seen and selected
// levels refer to options in that effect's own dropdown.
function unlockedHatLevel(player,key) {
  const {id,tiers}=hatBonuses[key];
  const tier=hatTier(player,id);
  if (!tiers) return tier;
  let level=0;
  while (level+1<tiers.length && tiers[level+1]<=tier) level++;
  return level;
}

function hatBonus(player,key) {
  const {id,values}=hatBonuses[key];
  if (player.wearing!==id) return 0;
  return values[player.hatLevels?.[key] ?? unlockedHatLevel(player,key)];
}

function selectHatLevel(player,key,level) {
  const bonus=hatBonuses[key];
  if (!bonus || player.wearing!==bonus.id) return false;
  const tier=unlockedHatLevel(player,key);
  if (!tier || !Number.isInteger(level) || level<0 || level>tier) return false;
  player.hatLevels[key]=level;
}

const hats=[
  {id:'fisher',name:"Fisher’s hat",price:10},
  {id:'robin',name:'Robin Hood hat',price:2000},
  {id:'propeller',name:'Propeller hat',price:10000,unlock:'cloud'},
  {id:'halo',name:'Halo',price:15000,unlock:'flying'},
  {id:'umbrella',name:'Umbrella hat',price:20000,unlock:'rain'},
  {id:'rod',name:'Lightning rod hat',price:25000,unlock:'lightning'}
];
let sessionProgress = {...emptyProgress};
const effectDemo=window.parent!==window && new URLSearchParams(location.search).has('effect-preview');
// Existing playtest bookmarks also stay isolated from saved progress.
const progressionPlaytest=!effectDemo && ['progression','ticks'].includes(new URLSearchParams(location.search).get('playtest'));
let storageAvailable = !effectDemo && !progressionPlaytest;

function validProgress(counts) {
  if (!counts || typeof counts !== 'object') return false;
  const values = fishKinds.map(key=>counts[key]);
  return values.every(n=>Number.isSafeInteger(n) && n>=0)
    && Number.isSafeInteger(values.reduce((a,b)=>a+b,0));
}

// Keep the original count fields for old saves and live pond progression.
// Use saved peaks to recover unlocks from before the permanent flags existed.
function withPlayer(counts) {
  const saved=counts.player;
  const peak={};
  for (const kind of fishKinds) {
    const best=saved?.peak?.[kind];
    peak[kind]=Number.isSafeInteger(best) ? Math.max(counts[kind],best) : counts[kind];
  }
  const owned=hats.map(hat=>hat.id).filter(id=>Array.isArray(saved?.owned) && saved.owned.includes(id));
  counts.player={
    peak,owned,wearing:owned.includes(saved?.wearing) ? saved.wearing : null,hatLevels:{},
    pauseUnlocked:saved?.pauseUnlocked===true || peak.golden>=settings.pauseGoldenThreshold,
    basketUnlocked:saved?.basketUnlocked===true || peak.rain>=settings.basketRainThreshold,
    questVersion:Number.isSafeInteger(saved?.questVersion) && saved.questVersion>2 ? saved.questVersion : 2,
    money:Number.isSafeInteger(saved?.money) && saved.money>=0 ? saved.money : 0,
    sellSeen:saved?.sellSeen===true,shopSeen:saved?.shopSeen===true,gallerySeen:saved?.gallerySeen===true,
    seenHats:[],seenEffects:{},
    umbrellaStarted:owned.includes('umbrella') && saved?.umbrellaStarted===true
  };
  for (const hat of hats) {
    if (hatUnlocked(counts.player,hat) && (owned.includes(hat.id) ||
        (Array.isArray(saved?.seenHats) ? saved.seenHats.includes(hat.id) : saved?.shopSeen))) {
      counts.player.seenHats.push(hat.id);
    }
  }
  for (const [id,{counter,total}] of Object.entries(hatQuests)) {
    const n=saved?.[counter];
    counts.player[counter]=owned.includes(id) && Number.isSafeInteger(n)
      ? Math.max(0,Math.min(total,n)) : 0;
  }
  if ((saved?.questVersion ?? 0)<2) {
    // Preserve unlocked tiers and cloud progress when the rainbow goal grows.
    const propeller=hatQuests.propeller;
    if (counts.player.propellerCatches>=60) {
      const cloudCatches=counts.player.propellerCatches-60;
      counts.player.propellerCatches=Math.min(propeller.total,propeller.steps[2].start+cloudCatches);
    }
    // The old golden-fish total did not track consecutive catches.
    resetRobinStreak(counts.player);
  }
  // Unlocked upgrades default to full strength. Only remember explicit downgrades.
  for (const key of Object.keys(hatBonuses)) {
    const level=saved?.hatLevels?.[key];
    const tier=unlockedHatLevel(counts.player,key);
    if (Number.isInteger(level) && level>=0 && level<tier) counts.player.hatLevels[key]=level;
    // Existing saves have no pending notifications for previously unlocked effects.
    const seen=saved?.seenEffects ? saved.seenEffects[key] : tier;
    if (Number.isInteger(seen) && seen>0 && tier) counts.player.seenEffects[key]=Math.min(tier,seen);
  }
  return counts;
}

function rarestFish(counts) {
  for (let i=fishKinds.length-1;i>=0;i--) {
    if (counts[fishKinds[i]]>0) return fishKinds[i];
  }
}

// Re-evaluate the rarest fish in the current inventory at the start of each sale.
function saleBreakdown(counts) {
  const rarest=rarestFish(counts);
  const minimums=settings.partialSales ? settings.saleMinimums[rarest] : null;
  const keep={},sell={};
  let kept=0,total=0;
  for (const kind of fishKinds) {
    keep[kind]=Math.min(counts[kind],minimums?.[kind] ?? 0);
    sell[kind]=counts[kind]-keep[kind];
    kept+=keep[kind];
    total+=sell[kind]*settings.fishPrices[kind];
  }
  return {rarest,keep,sell,kept,total};
}

function sellFish(counts,quote) {
  // Don't sell a different inventory if another tab changed it during confirmation.
  const {total,keep,sell}=saleBreakdown(counts);
  if (fishKinds.some(kind=>keep[kind]!==quote.keep[kind] || sell[kind]!==quote.sell[kind])) return false;
  if (!total || total!==quote.total || !Number.isSafeInteger(counts.player.money+total)) return false;
  counts.player.money+=total;
  Object.assign(counts,keep);
}

function addCatch(counts,kind,details,hand=true,storm=false) {
  // A cached December 14 game.js passes the zone (often null) and two flags.
  if (!details || typeof details!=='object') details={zone:details,byHand:hand,inStorm:storm};
  const {zone,byHand=true,inStorm=false,appearanceAge,bolt}=details;
  counts[kind]++;
  const player=counts.player;
  const quest=hatQuests[player.wearing];
  if (!quest) return;
  const step=quest.steps[hatTier(player,player.wearing)];
  if (!step || step.basketStrike) return;
  if (step.withinMs && !(appearanceAge>=0 && appearanceAge<=step.withinMs)) return;
  if (step.perStrike) {
    if (kind!=='lightning' || !bolt) return;
    // The tally belongs to this bolt only, even if saves are waiting on a lock.
    const target=step.perStrike==='all' ? bolt.total : step.perStrike;
    if (++bolt.caught!==target) return;
  }
  if (step.storm) {
    if (step.storm==='nonRain' && inStorm && kind!=='rain') player.umbrellaStarted=true;
    return;
  }
  if (step.byHand && !byHand) return;
  if ((!step.kind || step.kind===kind) && (!step.zone || step.zone===zone)) player[quest.counter]++;
}

function eatFish(counts,kind) {
  if (!counts[kind] || counts.player.peak.flying<5) return false;
  counts[kind]--;
}

function resetRobinStreak(player) {
  const step=hatQuests.robin.steps[hatTier(player,'robin')];
  if (!step?.streak || player.robinCatches===step.start) return false;
  player.robinCatches=step.start;
  return true;
}

function menuUnlocked(player) {
  return player.peak.rainbow>=5;
}

function hatUnlocked(player,hat) {
  return menuUnlocked(player) && (!hat.unlock || player.peak[hat.unlock]>=5);
}

// Debug ownership changes leave money and menu unlocks alone.
function setDebugHatStage(player,id,tier) {
  const quest=hatQuests[id];
  if (id==='umbrella') player.umbrellaStarted=false;
  if (tier===-1) {
    player.owned=player.owned.filter(owned=>owned!==id);
    if (player.wearing===id) player.wearing=null;
    // withPlayer clears the removed hat's quest and preferences on save.
    return;
  }
  if (!player.owned.includes(id)) player.owned.push(id);
  if (quest) player[quest.counter]=quest.steps[tier]?.start ?? quest.total;
}

function buyAllHats(counts) {
  counts.player.owned=hats.map(hat=>hat.id);
}

function resetHatPurchases(counts) {
  counts.player.owned=[];
  counts.player.wearing=null;
  counts.player.hatLevels={};
  counts.player.seenEffects={};
  counts.player.umbrellaStarted=false;
  for (const {counter} of Object.values(hatQuests)) counts.player[counter]=0;
}

function resetMenuUnlocks(counts) {
  const player=counts.player;
  // A single prior catch keeps the gallery entry without retaining a five-fish unlock.
  for (const kind of ['rainbow','cloud','flying','rain','lightning']) {
    player.peak[kind]=Math.max(counts[kind],Math.min(1,player.peak[kind]));
  }
  player.sellSeen=player.shopSeen=player.gallerySeen=false;
  player.seenHats=[];
  const worn=hats.find(hat=>hat.id===player.wearing);
  if (worn && !hatUnlocked(player,worn)) removeHat(player,worn);
}

function removeHat(player,hat) {
  if (player.wearing!==hat.id) return false;
  if (hat.id==='robin') resetRobinStreak(player);
  player.wearing=null;
}

function selectHat(player,hat,wear) {
  if (!hatUnlocked(player,hat)) return false;
  if (wear) {
    if (!player.owned.includes(hat.id)) return false;
    if (player.wearing==='robin' && hat.id!=='robin') resetRobinStreak(player);
    player.wearing=hat.id;
  } else {
    if (player.owned.includes(hat.id) || player.money<hat.price) return false;
    player.money-=hat.price;
    player.owned.push(hat.id);
  }
}

// Every shipped save has the original four counters. Later fish start at zero.
const originalCounters=['normal','golden','rainbow','cloud'];
// December 14 tabs rebuild player from these five hats and six effects.
// Freeze that contract. New hats and effects are stored by ID outside player.
const legacyHats=new Set(['fisher','robin','propeller','halo','umbrella']);
const legacyEffects=new Set(['spawn','margin','speed','cloud','flying','rain']);
const knownHats=new Set(hats.map(hat=>hat.id));
const effectKeys=Object.keys(hatBonuses);

// Never write object properties into an array. JSON would drop them silently.
function isSaveMap(value) {
  return value!==null && typeof value==='object' && !Array.isArray(value);
}

function validHatData(entry) {
  return entry===undefined || (isSaveMap(entry) &&
    (entry.hatLevels===undefined || isSaveMap(entry.hatLevels)) &&
    (entry.seenEffects===undefined || isSaveMap(entry.seenEffects)));
}

function prepareRecord(record) {
  if (!isSaveMap(record) || !originalCounters.every(kind=>kind in record)) return false;
  if (!validHatData(record.player)) return false;
  if (record.hats!==undefined && !isSaveMap(record.hats)) return false;
  for (const kind of fishKinds) {
    if (!(kind in record)) record[kind]=emptyProgress[kind];
  }
  // Import the local pre-release preview once. It was never a published format.
  if (record.rodHat && !record.hats?.rod) {
    (record.hats??={}).rod=record.rodHat;
    if (record.rodHat.wearing) record.wearing='rod';
    delete record.hats.rod.wearing;
    delete record.rodHat;
  }
  return validProgress(record) && hats.every(({id})=>validHatData(record.hats?.[id]));
}

function loadRecord(record) {
  const counts={};
  for (const kind of fishKinds) counts[kind]=record[kind];
  const saved=record.player;
  const player=counts.player={...saved};
  player.sellSeen=record.sellSeen ?? saved?.sellSeen;
  player.gallerySeen=record.gallerySeen ?? saved?.gallerySeen;
  player.wearing=saved?.wearing ?? record.wearing;
  for (const field of ['owned','seenHats']) {
    if (Array.isArray(saved?.[field])) player[field]=[...saved[field]];
  }
  for (const {id} of hats) {
    const entry=record.hats?.[id];
    if (legacyHats.has(id) || !entry) continue;
    if (entry.owned) (player.owned??=[]).push(id);
    if (entry.seen) (player.seenHats??=[]).push(id);
    if (hatQuests[id]) player[hatQuests[id].counter]=entry.progress;
  }
  for (const field of ['hatLevels','seenEffects']) {
    if (saved?.[field]) player[field]={...saved[field]};
    for (const key of effectKeys) {
      if (legacyEffects.has(key)) continue;
      const value=record.hats?.[hatBonuses[key].id]?.[field]?.[key];
      if (value!==undefined) (player[field]??={})[key]=value;
    }
  }
  return withPlayer(counts);
}

// Patch the freshly read record, never the validated gameplay view. An older
// pond must leave unfamiliar items, fields and effect choices alone.
function saveRecord(record,counts) {
  const {player}=counts;
  for (const kind of fishKinds) record[kind]=counts[kind];
  const saved=record.player??={};
  const currentQuests=saved.questVersion>=2;
  for (const key of ['money','shopSeen','pauseUnlocked','basketUnlocked','umbrellaStarted','questVersion']) {
    saved[key]=player[key];
  }
  saved.peak={...saved.peak,...player.peak};
  record.sellSeen=player.sellSeen;
  record.gallerySeen=player.gallerySeen;
  delete saved.sellSeen;
  delete saved.gallerySeen;
  for (const field of ['owned','seenHats']) {
    const unknown=Array.isArray(saved[field]) ? saved[field].filter(id=>!knownHats.has(id)) : [];
    saved[field]=player[field].filter(id=>legacyHats.has(id)).concat(unknown);
  }
  // A hat chosen in an older tab wins. Leave an unknown selection alone
  // until the player explicitly equips something this version understands.
  if (player.wearing || !saved.wearing || knownHats.has(saved.wearing)) {
    saved.wearing=legacyHats.has(player.wearing) ? player.wearing : null;
  }
  if (player.wearing || knownHats.has(record.wearing)) {
    record.wearing=saved.wearing ? null : player.wearing;
  }
  const entries=record.hats??={};
  for (const {id} of hats) {
    const quest=hatQuests[id];
    const legacy=legacyHats.has(id);
    const entry=legacy ? saved : (entries[id]??={});
    if (!legacy) {
      entry.owned=player.owned.includes(id);
      entry.seen=player.seenHats.includes(id);
    }
    if (!quest) continue;
    const key=legacy ? quest.counter : 'progress';
    if (!legacy) delete saved[quest.counter];
    // A later release may have added more tiers to a completed quest.
    if (currentQuests && player[quest.counter]===quest.total && entry[key]>quest.total) continue;
    entry[key]=player[quest.counter];
  }
  for (const field of ['hatLevels','seenEffects']) {
    for (const key of effectKeys) {
      const {id,values}=hatBonuses[key];
      const entry=legacyEffects.has(key) ? saved : (entries[id]??={});
      if (entry!==saved) delete saved[field]?.[key];
      const levels=entry[field]??={};
      if (levels[key]>=values.length && player.owned.includes(id) &&
          (field==='seenEffects' || !(key in player[field]))) continue;
      if (key in player[field]) levels[key]=player[field][key];
      else delete levels[key];
    }
  }
  return record;
}

// All releases through December 15 used an unversioned record. Keep the
// storage key stable. Bump only for incompatible changes and retain readers.
const saveFormat=1;
let sawStoredSave=false;

function pauseSaving(reason) {
  storageAvailable=false;
  const notice=document.getElementById('save-warning');
  if (notice) {
    notice.textContent=reason+' Progress is temporary. Keep this tab open.';
    notice.hidden=false;
  }
}

function decodeSave(raw) {
  const record=JSON.parse(raw);
  if (!isSaveMap(record)) return;
  const version=record.saveFormat;
  if (version!==undefined && version!==saveFormat) return;
  if (!prepareRecord(record)) return;
  return {record,counts:loadRecord(record)};
}

// Verify the first conversion before replacing an older save. Compare the
// gameplay view, since the on-disk fields can move between releases.
function encodeSave(record,counts) {
  const migrating=record.saveFormat!==saveFormat;
  const next=saveRecord(record,counts);
  next.saveFormat=saveFormat;
  const raw=JSON.stringify(next);
  if (migrating) {
    const restored=decodeSave(raw)?.counts;
    if (!restored || fishKinds.some(kind=>restored[kind]!==counts[kind]) ||
        restored.player.money!==counts.player.money ||
        restored.player.wearing!==counts.player.wearing ||
        counts.player.owned.some(id=>!restored.player.owned.includes(id))) {
      throw new Error('Save conversion lost progress');
    }
  }
  return raw;
}

function readSave() {
  if (storageAvailable) {
    let raw;
    try {
      raw=localStorage.getItem(progressKey);
    } catch {
      pauseSaving('Cannot access browser storage.');
    }
    if (storageAvailable) {
      if (raw===null) {
        if (!sawStoredSave) return {record:{},counts:withPlayer({...emptyProgress})};
        // A clear or eviction in another tab must not reset this live pond.
        pauseSaving('The saved pond is missing.');
      } else {
        try {
          const save=decodeSave(raw);
          if (save) {
            sawStoredSave=true;
            return save;
          }
        } catch { /* Leave unreadable data untouched. */ }
        pauseSaving('Cannot read this save.');
      }
    }
  }
  return {counts:withPlayer({...sessionProgress})};
}

function readProgress() {
  return readSave().counts;
}

function applyProgress(counts) {
  sessionProgress = withPlayer(counts);
  goldenScore = counts.golden;
  rainbowScore = counts.rainbow;
  cloudScore = counts.cloud;
  flyingScore = counts.flying;
  score = fishKinds.reduce((sum,kind)=>sum+counts[kind],0);
  refreshSwellTiming();
  renderCounters();
}

function changeProgress(edit, afterChange) {
  function save() {
    const {record,counts}=readSave();
    if (edit(counts)===false) {
      applyProgress(counts);
      afterChange?.(false);
      return;
    }
    if (!validProgress(counts)) return;
    applyProgress(counts);
    if (storageAvailable) {
      try {
        localStorage.setItem(progressKey,encodeSave(record,counts));
        sawStoredSave=true;
      } catch { pauseSaving('Could not save this pond.'); }
    }
    afterChange?.(true);
  }
  // Serialize read-modify-write across tabs, including catches, edits and resets.
  if (storageAvailable && navigator.locks) navigator.locks.request(progressKey,save);
  else save();
}

window.addEventListener('storage',event=>{
  if (storageAvailable && (event.key===progressKey || event.key===null)) {
    applyProgress(readProgress());
    if (debugPanel.open) {
      showCountFields();
      showHatQuests();
      showProgression();
    }
  }
});
