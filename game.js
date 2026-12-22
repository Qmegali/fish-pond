const stage = document.querySelector('main');
// Keep touch holds on controls in the game, leaving menu text and right-clicks alone.
document.addEventListener('contextmenu',event=>{
  if (event.pointerType!=='touch' && event.pointerType!=='pen' && !event.sourceCapabilities?.firesTouchEvents) return;
  if (event.target.closest('main, #menu-close, canvas, svg, img, .fish-window')) event.preventDefault();
});
const basket = createBasket(stage);
const school = document.querySelector('#school');
const count = document.querySelector('#count');
const effects = document.createElement('canvas');
effects.setAttribute('aria-hidden','true');
Object.assign(effects.style, {position:'absolute', inset:'0', width:'100%', height:'100%', pointerEvents:'none'});
stage.insertBefore(effects,school);
const brush = effects.getContext('2d');
// One lazy canvas per occupied gap between ships, at the effect's original resolution.
const depthCanvases=new Map();
let effectFrame=0;
function effectInk(depth,base) {
  if (!ships.size) return base;
  let z=0;
  for (const ship of ships) {
    if (ship.depth<depth) z=Math.max(z,+ship.art.style.zIndex+1);
  }
  if (!z && base===brush) return brush;
  const fine=base===fineInk, key=z+(fine?'f':'p');
  let entry=depthCanvases.get(key);
  if (!entry) {
    const canvas=document.createElement('canvas');
    canvas.className='depth-effects';
    canvas.style.zIndex=z;
    if (fine) canvas.style.imageRendering='auto';
    school.append(canvas);
    entry={ink:canvas.getContext('2d')};
    depthCanvases.set(key,entry);
  }
  const ink=entry.ink;
  if (entry.frame!==effectFrame) {
    entry.frame=effectFrame;
    const canvas=ink.canvas, source=base.canvas;
    if (canvas.width!==source.width || canvas.height!==source.height) {
      canvas.width=source.width; canvas.height=source.height;
    } else {
      ink.resetTransform();
      ink.clearRect(0,0,canvas.width,canvas.height);
    }
    if (fine) ink.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  }
  return ink;
}
const fish = new Set();
let zoneInk=null;
const ripples = [];
const pops = [];
const catchParticles = [];
const cloudPuffLifetime=900;
const cloudPuffMotionFraction=cloudPuffLifetime/1650;
const feathers = [];
// The pond and each gallery window have their own clocks, surfaces and particles.
const pondCatch={
  pirateHats:[],
  pops,catchParticles,feathers,splashes,crackles,brush,fineInk,effects,effectInk,materials,
  get activeTime(){return activeTime;}, get sprite(){return sprite;},
  get width(){return width;}, get height(){return height;},
  get pixel(){return Math.max(2,Math.round(width/pond.width));}
};
const confetti = [];
const rainbowTrail = [];
const rainbowTrailLifetime=1600;
const rainbowColors = ['#ff526d','#ff9a38','#ffe848','#65df73','#40dce8','#6585ff','#cc67fa'];
const trailSparkles = [];
function releaseSettings() {
  const s={swellsEnabled:true,swellSpacingMin:12,swellSpacingMax:25,swellHoldMin:1,swellHoldMax:5,
    swellFade:1,swellSmall:10,swellLarge:20,
    blockStormRainbows:true,postStormRainbow:true,pauseGoldenThreshold:5,widthSpeedBrake:15,largestFishSpeedPercent:120,stormChanceBase:.2,stormChanceCap:.6,stormGrowthCatches:40,
    thunderChanceBase:0,thunderGrowthCatches:100,rainStartDelay:2,screenFlashPercent:18,
    boltFlashPercent:50,catchFlashPercent:100,...JSON.parse(JSON.stringify(releaseBalance))};
  s.heightResponseAbove ??= s.heightSpeedResponse ?? 40;
  s.heightResponseBelow ??= s.heightSpeedResponse ?? 70;
  s.basketRainThreshold ??= s.basketRainbowThreshold ?? 5;
  s.basketElectrifyChance ??= 5;
  delete s.lightningScorchesBasket;
  s.secretHatEffects ??= true;
  s.lullChance ??= 4;
  delete s.lullSpacingMin;
  delete s.lullSpacingMax;
  s.swellLargeChance ??= 0;
  s.swellHuge ??= 50;
  s.swellExtreme ??= 80;
  s.swellExtremeChance ??= 0;
  s.swellChanceBonuses ??= [];
  s.swellHugeChanceBonuses ??= [];
  s.swellExtremeChanceBonuses ??= [];
  s.swellFrequencyBonuses ??= [];
  delete s.basketRainbowThreshold;
  delete s.heightSpeedResponse;
  delete s.travelScaleMode;
  delete s.scaleTravelToPond;
  delete s.counterColors;
  // Swell tables start with all catches, interval tables have two normal stages.
  for (const rows of [s.intervalStages.min,s.intervalStages.max,s.catchBonuses,s.swellChanceBonuses,
    s.swellHugeChanceBonuses,s.swellExtremeChanceBonuses,s.swellFrequencyBonuses]) {
    const length=fishKinds.length+(rows===s.catchBonuses ? 0 : 1);
    while (rows.length<length) rows.push({rate:0,count:0,cap:0});
  }
  return s;
}
const settings=releaseSettings();
const minFishPixels=42, maxFishPixels=64;
let travelFactor=1;
let previewTravelFactor=null;
function updateTravelFactor() {
  const sizeFraction=(sprite-minFishPixels)/(maxFishPixels-minFishPixels);
  const sizeFactor=1+sizeFraction*(settings.largestFishSpeedPercent/100-1);
  const response=height<641 ? settings.heightResponseBelow : settings.heightResponseAbove;
  const dimensionFactor=(height/641)**(response/100-1)*(width/393)**(-settings.widthSpeedBrake/100);
  travelFactor=dimensionFactor*sizeFactor;
  const round=n=>Number(n.toFixed(3));
  document.querySelector('#pond-travel-factor').textContent=
    round(sprite)+' px fish ×'+round(sizeFactor)+
    ' · combined with pond size '+Number((travelFactor*100).toFixed(1))+'%';
}
function hatSpeed() {
  return 1-hatBonus(sessionProgress.player,'speed')/100;
}
function hatMargin() {
  return hatBonus(sessionProgress.player,'margin');
}
function fishPace() {
  return (previewTravelFactor ?? travelFactor)*hatSpeed();
}
function tierPercent(kind,catches,threshold,base,gain,cap,override) {
  const chance=override ?? (catches<threshold ? 0 : Math.min(cap,base+(catches-threshold)*gain));
  let scale=1;
  if (kind==='cloud' || kind==='flying') scale=hatBonus(sessionProgress.player,kind) || 1;
  scale*=1+hatBonus(sessionProgress.player,'spawn')/100;
  if (kind==='pirate') scale*=sharkSpawnRate();
  return Math.min(100,chance*scale);
}

function spawnChances(time=activeTime,counts=sessionProgress,weather=storm) {
  const s = settings;
  const flying = tierPercent('flying',counts.cloud,s.flyingThreshold,s.flyingBase,s.flyingStep,s.flyingCap,s.flyingChanceOverride);
  const cloud = Math.min(100-flying,tierPercent('cloud',counts.rainbow,s.cloudThreshold,s.cloudBase,s.cloudStep,s.cloudCap,s.cloudChanceOverride));
  const inStorm=weather && time>=weather.start && time<weather.end;
  const rainbow = s.blockStormRainbows && inStorm ? 0 : Math.min(100-flying-cloud,
    tierPercent('rainbow',counts.golden,s.rainbowThreshold,s.rainbowBase,s.rainbowStep,s.rainbowCap,s.rainbowChanceOverride));
  const golden = Math.min(100-flying-cloud-rainbow,
    tierPercent('golden',counts.normal,s.catchThreshold,s.chanceBase,s.chanceStep,s.chanceCap,s.chanceOverride));
  return {flying,cloud,rainbow,golden};
}

