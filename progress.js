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
  rain:{id:'umbrella',label:'rain chance',values:[0,1.5,2,3],format:n=>(n || 1)+'x'}
};

function hatBonus(player,key) {
  const {id,values}=hatBonuses[key];
  if (player.wearing!==id) return 0;
  const tier=hatTier(player,id);
  return values[player.hatLevels?.[key] ?? tier];
}

function selectHatLevel(player,key,level) {
  const bonus=hatBonuses[key];
  if (!bonus || player.wearing!==bonus.id) return false;
  const tier=hatTier(player,bonus.id);
  if (!tier || !Number.isInteger(level) || level<0 || level>tier) return false;
  player.hatLevels[key]=level;
}

const hats=[
  {id:'fisher',name:"Fisher’s hat",price:10},
  {id:'robin',name:'Robin Hood hat',price:2000},
  {id:'propeller',name:'Propeller hat',price:10000,unlock:'cloud'},
  {id:'halo',name:'Halo',price:20000,unlock:'flying'},
  {id:'umbrella',name:'Umbrella hat',price:30000,unlock:'rain'}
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
  // Preserve discoveries from other versions without including them in this pond.
  const peak={...saved?.peak};
  for (const kind of fishKinds) {
    const best=saved?.peak?.[kind];
    peak[kind]=Number.isSafeInteger(best) ? Math.max(counts[kind],best) : counts[kind];
  }
  const owned=hats.map(hat=>hat.id).filter(id=>Array.isArray(saved?.owned) && saved.owned.includes(id));
  counts.player={
    peak,owned,wearing:owned.includes(saved?.wearing) ? saved.wearing : null,hatLevels:{},
    pauseUnlocked:saved?.pauseUnlocked===true || peak.golden>=settings.pauseGoldenThreshold,
    basketUnlocked:saved?.basketUnlocked===true || peak.rain>=settings.basketRainThreshold,
    questVersion:2,
    money:Number.isSafeInteger(saved?.money) && saved.money>=0 ? saved.money : 0,
    shopSeen:saved?.shopSeen===true,seenHats:[],seenEffects:{},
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
  if (saved?.questVersion!==2) {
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
  for (const [key,{id}] of Object.entries(hatBonuses)) {
    const level=saved?.hatLevels?.[key];
    const tier=hatTier(counts.player,id);
    if (Number.isInteger(level) && level>=0 && level<tier) counts.player.hatLevels[key]=level;
    // Existing saves have no pending notifications for previously unlocked effects.
    const seen=saved?.seenEffects ? saved.seenEffects[key] : tier;
    if (Number.isInteger(seen) && seen>0 && tier) counts.player.seenEffects[key]=Math.min(tier,seen);
  }
  return counts;
}

// Re-evaluate the rarest fish in the current inventory at the start of each sale.
function saleBreakdown(counts) {
  const rarest=fishKinds.findLast(kind=>counts[kind]>0);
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

function addCatch(counts,kind,zone,byHand=true,inStorm=false) {
  counts[kind]++;
  const player=counts.player;
  const quest=hatQuests[player.wearing];
  if (!quest) return;
  const step=quest.steps[hatTier(player,player.wearing)];
  if (!step) return;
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
  for (const kind of ['rainbow','cloud','flying','rain']) {
    player.peak[kind]=Math.max(counts[kind],Math.min(1,player.peak[kind]));
  }
  player.shopSeen=false;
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

function readProgress() {
  if (!storageAvailable) return withPlayer({...sessionProgress});
  let raw;
  try {
    raw = localStorage.getItem(progressKey);
  } catch {
    storageAvailable = false;
    return withPlayer({...sessionProgress});
  }
  try {
    const counts = JSON.parse(raw);
    if (counts && typeof counts==='object') {
      for (const kind of ['flying','rain','lightning']) {
        if (!Object.hasOwn(counts,kind)) counts[kind]=0;
      }
    }
    if (validProgress(counts)) return withPlayer(counts);
  } catch { /* A damaged save starts a fresh game. */ }
  return withPlayer({...emptyProgress});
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
    const counts = readProgress();
    if (edit(counts)===false) {
      applyProgress(counts);
      afterChange?.(false);
      return;
    }
    if (!validProgress(counts)) return;
    applyProgress(counts);
    if (storageAvailable) {
      try {
        localStorage.setItem(progressKey,JSON.stringify(counts));
      } catch { storageAvailable = false; }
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