function intervalBounds(catches,balance) {
  const [normal,...other]=catches;
  function reduction(stages) {
    const counts = [normal,Math.max(0,normal-stages[0].count),...other];
    return stages.reduce((sum,stage,i)=>sum+catchBonus(stage,counts[i]),0);
  }
  const min = Math.max(0,balance.baseMinInterval-reduction(balance.intervalStages.min));
  let remaining = catches.reduce((sum,count)=>sum+count,0);
  let maxReduction = reduction(balance.intervalStages.max);
  for (const stage of balance.intervalStages.maxTotal) {
    const used = Math.min(remaining,stage.count);
    maxReduction += Math.min(stage.cap,used*stage.rate);
    remaining -= used;
  }
  const max = Math.max(min,.01,balance.baseMaxInterval-maxReduction);
  return {min,max};
}

function baseSpawnRates(counts=fishKinds.map(kind=>sessionProgress[kind]),balance=settings) {
  const bonuses = balance.catchBonuses.map((stage,i)=>catchBonus(stage,counts[i]));
  const credit = bonuses.reduce((sum,bonus)=>sum+bonus,balance.startingRollCredit);
  return {...intervalBounds(counts,balance),credit,bonuses};
}
const {gravity,highestOrigin,lowestOrigin,minPeak,maxPeak} = releaseBalance;
const popRays = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
let width, height, sprite, score = 0;
let goldenScore = 0, rainbowScore = 0, cloudScore = 0, flyingScore = 0;
let previousTime = null, lane = 0;
let activeTime = 0, nextStamp = 0, stampCount = 0;
// 101 actual launch timestamps span the latest 100 intervals.
const jumpStamps = new Float64Array(101);
let paused = false;
const pauseButton = document.querySelector('#pause');
let pausedAnimations = [];
function updateCornerButton(button,available,side) {
  if (button.dataset.initialized && button.hidden===!available) return;
  const wasHidden=button.hidden;
  button.hidden=button.disabled=!available;
  if (wasHidden && available && button.dataset.initialized) {
    const offset=side==='left' ? 'calc(-100% - max(.5rem, env(safe-area-inset-left)) - 4px)' :
      'calc(100% + max(.5rem, env(safe-area-inset-right)) + 4px)';
    button.animate([{translate:offset+' 0'},{translate:'0 0'}],{duration:2000,easing:'ease-out'});
  }
  button.dataset.initialized='true';
}
function updatePauseUnlock() {
  const available=sessionProgress.player.pauseUnlocked;
  updateCornerButton(pauseButton,available,'left');
  if (!available && paused && !pondMenu.open) setPaused(false);
}
pauseButton.addEventListener('click',()=>setPaused(!paused));
function setPaused(value) {
  if (value===paused) return;
  paused=value;
  updatePlaytime();
  const label = paused ? 'Resume game' : 'Pause game';
  pauseButton.classList.toggle('resume',paused);
  pauseButton.setAttribute('aria-label',label);
  pauseButton.title = label+' (P)';
  school.inert = paused;
  document.querySelector('#storm-targets').inert = paused;
  document.querySelector('#basket').inert = paused;
  if (paused) {
    basket.dock();
    clearCatchCursor();
    pausedAnimations = stage.getAnimations({subtree:true}).filter(animation=>animation.playState==='running');
    for (const animation of pausedAnimations) animation.pause();
  } else {
    for (const animation of pausedAnimations) if (animation.playState==='paused') animation.play();
    pausedAnimations = [];
    previousTime = null;
  }
}

// performance.now() measures elapsed time without wall clock adjustments.
// Use the page's time origin to compare intervals across tabs and reloads.
let playingSince=null;
const pendingTimeKey=progressKey+':playtime';
function updatePlaytime(leaving=false) {
  if (effectDemo || progressionPlaytest) return;
  const now=Math.floor(performance.timeOrigin+performance.now());
  const start=playingSince;
  playingSince=paused || document.hidden || leaving ? null : now;
  if (start===null || now<=start) return;
  // A closing page may be gone before the save lock is granted. Leave only
  // the final time interval for recovery, never an unlocked copy of the save.
  if ((leaving || document.hidden) && storageAvailable && navigator.locks) {
    try { localStorage.setItem(pendingTimeKey,JSON.stringify([start,now])); }
    catch { /* Still try the normal save. */ }
  }
  savePlaytime(start,now);
}

function savePlaytime(start,end) {
  changeProgress(({stats})=>addPlaytime(stats,start,end),()=>{
    if (!storageAvailable) return;
    try {
      if (localStorage.getItem(pendingTimeKey)===JSON.stringify([start,end])) localStorage.removeItem(pendingTimeKey);
    } catch { /* Replaying the same interval is safe. */ }
  });
}

function startPlaytime() {
  if (storageAvailable) {
    try {
      const pending=JSON.parse(localStorage.getItem(pendingTimeKey));
      if (Array.isArray(pending) && pending.length===2 && pending.every(Number.isSafeInteger) &&
          pending[0]>=0 && pending[1]>pending[0]) savePlaytime(...pending);
    } catch { /* Skip unreadable intervals. */ }
  }
  updatePlaytime();
}

function resize() {
  const density=window.devicePixelRatio || 1;
  if (width===stage.clientWidth && height===stage.clientHeight && fineEffects.width===Math.round(width*density)) return;
  width = stage.clientWidth;
  height = stage.clientHeight;
  document.querySelector('#pond-dimensions').textContent=width+' × '+height+' CSS px';
  paintPond(width,height);
  effects.width = pond.width;
  effects.height = pond.height;
  sprite = Math.min(maxFishPixels,Math.max(minFishPixels,width*.05));
  updateTravelFactor();
  school.style.setProperty('--sprite',sprite+'px');
  prepareRayTexture(density);
  weatherSky.width=Math.round(width*density);
  weatherSky.height=rayTexture.height+Math.ceil(1.9*sprite*density);
  weatherSky.style.height=(weatherSky.height/density)+'px';
  fineEffects.width=Math.round(width*density);
  fineEffects.height=Math.round(height*density);
  fineInk.setTransform(fineEffects.width/width,0,0,fineEffects.height/height,0,0);
  if (storm) paintStorm();
}

const confettiMilestones = new Set([100,1000,10000]);
// Each row is one pond pixel high. The four poses turn a paper scrap edge-on,
// then show its reverse face. Stepped streamers share the same tumble cycle.
const confettiFrames = [
  [['###','###'],['##','##'],['#','#','#'],[' ##','## ']],
  [['##  ',' ## ','  ##'],['##',' #',' ##'],['#','#','#','#'],['  ##',' ## ','##  ']]
];
const confettiColors = [
  ['#ff195f','#ff7288'],['#ff6510','#ffac16'],['#ffc400','#fff43b'],
  ['#00b950','#6df52b'],['#009dbb','#00efd3'],['#3452ef','#548fff'],['#a82aff','#ff49d3']
];

function celebrateMilestone() {
  const box = count.getBoundingClientRect();
  const origin = stage.getBoundingClientRect();
  const center = box.left-origin.left+box.width/2;
  const topRadius = Math.min(origin.width*.28,Math.max(box.width*.75,origin.width*.14));
  const bottomRadius = origin.width*.47;
  const pieces = 200;
  for (let i=0; i<pieces; i++) {
    const lane = Math.random()*2-1;
    const release = i/(pieces-1);
    const startY = -12-Math.random()*18;
    const endDepth = .34+Math.random()*.38;
    const streamer = Math.random()<.35;
    const fallSpeed = streamer ? 55+Math.random()*48 : 68+Math.random()*88;
    const delay = release*2000;
    const flightTime = (endDepth*height-startY)/fallSpeed*1000;
    // Shorten only the stragglers, staggering their finish across the final second.
    const finishBy = 6000+Math.random()*1000;
    confetti.push({
      born:activeTime+delay, duration:Math.min(flightTime,finishBy-delay),
      x:center+lane*topRadius, y:startY, spread:lane*(bottomRadius-topRadius),
      endDepth, fadeDuration:.08+Math.random()*.14,
      frequency:1.4+Math.random()*4.8, drift:(Math.random()*2-1)*width*.1,
      spin:(Math.random()<.5 ? -1 : 1)*(2+Math.random()*9),
      phase:Math.random()*Math.PI*2, frames:confettiFrames[streamer ? 1 : 0],
      colors:confettiColors[i%confettiColors.length], size:2+Math.random()*1.8
    });
  }
}

function drawConfetti() {
  if (!confetti.length) return;
  const sx = effects.width/width, sy = effects.height/height;
  brush.save();
  for (let i=confetti.length-1; i>=0; i--) {
    const p = confetti[i];
    const age = activeTime-p.born;
    if (age<0) continue;
    const t = age/p.duration;
    if (t>=1) {
      confetti.splice(i,1);
      continue;
    }
    // Pieces fan outward, then drift and turn as they descend.
    const push = t*(2-t);
    const seconds = age/1000;
    const wave = seconds*p.frequency+p.phase;
    const x = p.x+p.spread*push+p.drift*t*t;
    const y = p.y+(p.endDepth*height-p.y)*(.55*t+.45*push);
    const turn = Math.floor(p.phase+p.spin*seconds+.75*Math.sin(wave)) & 7;
    const stamp = p.frames[turn%4];
    const unit = Math.max(1,Math.round(p.size*sx));
    const left = Math.round(x*sx-stamp[0].length*unit/2);
    const top = Math.round(y*sy-stamp.length*unit/2);
    brush.globalAlpha = Math.min(1,(1-t)/p.fadeDuration);
    brush.fillStyle = p.colors[turn<4 ? 0 : 1];
    for (let row=0; row<stamp.length; row++) {
      const strip = stamp[row];
      const start = strip.indexOf('#');
      brush.fillRect(left+start*unit,top+row*unit,(strip.lastIndexOf('#')-start+1)*unit,unit);
    }
  }
  brush.restore();
}

function recordEscape(kind,amount=1) {
  // Use the same save queue as catches, including a catch earlier this frame.
  changeProgress(counts=>addEscape(counts,kind,amount),()=>{
    if (debugPanel.open) showHatQuests();
  });
}

function recordCatch(kind,details) {
  changeProgress(counts=>{
    // Old, unversioned pages can still have the positional catch API cached.
    if (!hatQuests.rod) return addCatch(counts,kind,details?.zone,details?.byHand,details?.inStorm);
    return addCatch(counts,kind,details);
  },()=>{
    if (confettiMilestones.has(score)) celebrateMilestone();
    if (debugPanel.open) {
      showHatQuests();
      showProgression();
    }
  });
}

function catchFish(f,opening=null) {
  if (paused || !fish.delete(f)) return;
  f.button.remove();
  recordCatch(f.kind,{zone:questCatchZone(f,height,sprite),firstHalf:f.age<f.duration/2,byHand:!opening,
    inStorm:!!f.rainstorm,appearanceAge:activeTime-f.appearedAt});
  resolveStormFish(f,true);
  const x = opening ? Math.max(opening.current.x-opening.halfWidth,Math.min(opening.current.x+opening.halfWidth,f.x)) : f.x;
  const y = opening ? opening.current.y-opening.halfHeight : f.y;
  if (f.flying) f.light.end=activeTime;
  playCatchEffect(f.kind,x,y,opening,f.depth);
}

function playCatchEffect(kind,x,y,rim,depth,scene=pondCatch) {
  const {pops,feathers,sprite,activeTime}=scene;
  if (kind==='lightning') {
    scatterCrackles(x,y,depth,scene);
  } else if (kind==='rain') {
    splashWater(x,y,rim,depth,scene);
  } else if (kind==='cloud' || kind==='rainbow' || kind==='golden') {
    scatterSparkles(x,y,{cloud:kind==='cloud',rainbow:kind==='rainbow'},rim,depth,scene);
  } else {
    pops.push({x,y,depth,age:0});
    if (kind==='flying') {
      const phase=Math.random()*Math.PI*2;
      const frontParity=rim ? Math.floor(Math.random()*2) : -1;
      for (let i=0;i<14;i++) {
        const fraction=(i+Math.random()*.65)/14;
        const angle=rim ? -Math.PI/2+(fraction-.5)*1.95 : phase+fraction*Math.PI*2;
        const origin=catchParticleOrigin(x,y,rim,i,14,sprite*.46);
        feathers.push({...origin,depth,angle,basket:!!rim,front:i%2===frontParity,reach:.84+Math.random()*1.38,born:activeTime,
          phase:Math.random()*Math.PI*2,turn:(Math.random()<.5?-1:1)*(.85+Math.random()*.85),
          scale:.72+Math.random()*.53,life:870+Math.random()*360});
      }
    }
  }
}

function updateBasket() {
  basket.setAvailable(settings.basketEnabled && sessionProgress.player.basketUnlocked);
}

const scores=count.parentElement;
const scoreKinds=fishKinds.slice(1);
const scoreLabels=scoreKinds.map(kind=>document.getElementById(kind==='golden' ? 'gold-count' : kind+'-count'));
function appendScorePair(row,first,second) {
  row.append(first);
  if (!second) return;
  const dot=document.createElement('span');
  dot.className='score-dot';
  dot.setAttribute('aria-hidden','true');
  dot.textContent='·';
  row.append(dot,second);
}

// Reserve two four-digit labels in the normal counter font, including the dot
// and its spacing. The sample stays independent of the chosen layout.
const scoreSample=document.createElement('span');
scoreSample.className='score-sample';
scoreSample.setAttribute('aria-hidden','true');
const longestKind=fishKinds.reduce((a,b)=>a.length>=b.length ? a : b);
const sampleLabel='8888 '+longestKind+' fish';
const singleSample=document.createElement('span');
singleSample.textContent=sampleLabel;
appendScorePair(scoreSample,singleSample,singleSample.cloneNode(true));
scores.append(scoreSample);

// Compare both layouts at the precision used for display. If even the
// shorter layout needs extra height, keep the labels readable at 14px.
function fitCounters(n,baseSize,availableWidth,availableHeight,gap,singleWidth,pairWidth) {
  const minimum=14;
  const fit=(rows,measuredWidth)=>{
    const size=Math.min(baseSize,baseSize*availableWidth/measuredWidth,availableHeight/rows-gap);
    return Math.max(minimum,Math.floor(size*10)/10);
  };
  const single=fit(n,singleWidth);
  const pair=fit(Math.ceil(n/2),pairWidth);
  const paired=n>=2 && pair>single;
  return {paired,size:paired ? pair : single};
}

let visibleScoreCount=0;
function updateCounterLayout() {
  if (!visibleScoreCount || !scores.clientWidth) return;
  const style=getComputedStyle(scores);
  const availableHeight=height*.4-scores.offsetTop-count.getBoundingClientRect().height;
  const {paired,size}=fitCounters(visibleScoreCount,parseFloat(style.fontSize),scores.clientWidth,
    availableHeight,parseFloat(style.rowGap),singleSample.getBoundingClientRect().width,
    scoreSample.getBoundingClientRect().width);
  scores.style.setProperty('--label-size',size+'px');
  scores.classList.toggle('paired',paired);
}

function groupCounters() {
  const labels=scoreLabels.filter(node=>!node.hidden);
  visibleScoreCount=labels.length;
  for (const node of scoreLabels) if (node.hidden) scores.append(node);
  for (const row of scores.querySelectorAll('.score-row')) row.remove();
  for (let i=0;i<labels.length;i+=2) {
    const row=document.createElement('div');
    row.className='score-row';
    appendScorePair(row,labels[i],labels[i+1]);
    scores.append(row);
  }
  updateCounterLayout();
}

function renderCounters() {
  const total=score+' fish';
  if (count.textContent!==total) count.textContent=total;
  let regroup=false;
  for (let i=0;i<scoreLabels.length;i++) {
    const output=scoreLabels[i],kind=scoreKinds[i],n=sessionProgress[kind];
    const text=n+' '+kind+' fish';
    if (output.textContent!==text) output.textContent=text;
    if (output.hidden!==(n===0)) {
      output.hidden=n===0;
      regroup=true;
    }
  }
  if (regroup) groupCounters();
  updateBasket();
  updatePauseUnlock();
  updateMenu();
  if (strike) updateStrikeMargin();
  if (document.querySelector('#debug').open) highlightSaleMinimums();
}

function fishPosition(f,age,width,height,sprite) {
  const t=age/f.duration;
  const line=f.cloud ? Infinity : f.depth*height;
  let y, across=t, tilt=(1-2*t)*38;
  if (f.kind==='rain') {
    const top = -sprite*rainEntry;
    const fall=line+sprite*rainExit-top;
    y=top+fall*t;
    tilt=-Math.atan2(fall,Math.abs(f.travel)*width)*180/Math.PI;
  } else if (f.flying) {
    const rise = f.launchSpeed*age + .5*f.upwardAcceleration*age*age;
    y=line+sprite*.45-height*rise;
    across=0;
    // Reach the final pitch just as the entire sprite clears the top edge.
    const exitRise=f.depth+sprite*1.17/height;
    tilt=24+36*Math.min(1,rise/exitRise);
  } else if (f.cloud) {
    const sky=-sprite*.6;
    const lowest=(highestOrigin-maxPeak+f.dipMargin)*height+sprite*.45;
    y=sky+(lowest-sky)*Math.sin(Math.PI*t);
    across=t*t*(3-2*t);
    tilt=-18*Math.cos(Math.PI*t);
  } else if (f.rainbow) {
    // Approach and leave the visible arc vertically at its two splash points.
    const submerged=sprite*.45, radius=Math.max(1,f.peakHeight*height-submerged);
    // Nested rainbows share a clock so both cross the water at the same
    // point in their flight, even though the inner fish travels less distance.
    const timingRadius=f.outerPeak ? Math.max(1,f.outerPeak*height-submerged) : radius;
    const pathDistance=t*(2*submerged+Math.PI*timingRadius)-submerged;
    const angle=Math.max(0,Math.min(Math.PI,pathDistance/timingRadius));
    const sin=Math.sin(angle), cos=Math.cos(angle);
    across=(1-cos)/2;
    const aboveSurface=Math.min(pathDistance,Math.PI*timingRadius-pathDistance,radius*sin);
    y=line-aboveSurface;
    tilt=Math.atan2(radius*cos,Math.abs(f.travel)*width*sin/2)*180/Math.PI;
  } else {
    y=line+sprite*.45-4*f.peakHeight*height*t*(1-t);
  }
  return {x:(f.start+f.travel*across)*width,y,tilt,line};
}

// Scale the inner arc's cutoff so both fish stop accepting catches together.
function waterCutoff(f,height,sprite) {
  const ratio=f.outerPeak ? (f.peakHeight*height-sprite*.45)/(f.outerPeak*height-sprite*.45) : 1;
  return f.depth*height-sprite*.32*ratio;
}

// Fractions of each fish's vertical path, measured from its center.
const questWindows={jumpPeak:.05,cloudEdge:.15,waterEscape:.15,flyingEscape:.10};
function questZones(f,height,sprite) {
  const water=f.depth*height;
  if (f.flying) return [{name:'escape',top:-sprite*.72,bottom:water*questWindows.flyingEscape}];
  if (f.cloud) {
    const dip=fishPosition(f,f.duration/2,1,height,sprite).y;
    return [{name:'cloudPeak',top:-sprite*.36,bottom:dip*questWindows.cloudEdge}];
  }
  if (f.kind!=='normal' && f.kind!=='golden' && f.kind!=='rainbow') return [];
  const peak=fishPosition(f,f.duration/2,1,height,sprite).y;
  const zones=[{name:'peak',top:peak,bottom:peak+(water-peak)*questWindows.jumpPeak}];
  if (f.kind!=='normal') {
    // The fish stops accepting taps a little before its center hits the water.
    const bottom=waterCutoff(f,height,sprite);
    zones.push({name:'escape',top:bottom-(bottom-peak)*questWindows.waterEscape,bottom,descending:true});
  }
  return zones;
}

function questCatchZone(f,height,sprite,zones=questZones(f,height,sprite)) {
  for (const zone of zones) {
    if (zone.descending && f.age<=f.duration/2) continue;
    if (f.y>=zone.top && f.y<=zone.bottom) return zone.name;
  }
  return null;
}

function flyingDuration(f,height,sprite) {
  const rise=f.depth+1.17*sprite/height;
  return 2*rise/(f.launchSpeed+Math.sqrt(f.launchSpeed**2+2*f.upwardAcceleration*rise));
}

function rainbowArc(roll,span,width,height,sprite) {
  const floor = maxPeak-settings.rainbowTopHeightFraction*(maxPeak-minPeak);
  // Normal jump heights include the distance from the submerged center to the surface.
  const submerged = sprite*.45;
  const tallestCircle = (span*width/2+submerged)/height;
  const ceiling = Math.max(floor,Math.min(maxPeak,tallestCircle));
  const peakHeight = floor+roll*(ceiling-floor);
  const radius = Math.max(1,peakHeight*height-submerged);
  const distance = Math.min(span,2*radius/width);
  return {peakHeight,distance};
}

function doubleRainbowPaths(width,height,sprite) {
  // The arcs pass behind the scores. Only the pond edges limit their size.
  const submerged=sprite*.45;
  const outer=Math.max(1,Math.min((width-sprite)/2,maxPeak*height-submerged));
  const center=.5+(Math.random()-.5)*Math.max(0,width-sprite-2*outer)/width;
  const depth=highestOrigin+(lowestOrigin-highestOrigin)*Math.random();
  const gap=Math.min(sprite*1.1,outer*.55);
  const outerPeak=(outer+submerged)/height;
  const duration=Math.sqrt(8*outerPeak/gravity);
  const direction=Math.random()<.5 ? -1 : 1;
  return [outer-gap,outer].map(radius=>{
    const travel=direction*2*radius/width;
    return {start:center-travel/2,travel,depth,peakHeight:(radius+submerged)/height,outerPeak,duration,
      reverseRainbow:radius===outer};
  });
}

function cloudPath(direction,edge,span) {
  let distance=span*(.24+Math.random()*.4);
  let dipMargin=.055+Math.random()*.20;
  const stageBox=stage.getBoundingClientRect();
  const apexY=stageBox.top+(highestOrigin-maxPeak+dipMargin)*height+sprite*.45;
  const clearance=sprite/2+4;
  let left=1, right=0, scoresBottom=stageBox.top;
  for (const counter of [count,...scoreLabels]) {
    const box=counter.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    scoresBottom=Math.max(scoresBottom,box.bottom);
    if (apexY+clearance<box.top || apexY-clearance>box.bottom) continue;
    left=Math.min(left,(box.left-stageBox.left-clearance)/width);
    right=Math.max(right,(box.right-stageBox.left+clearance)/width);
  }

  // The cloud turns halfway across its path. Leave room on both sides for its flight.
  let margin=edge+distance/2;
  let center;
  if (left<right && (left>edge || right<1-edge)) {
    const sideRoom=Math.max(left-edge,1-edge-right);
    margin=Math.min(margin,edge+sideRoom*.9);
    distance=2*(margin-edge);
    const leftRoom=Math.max(0,Math.min(left,1-margin)-margin);
    const rightStart=Math.max(right,margin);
    const roll=Math.random()*(leftRoom+Math.max(0,1-margin-rightStart));
    center=roll<leftRoom ? margin+roll : rightStart+roll-leftRoom;
  } else {
    center=margin+Math.random()*(1-2*margin);
    // On narrow screens a long counter can fill the whole available row.
    if (left<right) dipMargin+=(scoresBottom+clearance-apexY)/height;
  }
  return {start:center-direction*distance/2,travel:direction*distance,dipMargin,
    duration:settings.cloudMinFlightSeconds+Math.random()*(settings.cloudMaxFlightSeconds-settings.cloudMinFlightSeconds)};
}

function jumpPath(rainbow,golden,cloud) {
  const direction = Math.random()<.5 ? -1 : 1;
  const edge = Math.min(.2,sprite/(2*width));
  const span = 1-2*edge;
  if (cloud) return cloudPath(direction,edge,span);
  if (rainbow) {
    const heightRoll=Math.random();
    const {peakHeight,distance}=rainbowArc(heightRoll,span,width,height,sprite);
    const left = edge+Math.random()*(span-distance);
    return {peakHeight,start:direction>0 ? left : left+distance,travel:direction*distance};
  }
  const zone = [0.29,0.70,0.47,0.77,0.23,0.54][lane++ % 6];
  const distance = Math.min(span,.06+Math.random()*(golden ? .25 : .31));
  const margin = edge+distance/2;
  const center = Math.max(margin,Math.min(1-margin,zone+(Math.random()-.5)*.09));
  return {peakHeight:minPeak+Math.random()*(maxPeak-minPeak),start:center-direction*distance/2,travel:direction*distance};
}

function jump(time=activeTime) {
  jumpStamps[nextStamp] = activeTime;
  nextStamp = (nextStamp+1)%jumpStamps.length;
  stampCount = Math.min(stampCount+1,jumpStamps.length);
  const roll = Math.random()*100;
  const chances = spawnChances(time);
  const flying = roll < chances.flying;
  const rest = roll-chances.flying;
  const cloud = !flying && rest < chances.cloud;
  const rainbow = !flying && !cloud && rest < chances.cloud+chances.rainbow;
  const golden = !flying && !cloud && !rainbow && rest < chances.cloud+chances.rainbow+chances.golden;
  return launchFish(flying ? 'flying' : cloud ? 'cloud' : rainbow ? 'rainbow' : golden ? 'golden' : 'normal',0,null,time);
}

function launchFish(variant,age=0,plannedPath=null,launch=activeTime) {
  const flying=variant==='flying', cloud=variant==='cloud', rainbow=variant==='rainbow', golden=variant==='golden';
  const path = plannedPath ?? jumpPath(rainbow,golden,cloud);
  const depth = path.depth ?? highestOrigin+(lowestOrigin-highestOrigin)*Math.random();
  const f = {kind:variant,golden,rainbow,cloud,flying,age,depth,...path,
    duration:path.duration ?? Math.sqrt(8*path.peakHeight/gravity),airborne:false,trailTimer:0};
  if (flying) {
    // Leave a full sprite width beyond each edge of the fish at launch.
    const sideClearance=Math.min(.5,1.5*sprite/width);
    f.start=Math.max(sideClearance,Math.min(1-sideClearance,f.start));
    const jumpSpeed = Math.sqrt(2*gravity*path.peakHeight);
    const slowest = Math.sqrt(2*gravity*minPeak);
    const fastest = Math.sqrt(2*gravity*maxPeak);
    const midpoint = (slowest+fastest)/2;
    f.light = {x:f.start,start:activeTime,end:null};
    flyingLights.push(f.light);
    f.launchSpeed = (midpoint+(jumpSpeed-midpoint)*.5)*.30;
    f.upwardAcceleration = jumpSpeed*.20;
    f.duration = Infinity; // Flight ends when the wings have cleared the screen.
  }
  if(!cloud && age === 0) ripples.push({x:f.start,y:f.depth,age:0});
  return addFish(f,launch);
}

// The water contact sets the depth for the entire flight. Odd slots are for hulls at the same depth.
function pondLayer(depth) {
  return 2*Math.round(depth*100000);
}

function fishArtwork(kind) {
  const art=document.createElement('span');
  art.className='fish-art';
  if (kind==='cloud' || kind==='rain') {
    art.append(document.querySelector('#'+kind+'-sprite').content.cloneNode(true));
  } else {
    const icon = document.createElement('img');
    icon.src = 'fish.png';
    icon.alt = '';
    icon.draggable = false;
    art.append(icon);
    if (kind==='flying') art.append(document.querySelector('#flying-wings').content.cloneNode(true));
  }
  return art;
}

function addFish(f,launch=activeTime) {
  trackStormFish(f,launch);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'fish '+f.kind;
  button.setAttribute('aria-label',f.kind==='normal' ? 'Catch fish' : 'Catch '+f.kind+' fish');
  f.art=fishArtwork(f.kind);
  button.append(f.art);
  f.button = button;
  button.style.zIndex=pondLayer(f.depth);
  school.append(button);
  fish.add(f);
  button.addEventListener('click',event=>{
    if(f.airborne && event.detail===0) catchFish(f);
  });
  return f;
}

// Work in the artwork's 100-by-100 coordinates so the margin follows rotated fins and tails.
const catchGeometry = document.createElement('canvas').getContext('2d');
catchGeometry.lineJoin = 'round';
const cloudOutline = new Path2D();
cloudOutline.addPath(new Path2D(document.querySelector('#cloud-outline').getAttribute('d')),
  document.querySelector('#cloud-fish-art').transform.baseVal.getItem(0).matrix);
const emojiOutline = new Path2D(document.querySelector('#emoji-outline').getAttribute('d'));
let flyingOutline;
function catchOutline(f) {
  if (f.cloud) return cloudOutline;
  if (!f.flying) return emojiOutline;
  if (!flyingOutline) {
    flyingOutline = new Path2D(emojiOutline);
    flyingOutline.addPath(new Path2D(document.querySelector('#wing-outline').getAttribute('d')));
  }
  return flyingOutline;
}

function outlineDistance(f,x,y,margin) {
  const rect = f.button.getBoundingClientRect();
  const dx = x-rect.left-rect.width/2, dy = y-rect.top-rect.height/2;
  if (Math.hypot(dx,dy)>rect.width*.71+margin) return Infinity;
  const facing = f.travel>0 ? -1 : 1;
  const angle = f.tilt*Math.PI/180;
  const scale = 100/rect.width;
  const px = 50+(facing*dx*Math.cos(angle)+dy*Math.sin(angle))*scale;
  const py = 50+(dy*Math.cos(angle)-facing*dx*Math.sin(angle))*scale;
  const path = catchOutline(f);
  if (catchGeometry.isPointInPath(path,px,py)) return 0;
  if (!margin) return Infinity;
  catchGeometry.lineWidth = 2*margin*scale;
  if (!catchGeometry.isPointInStroke(path,px,py)) return Infinity;
  let lo = 0, hi = margin;
  while (hi-lo>.25) {
    const mid = (hi+lo)/2;
    catchGeometry.lineWidth = 2*mid*scale;
    if (catchGeometry.isPointInStroke(path,px,py)) hi = mid;
    else lo = mid;
  }
  return hi;
}

function catchTarget(x,y,pointerType) {
  if (!fish.size && !ships.size) return null;
  const target = document.elementFromPoint(x,y);
  // Keep the main counter tappable while letting catches through to a
  // double rainbow or a fish in a top-edge quest zone.
  const overCount=target===count;
  if (!overCount && !school.contains(target)) return null;
  if (target.closest('.bolt, .pirate-ship [role=button]')) return null;
  const blockingShip=target.closest('.pirate-ship');
  const direct = target.closest('.fish');
  const margin = (pointerType==='touch' ? settings.touchCatchMargin : settings.mouseCatchMargin)+hatMargin();
  const pondTop = stage.getBoundingClientRect().top;
  let nearest = null, distance = Infinity;
  for (const f of fish) {
    if (!f.airborne || (blockingShip && +f.button.style.zIndex < +blockingShip.style.zIndex)) continue;
    if (overCount && !f.outerPeak && (!(f.flying || f.cloud) || !questCatchZone(f,height,sprite))) continue;
    if (f.button===direct) return f;
    if ((!overCount && margin===0) || (!f.cloud && y>pondTop+f.depth*height)) continue;
    const d = outlineDistance(f,x,y,margin);
    if (d<distance || (nearest && d===distance && f.depth>=nearest.depth)) { nearest = f; distance = d; }
  }
  return overCount ? nearest : crewMarginTarget(x,y,margin,blockingShip,nearest,distance);
}

let hoverPointer = null;
function updateCatchCursor() {
  const ready = hoverPointer && !basket.held && catchTarget(hoverPointer.x,hoverPointer.y,hoverPointer.type);
  school.classList.toggle('can-catch',!!ready);
}
function clearCatchCursor() {
  hoverPointer = null;
  school.classList.remove('can-catch');
}
school.addEventListener('pointermove',event=>{
  if (event.pointerType==='touch') { clearCatchCursor(); return; }
  hoverPointer = {x:event.clientX,y:event.clientY,type:event.pointerType};
  updateCatchCursor();
});
school.addEventListener('pointerleave',clearCatchCursor);
school.addEventListener('pointercancel',clearCatchCursor);
window.addEventListener('blur',clearCatchCursor);
function handleCatchPress(event) {
  if (paused || event.button!==0) return;
  const target = catchTarget(event.clientX,event.clientY,event.pointerType);
  if (target?.catch) target.catch();
  else if (target) catchFish(target);
  if (event.pointerType==='touch') clearCatchCursor();
  else updateCatchCursor();
}
school.addEventListener('pointerdown',handleCatchPress);
count.addEventListener('pointerdown',handleCatchPress);

function drawCatchHitboxes() {
  school.classList.toggle('show-hitboxes',settings.showCatchHitboxes);
  if (!settings.showCatchHitboxes) return;
  if (strike) {
    for (const piece of strike.pieces) {
      if (piece.caught || piece.zone) continue;
      const ns=strike.zones.namespaceURI;
      const zone=document.createElementNS(ns,'g');
      const channel=document.createElementNS(ns,'path');
      channel.classList.add('zone-line');
      channel.setAttribute('d',piece.hit.getAttribute('d'));
      const body=document.createElementNS(ns,'use');
      body.setAttribute('href','#emoji-outline');
      body.setAttribute('transform',piece.body.getAttribute('transform'));
      zone.append(channel,body);
      if (piece.margin) {
        const outline=piece.margin.cloneNode();
        outline.removeAttribute('class');
        outline.removeAttribute('data-piece');
        zone.append(outline);
      }
      strike.zones.append(zone);
      piece.zone=zone;
    }
  }
  const mouse=settings.mouseCatchMargin+hatMargin(), touch=settings.touchCatchMargin+hatMargin();
  drawCrewMargins(mouse,touch);
  const key=[mouse,touch,sprite].join('/');
  for (const f of fish) {
    if (f.hitboxKey===key) continue;
    if (!f.hitbox) {
      f.hitbox=document.createElementNS('http://www.w3.org/2000/svg','svg');
      f.hitbox.setAttribute('viewBox','0 0 100 100');
      f.hitbox.setAttribute('aria-hidden','true');
      f.hitbox.classList.add('catch-zone');
      f.art.append(f.hitbox);
    }
    const layers=[[mouse,'#00827f'],[touch,'#dc9200']].sort((a,b)=>b[0]-a[0]);
    const ids=f.cloud ? ['cloud-outline'] : f.flying ? ['emoji-outline','wing-outline'] : ['emoji-outline'];
    f.hitbox.replaceChildren();
    for (const [margin,color] of layers) {
      for (const id of ids) {
        // Clone the actual silhouette so its own paint doesn't override the debug colors.
        const path=document.querySelector('#'+id).cloneNode(false);
        path.removeAttribute('id');
        if (f.cloud) path.setAttribute('transform',document.querySelector('#cloud-fish-art').getAttribute('transform'));
        path.setAttribute('fill',color);
        path.setAttribute('stroke',color);
        path.setAttribute('vector-effect','non-scaling-stroke');
        path.setAttribute('stroke-width',2*margin);
        path.setAttribute('stroke-linejoin','round');
        f.hitbox.append(path);
      }
    }
    f.hitboxKey=key;
  }
}

function drawRipples(dt) {
  for(let i=ripples.length-1;i>=0;i--) {
    const r=ripples[i];
    r.age+=dt;
    const t=r.age/1100;
    if(t>=1) { ripples.splice(i,1); continue; }
    const ink=effectInk(r.y,brush);
    const x=Math.round(r.x*effects.width), y=Math.round(r.y*effects.height);
    const rx=Math.round(3+t*10), ry=Math.round(1+t*2);
    ink.fillStyle='#f4f4d8';
    ink.globalAlpha=1-t;
    ink.fillRect(x-rx+3,y-ry,rx*2-6,1);
    ink.fillRect(x-rx+3,y+ry,rx*2-6,1);
    ink.fillRect(x-rx,y-1,2,2);
    ink.fillRect(x+rx-2,y-1,2,2);
    if(!r.ship && t<.45) {
      const lift=Math.round(5*Math.sin(Math.PI*t/.45));
      ink.fillRect(x-rx,y-2-lift,1,2);
      ink.fillRect(x+rx+2,y-3-lift,1,2);
    }
  }
  brush.globalAlpha=1;
}

function drawPops(dt,scene=pondCatch) {
  const {pops,brush,effects,width,height,effectInk}=scene;
  for(let i=pops.length-1;i>=0;i--) {
    const pop=pops[i];
    pop.age+=dt;
    if(pop.age>=180) { pops.splice(i,1); continue; }
    const ink=effectInk(pop.depth,brush);
    ink.globalAlpha=1;
    const x=Math.round(pop.x*effects.width/width);
    const y=Math.round(pop.y*effects.height/height);
    ink.fillStyle='#38554f';
    for(const [dx,dy] of popRays) {
      const start=dx===0 || dy===0 ? 5 : 3;
      for(let step=start;step<start+3;step++) {
        ink.fillRect(x+dx*step,y+dy*step,1,1);
      }
    }
  }
}

function rimEmissionX(x,rim,span,lane) {
  const left=Math.max(x-span/2,rim.current.x-rim.halfWidth);
  const right=Math.min(x+span/2,rim.current.x+rim.halfWidth);
  return left+lane*(right-left);
}

function catchParticleOrigin(x,y,rim,i,count,span=sprite*(rim ? .92 : .72)) {
  if (rim) {
    const lane=((i*5)%count+Math.random())/count;
    return {x:rimEmissionX(x,rim,span,lane),y:rim.current.y-rim.halfHeight};
  }
  const angle=Math.random()*Math.PI*2, radius=Math.sqrt(Math.random())*span*.5;
  return {x:x+Math.cos(angle)*radius,y:y+Math.sin(angle)*radius*2/3};
}

function scatterSparkles(x,y,{rainbow,cloud},rim,depth,scene) {
  const {sprite,activeTime,catchParticles}=scene;
  const offset = Math.random()*Math.PI*2;
  const colors = rainbow ? rainbowColors : ['#fff2b8','#ffdf85','#f4c568'];
  const golden=!rainbow && !cloud;
  const amount = rainbow ? 56 : golden ? 18 : 12;
  const firstReach=golden ? Math.floor(Math.random()*amount) : 0;
  const frontParity=rim ? Math.floor(Math.random()*2) : -1;
  for(let i=0;i<amount;i++) {
    let angle = rim ? -Math.PI/2+(Math.random()-.5)*1.75 : offset+(i+Math.random()*.5)*Math.PI*2/amount;
    let origin, cloudRise;
    if (cloud) {
      // Spread clumps through the whole disk (a half-disk at the rim), including the center.
      const turn=(offset/(2*Math.PI)+i*(Math.sqrt(5)-1)/2)%1;
      const direction=rim ? -Math.PI*turn : 2*Math.PI*turn;
      const radius=Math.sqrt((i+.2+Math.random()*.6)/amount);
      const u=radius*Math.cos(direction), v=radius*Math.sin(direction);
      origin=rim ? {x:rimEmissionX(x,rim,sprite*.92,(u+1)/2),y:rim.current.y-rim.halfHeight}
        : {x:x+u*sprite*.38,y:y+v*sprite*.27};
      cloudRise=rim ? -.06+v*.48 : v*.27;
    } else if (rim) origin=catchParticleOrigin(x,y,rim,i,amount);
    else if (golden) {
      const radius=Math.sqrt(Math.random())*sprite*.31;
      origin={x:x+Math.cos(angle)*radius,y:y+Math.sin(angle)*radius*.68};
    } else origin={x,y};
    if (golden && rim) angle=-Math.PI/2+(origin.x-x)/(sprite*.46)*.85;
    // Interleave short glints with longer flakes around the impact.
    const reachRank=golden ? ((firstReach+7*i)%amount+Math.random())/amount : 0;
    const particle = {
      ...origin, depth, dx:Math.cos(angle), dy:Math.sin(angle),
      reach:sprite*.60*(rainbow ? .6+Math.random()*2.1 : .08+1.45*reachRank),
      front:i%2===frontParity,
      rainbow, color:colors[i%colors.length], glint:i%(rainbow ? 2 : 4)===0,
      age:0, lifetime:(rainbow ? 600 : 400)+Math.random()*(rainbow ? 350 : 200)
    };
    if (cloud) {
      // Start halfway in, then travel to the same outer footprint.
      const fullOffset=origin.x-x, startOffset=fullOffset*.5;
      const expansion=1.47;
      particle.x=x+startOffset;
      particle.dx=fullOffset*(1+expansion)-startOffset;
      particle.dy=cloudRise*sprite*expansion;
      particle.lifetime=cloudPuffLifetime;
      particle.puff = 2.5+Math.random()*1.55;
      particle.lobes = makePuffLobes();
    }
    if (rim) {
      particle.source = rim.current;
      particle.x -= rim.current.x;
      particle.y = -rim.halfHeight;
      particle.lifetime *= .9;
      particle.emitAt = cloud ? activeTime : activeTime+i*(rainbow ? 220 : 140)/(amount-1);
    }
    catchParticles.push(particle);
  }
}

function drawCatchParticles(dt,frontPixels,scene=pondCatch) {
  const {catchParticles,activeTime,sprite,effects,width,height,brush,effectInk,materials}=scene;
  for(let i=catchParticles.length-1;i>=0;i--) {
    const p = catchParticles[i];
    if (p.source) {
      if (activeTime<p.emitAt) continue;
      // Sample the moving rim once, then let this spark fly in pond coordinates.
      p.x += p.source.x;
      p.y += p.source.y;
      p.source = null;
      p.age = activeTime-p.emitAt;
    } else {
      p.age += dt;
    }
    const t = p.age/p.lifetime;
    if(t>=1) { catchParticles.splice(i,1); continue; }
    let px, py;
    if (p.puff) {
      // Most of the spread comes from impact; a gentler expansion continues through the fade.
      const drift=t*cloudPuffMotionFraction;
      const spread=.82*(1-(1-drift)**13)+.18*drift*(2-drift);
      px=p.x+p.dx*spread;
      py=p.y+p.dy*spread-sprite*.14*drift*(2-drift);
    } else if (p.emitAt !== undefined) {
      px = p.x+2*p.dx*p.reach*t;
      py = p.y+p.dy*p.reach*4*t*(1-t);
    } else {
      const distance = 1.35*((p.rainbow ? sprite*.13 : 0) + p.reach*(1-(1-t)**2));
      px = p.x+p.dx*distance;
      py = p.y+p.dy*distance;
    }
    const x = Math.round(px*effects.width/width);
    const y = Math.round(py*effects.height/height);
    paintCatchParticle(effectInk(p.depth,brush),p,t,x,y,materials.cloud);
    if (frontPixels && p.front) paintCatchParticle(frontPixels,p,t,x,y,materials.cloud);
  }
  brush.globalAlpha=1;
}

function makePuffLobes() {
  const lobes=[];
  const count=3+Math.floor(Math.random()*3);
  const rotation=Math.random()*2*Math.PI;
  for (let j=0;j<count;j++) {
    const a=rotation+(j+Math.random()*.35)*2*Math.PI/count;
    const offset=.48+Math.random()*.35;
    lobes.push({x:Math.cos(a)*offset,y:Math.sin(a)*offset,r:.62+Math.random()*.43});
  }
  if (count===3 && lobes.filter(lobe=>lobe.y<0).length===2) {
    // Pair the lone lower lobe under the two upper lobes for a fuller base.
    const lower=lobes.find(lobe=>lobe.y>=0);
    const center=lower.x*.5;
    lower.x=center-.5;
    lower.y*=.85;
    lobes.push({x:center+.5,y:lower.y,r:lower.r});
  }
  return lobes;
}

function paintPuff(ink,lobes,x,y,r,shadow,light) {
  for (const highlight of [false,true]) {
    ink.fillStyle = highlight ? light : shadow;
    ink.beginPath();
    ink.arc(x,y-(highlight ? .22*r : 0),r*.74,0,Math.PI*2);
    for (const lobe of lobes) {
      const cx=x+lobe.x*r, cy=y+lobe.y*r-(highlight ? .22*r : 0);
      const radius=lobe.r*r*(highlight ? .87 : 1);
      ink.moveTo(cx+radius,cy);
      ink.arc(cx,cy,radius,0,Math.PI*2);
    }
    ink.fill();
  }
}

function paintCatchParticle(ink,p,t,x,y,cloudColors) {
  ink.globalAlpha = Math.min(1,(1-t)*4);
  if (p.puff) {
    const r = p.puff*(.8+.45*(1-(1-t*cloudPuffMotionFraction)**3));
    const fade=Math.min(1,(1-t)/.6);
    ink.globalAlpha = .84*fade*fade*(3-2*fade);
    paintPuff(ink,p.lobes,x,y,r,cloudColors[1],cloudColors[3]);
    return;
  }
  ink.fillStyle = !p.rainbow && t<.72 ? '#e4ba68' : p.color;
  const size = t<.65 ? 2 : 1;
  ink.fillRect(x,y,size,size);
  ink.fillStyle = p.color;
  if(t<.72) {
    ink.fillRect(x+Math.round(p.dx),y+Math.round(p.dy),1,1);
  }
  if(p.glint && t>.15 && t<.55) {
    ink.fillRect(x-2,y,5,1);
    ink.fillRect(x,y-2,1,5);
    ink.fillStyle='#fff8dc';
    ink.fillRect(x,y,1,1);
  }
}

function leaveGoldTrail(f,dt,tilt) {
  if(!f.golden || !f.airborne) return;
  f.trailTimer-=dt;
  if(f.trailTimer>0) return;
  f.trailTimer+=90;
  f.trailSide=f.trailSide===1 ? -1 : 1;
  const angle=tilt*Math.PI/180, facing=f.travel>0 ? -1 : 1;
  const tail=sprite*.35, side=f.trailSide*sprite*(.19+Math.random()*.06);
  trailSparkles.push({
    depth:f.depth,
    x:f.x+facing*(tail*Math.cos(angle)-side*Math.sin(angle)),
    y:f.y+tail*Math.sin(angle)+side*Math.cos(angle),
    age:0, lifetime:520+Math.random()*240, glint:Math.random()<.45
  });
}

function drawGoldTrails(dt) {
  for(let i=trailSparkles.length-1;i>=0;i--) {
    const p=trailSparkles[i];
    p.age+=dt;
    const t=p.age/p.lifetime;
    if(t>=1) { trailSparkles.splice(i,1); continue; }
    const ink=effectInk(p.depth,brush);
    const x=Math.round(p.x*effects.width/width), y=Math.round(p.y*effects.height/height);
    ink.globalAlpha=1-t*t;
    ink.fillStyle='#e6bc67';
    const radius=(p.glint ? 2 : 1)-(t>.75 ? 1 : 0);
    if(radius>0) {
      ink.fillRect(x-radius,y,2*radius+1,1);
      ink.fillRect(x,y-radius,1,2*radius+1);
    }
    ink.fillStyle='#fff1b3';
    ink.fillRect(x,y,1,1);
  }
  brush.globalAlpha=1;
}

function leaveRainbowTrail(f,tilt) {
  // The silhouette's fins span 14.8% to 85.5% of the sprite height.
  // Invert the outer arc's stripe direction, leaving the two red edges facing.
  const halfSpan = sprite*.707/2*(f.reverseRainbow ? -1 : 1);
  const line = f.depth*height;
  const rimSpan = Math.sign(f.travel)*halfSpan;
  // Keep both arcs visible together through the final splash.
  const born=f.trailHoldUntil ?? activeTime;
  if (f.y >= line) {
    if (f.lastTrailPoint && f.age >= f.duration/2) {
      const end = {x:(f.start+f.travel)*width,y:line,dx:-rimSpan,dy:0};
      rainbowTrail.push({from:f.lastTrailPoint,to:end,born,depth:f.depth});
      f.lastTrailPoint = null;
    }
    return;
  }
  const angle = tilt*Math.PI/180;
  const center = {x:f.x,y:f.y,dx:Math.sign(f.travel)*Math.sin(angle)*halfSpan,dy:Math.cos(angle)*halfSpan};
  const from = f.lastTrailPoint ?? {x:f.start*width,y:line,dx:rimSpan,dy:0};
  rainbowTrail.push({from,to:center,born,depth:f.depth});
  f.lastTrailPoint = center;
}

function drawRainbowTrail() {
  const lifetime = rainbowTrailLifetime;
  const sx = effects.width/width, sy = effects.height/height;
  // Ordinary trails can expire before an earlier double. Compact in place.
  let kept=0;
  for (const segment of rainbowTrail) {
    const {from,to,born,depth}=segment;
    if (activeTime-born>=lifetime) continue;
    rainbowTrail[kept++]=segment;
    const ink=effectInk(depth,brush);
    ink.globalAlpha = Math.min(1,(1-(activeTime-born)/lifetime)/.8);
    for (let i=0;i<rainbowColors.length;i++) {
      const top = 2*i/rainbowColors.length-1;
      const bottom = 2*(i+1)/rainbowColors.length-1;
      ink.fillStyle = rainbowColors[i];
      ink.beginPath();
      ink.moveTo(Math.round((from.x+from.dx*top)*sx),Math.round((from.y+from.dy*top)*sy));
      ink.lineTo(Math.round((to.x+to.dx*top)*sx),Math.round((to.y+to.dy*top)*sy));
      ink.lineTo(Math.round((to.x+to.dx*bottom)*sx),Math.round((to.y+to.dy*bottom)*sy));
      ink.lineTo(Math.round((from.x+from.dx*bottom)*sx),Math.round((from.y+from.dy*bottom)*sy));
      ink.fill();
    }
  }
  rainbowTrail.length=kept;
  brush.globalAlpha = 1;
}


// White vanes taper to a softly shaded quill. Bake discrete poses once so the
// quill can roll edge-on without filtering or rotating the on-screen pixels.
const featherPoses=(()=>{
  const vane=['        ####','      #####.','   #######. ','  #######.  ',' #######.   ',' #####.     ','  ...       ',' ..         ','.           '];
  const colors={'.':'#d0dfe4','#':'#fffefa'};
  return Array.from({length:16},(_,direction)=>[1,.58,.3].map(face=>{
    const tile=document.createElement('canvas'); tile.width=tile.height=21;
    const c=tile.getContext('2d'), a=direction*Math.PI/8, dx=Math.cos(a), dy=Math.sin(a);
    for (let y=0;y<tile.height;y++) for (let x=0;x<tile.width;x++) {
      const u=Math.round(5.5+((x-10)*dx+(y-10)*dy)/1.25);
      const v=Math.round(4+((y-10)*dx-(x-10)*dy)/(1.25*face));
      const color=colors[vane[v]?.[u]];
      if (color) { c.fillStyle=color; c.fillRect(x,y,1,1); }
    }
    return tile;
  }));
})();

function drawFeathers(front,scene=pondCatch) {
  const {feathers,activeTime,sprite,effectInk,fineInk}=scene;
  for (let i=feathers.length-1;i>=0;i--) {
    const p=feathers[i], t=(activeTime-p.born)/p.life;
    if (t>=1) { feathers.splice(i,1); continue; }
    const motion=.45;
    const roll=p.phase+p.turn*2*Math.PI*t*motion;
    const reach=sprite*motion*p.reach*(1-(1-t)**3);
    const angle=p.angle+(p.basket ? .12 : 1)*p.turn*(1-Math.exp(-2.8*t))*motion;
    const x=p.x+Math.cos(angle)*reach+sprite*.32*t*Math.sin(roll)*motion;
    const fall=p.basket ? 1.65 : .73;
    const y=p.y+Math.sin(angle)*reach+sprite*motion*(fall*t*t+.17*t*Math.cos(roll));
    const pose=(Math.round((angle+.7*Math.sin(roll)+p.turn*t)*8/Math.PI)%16+16)%16;
    const face=Math.abs(Math.cos(roll)), tile=featherPoses[pose][face>.68?0:face>.30?1:2];
    const unit=Math.max(1,Math.min(1.5,Math.round(sprite*p.scale/35))), size=Math.round(tile.width*unit);
    const c=effectInk(p.depth,fineInk);
    c.save(); c.imageSmoothingEnabled=false;
    c.globalAlpha=Math.min(1,3.5*(1-t));
    c.drawImage(tile,Math.round(x-size/2),Math.round(y-size/2),size,size);
    if (front && p.front) {
      front.globalAlpha=c.globalAlpha;
      front.drawImage(tile,Math.round(x-size/2),Math.round(y-size/2),size,size);
      front.globalAlpha=1;
    }
    c.restore();
  }
}

let hadWideEffects=false;
function frame(time) {
  if (paused) { requestAnimationFrame(frame); return; }
  const elapsed = previousTime === null ? 0 : time-previousTime;
  if (typeof recordFrameInterval==='function') recordFrameInterval(elapsed);
  const dt = Math.min(elapsed,60);
  previousTime = time;
  activeTime += elapsed;
  if (!effectDemo) advanceSpawnSchedule();
  if (!effectDemo || storm || postStormRainbows.length) advanceWeather();
  else if (strike) {
    if (activeTime>=strike.end) clearStrike();
    else drawStrike();
  }
  updateWeatherTint(elapsed);
  const opening = basket.sampleOpening(elapsed);
  touchBasketLightning(opening);
  updateBasketScorch(opening);
  if (settings.piratesEnabled && !effectDemo) advancePirates(elapsed,opening);
  for(const f of fish) {
    const previousX = f.x, previousY = f.y;
    const fishElapsed = f.firstFrameMs ?? elapsed;
    f.firstFrameMs = null;
    f.age=Math.min(f.duration,f.age+fishElapsed*fishPace()/1000);
    const t=f.age/f.duration;
    const {x,y,tilt,line}=fishPosition(f,f.age,width,height,sprite);
    f.x=x;
    f.y=y;
    f.airborne=f.cloud ? f.y+sprite*.36>0 : f.y<waterCutoff(f,height,sprite);
    // Start on the first playable frame. Rain can enter from either edge.
    if (f.appearedAt===undefined && f.airborne && y>-sprite*.36 && x>-sprite*.36 && x<width+sprite*.36) {
      f.appearedAt=activeTime;
      f.entryAge=f.age;
    }
    if(f.rainbow) leaveRainbowTrail(f,tilt);
    if (opening && crossesBasket(opening,previousX ?? f.x,previousY ?? f.y,f.x,f.y,line,+f.button.style.zIndex)) {
      catchFish(f,opening);
      continue;
    }
    if(t>=1 || (f.flying && f.y < -sprite*.72)) {
      recordEscape(f.kind);
      resolveStormFish(f,false);
      if (f.flying) f.light.end=activeTime;
      if (!f.cloud && !f.flying) ripples.push({x:f.start+f.travel,y:f.depth,age:0});
      fish.delete(f);
      f.button.remove();
      continue;
    }
    leaveGoldTrail(f,dt,tilt);
    if (f.button.disabled===f.airborne) f.button.disabled=!f.airborne;
    const left=Math.round(f.x-sprite/2), top=Math.round(f.y-sprite/2);
    f.button.style.transform='translate3d('+left+'px,'+top+'px,0)';
    const crop=Math.max(0,top+sprite-line);
    f.button.style.clipPath=crop?'inset(0 0 '+crop+'px 0)':'';
    f.tilt = tilt;
    f.art.style.transform='scaleX('+(f.travel>0?-1:1)+') rotate('+tilt+'deg)';
  }
  if (hadWideEffects) {
    brush.clearRect(0,0,effects.width,effects.height);
  } else {
    // Ordinary jumps only leave small, stationary ripples on this canvas.
    // Clear all their footprints before painting any overlapping ripples.
    for (const r of ripples) {
      const x=Math.round(r.x*effects.width), y=Math.round(r.y*effects.height);
      brush.clearRect(x-13,y-8,29,12);
    }
  }
  hadWideEffects=!!(pops.length || trailSparkles.length || rainbowTrail.length || catchParticles.length || confetti.length || basketSmoke.length);
  drawRipples(dt);
  drawWeatherSky();
  drawGoldTrails(dt);
  drawRainbowTrail();
  drawPops(dt);
  drawCatchEffects(dt);
  drawConfetti();
  drawCatchHitboxes();
  if (zoneInk) drawQuestZones();
  for (const [key,entry] of depthCanvases) {
    if (entry.frame!==effectFrame) { entry.ink.canvas.remove(); depthCanvases.delete(key); }
  }
  effectFrame++;
  if (hoverPointer) updateCatchCursor();
  if (typeof refreshLiveStats==='function') refreshLiveStats();
  requestAnimationFrame(frame);
}
setWeatherMaterials('clear');
resize();
applyProgress(readProgress());
resetLulls(0);
resetSwells(0);
new ResizeObserver(resize).observe(stage);
const scoreObserver=new ResizeObserver(updateCounterLayout);
scoreObserver.observe(stage);
scoreObserver.observe(scoreSample);
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{ previousTime=null; updatePlaytime(); });
window.addEventListener('pagehide',()=>updatePlaytime(true));
window.addEventListener('pageshow',event=>{ if (event.persisted) startPlaytime(); });
startPlaytime();
setInterval(updatePlaytime,10000);
requestAnimationFrame(frame);
