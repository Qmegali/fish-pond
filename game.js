const stage = document.querySelector('main');
const basket = createBasket(stage);
const school = document.querySelector('#school');
const count = document.querySelector('#count');
const goldCount = document.querySelector('#gold-count');
const rainbowCount = document.querySelector('#rainbow-count');
const cloudCount = document.querySelector('#cloud-count');
const effects = document.createElement('canvas');
effects.setAttribute('aria-hidden','true');
Object.assign(effects.style, {position:'absolute', inset:'0', width:'100%', height:'100%', pointerEvents:'none'});
stage.insertBefore(effects,school);
const brush = effects.getContext('2d');
const fish = new Set();
const ripples = [];
const pops = [];
const catchParticles = [];
const rainbowTrail = [];
const rainbowColors = ['#ff526d','#ff9a38','#ffe848','#65df73','#40dce8','#6585ff','#cc67fa'];
const trailSparkles = [];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const settings = {...releaseBalance};

function normalCatches() {
  return score-goldenScore-rainbowScore-cloudScore;
}

function tierPercent(catches,threshold,base,gain,cap,override) {
  if (override !== null) return override;
  return catches < threshold ? 0 : Math.min(cap,base+(catches-threshold)*gain);
}

function spawnBounds() {
  const min = settings.spawnInterval - Math.min(normalCatches()*settings.minPerNormal,settings.minNormalCap)
    - Math.min(goldenScore*settings.minPerGold,settings.minGoldCap)
    - Math.min(rainbowScore*settings.minPerRainbow,settings.minRainbowCap)
    - Math.min(cloudScore*settings.minPerCloud,settings.minCloudCap);
  const earlyCatches = Math.min(score,settings.earlyMaxCatches);
  const middleCatches = Math.min(score-earlyCatches,settings.middleMaxCatches);
  const lateCatches = Math.min(score-earlyCatches-middleCatches,settings.lateMaxCatches);
  const max = settings.spawnMaximum - earlyCatches*settings.earlyMaxPerCatch
    - middleCatches*settings.middleMaxPerCatch - lateCatches*settings.lateMaxPerCatch;
  return {min:Math.max(0,min), max:Math.max(0,min,max)};
}

function spawnChances() {
  const s = settings;
  const cloud = tierPercent(rainbowScore,s.cloudThreshold,s.cloudBase,s.cloudStep,s.cloudCap,s.cloudChanceOverride);
  const rainbow = Math.min(100-cloud,
    tierPercent(goldenScore,s.rainbowThreshold,s.rainbowBase,s.rainbowStep,s.rainbowCap,s.rainbowChanceOverride));
  const golden = Math.min(100-cloud-rainbow,
    tierPercent(normalCatches(),s.catchThreshold,s.chanceBase,s.chanceStep,s.chanceCap,s.chanceOverride));
  return {cloud,rainbow,golden};
}

function spawnRolls() {
  const cap = settings.rollCatchesPerType;
  const eligible = Math.min(normalCatches(),cap) + Math.min(goldenScore,cap)
    + Math.min(rainbowScore,cap) + Math.min(cloudScore,cap);
  const credit = settings.startingExtraRollPercent + eligible*settings.extraRollPercent;
  return {guaranteed:1+Math.floor(credit/100), extraPercent:credit%100};
}

function nextSpawnDelay() {
  const {min,max} = spawnBounds();
  const {guaranteed,extraPercent} = spawnRolls();
  const bonus = extraPercent>0 && Math.random()*100<extraPercent;
  const rolls = guaranteed + Number(bonus);
  // The shortest of n uniform rolls exceeds x with probability (1-x)^n.
  const shortestFraction = -Math.expm1(Math.log1p(-Math.random()) / rolls);
  return min + (max-min)*shortestFraction;
}

function resetSpawnTimer() {
  if (stampCount) nextJump = activeTime + nextSpawnDelay();
}
const {gravity,highestOrigin,lowestOrigin,minPeak,maxPeak} = releaseBalance;
const popRays = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
let width, height, sprite, score = 0;
let goldenScore = 0, rainbowScore = 0, cloudScore = 0;
let nextJump = settings.firstJumpDelay, previousTime = null, lane = 0;
let activeTime = 0, nextStamp = 0, stampCount = 0;
// 101 actual launch timestamps span the latest 100 intervals.
const jumpStamps = new Float64Array(101);

function resize() {
  if (width === stage.clientWidth && height === stage.clientHeight) return;
  width = stage.clientWidth;
  height = stage.clientHeight;
  paintPond(width,height);
  effects.width = pond.width;
  effects.height = pond.height;
  sprite = Math.min(64,Math.max(42,width*.05));
  school.style.setProperty('--sprite',sprite+'px');
}

function catchFish(f,opening=null) {
  if (!fish.has(f)) return;
  fish.delete(f);
  f.button.remove();
  const kind = f.cloud ? 'cloud' : f.rainbow ? 'rainbow' : f.golden ? 'golden' : 'normal';
  changeProgress(counts=>{ counts[kind]++; });
  const rim = settings.basketCatchEffects ? opening : null;
  const x = opening ? Math.max(opening.current.x-opening.halfWidth,Math.min(opening.current.x+opening.halfWidth,f.x)) : f.x;
  const y = opening ? opening.current.y-opening.halfHeight : f.y;
  if (f.cloud || f.rainbow || f.golden) {
    scatterSparkles(x,y,f,rim);
  } else {
    pops.push({x,y,age:0,upperOnly:!!rim});
  }
}

function updateBasket() {
  basket.setAvailable(settings.basketEnabled && rainbowScore >= settings.basketRainbowThreshold);
}

function renderCounters() {
  count.textContent = `${score} fish`;
  goldCount.textContent = `${goldenScore} golden fish`;
  goldCount.hidden = goldenScore === 0;
  rainbowCount.textContent = rainbowScore+' rainbow fish';
  rainbowCount.hidden = rainbowScore === 0;
  cloudCount.textContent = cloudScore+' cloud fish';
  cloudCount.hidden = cloudScore === 0;
  updateBasket();
}

function jumpPath(rainbow,golden,cloud) {
  const direction = Math.random()<.5 ? -1 : 1;
  const edge = Math.min(.2,sprite/(2*width));
  const span = 1-2*edge;
  if (cloud) {
    const distance = span*(.24+Math.random()*.4);
    const left = edge+Math.random()*(span-distance);
    return {start:direction>0 ? left : left+distance,travel:direction*distance,
      dipMargin:.055+Math.random()*.15,duration:settings.cloudMinFlightSeconds+
        Math.random()*(settings.cloudMaxFlightSeconds-settings.cloudMinFlightSeconds)};
  }
  if (rainbow) {
    const floor = maxPeak-settings.rainbowTopHeightFraction*(maxPeak-minPeak);
    // Normal jump heights include the distance from the submerged center to the surface.
    const submerged = sprite*.45;
    const tallestCircle = (span*width/2+submerged)/height;
    const ceiling = Math.max(floor,Math.min(maxPeak,tallestCircle));
    const peakHeight = floor+Math.random()*(ceiling-floor);
    const radius = Math.max(1,peakHeight*height-submerged);
    const distance = Math.min(span,2*radius/width);
    const left = edge+Math.random()*(span-distance);
    return {peakHeight,start:direction>0 ? left : left+distance,travel:direction*distance};
  }
  const zone = [0.29,0.70,0.47,0.77,0.23,0.54][lane++ % 6];
  const distance = Math.min(span,.06+Math.random()*(golden ? .25 : .31));
  const margin = edge+distance/2;
  const center = Math.max(margin,Math.min(1-margin,zone+(Math.random()-.5)*.09));
  return {peakHeight:minPeak+Math.random()*(maxPeak-minPeak),start:center-direction*distance/2,travel:direction*distance};
}

function jump(age=0) {
  jumpStamps[nextStamp] = activeTime;
  nextStamp = (nextStamp+1)%jumpStamps.length;
  stampCount = Math.min(stampCount+1,jumpStamps.length);
  const roll = Math.random()*100;
  const chances = spawnChances();
  const cloud = roll < chances.cloud;
  const rainbow = !cloud && roll < chances.cloud+chances.rainbow;
  const golden = !cloud && !rainbow && roll < chances.cloud+chances.rainbow+chances.golden;
  const button = document.createElement('button');
  button.type = 'button';
  const variant = cloud ? 'cloud' : rainbow ? 'rainbow' : golden ? 'golden' : '';
  button.className = variant ? 'fish '+variant : 'fish';
  button.setAttribute('aria-label', variant ? `Catch ${variant} fish` : 'Catch fish');
  const icon = cloud ? document.querySelector('#cloud-sprite').content.firstElementChild.cloneNode(true)
    : document.createElement('img');
  if (!cloud) {
    icon.src = 'fish.png';
    icon.alt = '';
    icon.draggable = false;
  }
  button.append(icon);
  school.append(button);
  const path = jumpPath(rainbow,golden,cloud);
  const depth = highestOrigin+(lowestOrigin-highestOrigin)*Math.random();
  const f = {button,golden,rainbow,cloud,age,depth,...path,
    duration:path.duration ?? Math.sqrt(8*path.peakHeight/gravity),airborne:false,trailTimer:0};
  fish.add(f);
  if(!cloud && age === 0) ripples.push({x:f.start,y:f.depth,age:0});
  icon.addEventListener('pointerdown',event=>{
    if(f.airborne && event.button===0 && icon.contains(document.elementFromPoint(event.clientX,event.clientY))) catchFish(f);
  });
  button.addEventListener('click',event=>{
    if(f.airborne && event.detail===0) catchFish(f);
  });
  return f;
}

function drawRipples(dt) {
  brush.clearRect(0,0,effects.width,effects.height);
  for(let i=ripples.length-1;i>=0;i--) {
    const r=ripples[i];
    r.age+=dt;
    const t=r.age/1100;
    if(t>=1) { ripples.splice(i,1); continue; }
    const x=Math.round(r.x*effects.width), y=Math.round(r.y*effects.height);
    const rx=Math.round(3+t*10), ry=Math.round(1+t*2);
    brush.fillStyle='#f4f4d8';
    brush.globalAlpha=1-t;
    brush.fillRect(x-rx+3,y-ry,rx*2-6,1);
    brush.fillRect(x-rx+3,y+ry,rx*2-6,1);
    brush.fillRect(x-rx,y-1,2,2);
    brush.fillRect(x+rx-2,y-1,2,2);
    if(t<.45) {
      const lift=Math.round(5*Math.sin(Math.PI*t/.45));
      brush.fillRect(x-rx,y-2-lift,1,2);
      brush.fillRect(x+rx+2,y-3-lift,1,2);
    }
  }
  brush.globalAlpha=1;
}

function drawPops(dt) {
  for(let i=pops.length-1;i>=0;i--) {
    const pop=pops[i];
    pop.age+=dt;
    if(pop.age>=180) { pops.splice(i,1); continue; }
    const x=Math.round(pop.x*effects.width/width);
    const y=Math.round(pop.y*effects.height/height);
    brush.fillStyle='#38554f';
    for(const [dx,dy] of popRays) {
      if (pop.upperOnly && dy>=0) continue;
      const start=dx===0 || dy===0 ? 5 : 3;
      for(let step=start;step<start+3;step++) {
        brush.fillRect(x+dx*step,y+dy*step,1,1);
      }
    }
  }
}

function scatterSparkles(x,y,{rainbow,cloud},rim=null) {
  const offset = Math.random()*Math.PI*2;
  const colors = rainbow ? rainbowColors : ['#fff2b8','#ffdf85','#f4c568'];
  const amount = rainbow ? 56 : 12;
  for(let i=0;i<amount;i++) {
    let angle = rim ? -Math.PI/2+(Math.random()-.5)*1.75 : offset+(i+Math.random()*.5)*Math.PI*2/amount;
    if (cloud && rim) angle = -Math.PI/2+((i+Math.random())/amount-.5)*Math.PI*.94;
    const particle = {
      x, y, dx:Math.cos(angle), dy:Math.sin(angle),
      reach:sprite*(rainbow ? .6+Math.random()*2.1 : .75+Math.random()*.65)*(reduced.matches ? .48 : 1),
      rainbow, color:colors[i%colors.length], glint:i%(rainbow ? 2 : 4)===0,
      age:0, lifetime:(rainbow ? 600 : 400)+Math.random()*(rainbow ? 350 : 200)
    };
    if (cloud) {
      particle.reach *= .65;
      particle.puff = 1.8+Math.random()*1.3;
      particle.lobes = [];
      const count = 3+Math.floor(Math.random()*3);
      const rotation = Math.random()*2*Math.PI;
      for (let j=0;j<count;j++) {
        const a = rotation+(j+Math.random()*.35)*2*Math.PI/count;
        const offset = .48+Math.random()*.35;
        particle.lobes.push({x:Math.cos(a)*offset,y:Math.sin(a)*offset,r:.62+Math.random()*.43});
      }
      particle.lifetime *= 1.7;
    }
    if (rim) {
      const offsetX = Math.max(-rim.halfWidth,Math.min(rim.halfWidth,x-rim.current.x+(Math.random()-.5)*sprite*.09));
      particle.source = rim.current;
      particle.x = offsetX;
      particle.y = -rim.halfHeight;
      particle.lifetime *= .9;
      particle.emitAt = cloud ? activeTime : activeTime+i*(rainbow ? 220 : 140)/(amount-1);
    }
    catchParticles.push(particle);
  }
}

function drawCatchParticles(dt) {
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
    if (p.emitAt !== undefined) {
      px = p.x+2*p.dx*p.reach*t;
      const lift = p.puff ? t*(2-t) : 4*t*(1-t);
      py = p.y+p.dy*p.reach*lift;
    } else {
      const distance = 1.35*(sprite*.13 + p.reach*(1-(1-t)**2));
      px = p.x+p.dx*distance;
      py = p.y+p.dy*distance;
    }
    if (p.puff) py -= sprite*.28*t;
    const x = Math.round(px*effects.width/width);
    const y = Math.round(py*effects.height/height);
    brush.globalAlpha = Math.min(1,(1-t)*4);
    if (p.puff) {
      const r = p.puff*(.8+.45*t);
      brush.globalAlpha = .84*(1-t*t);
      for (const highlight of [false,true]) {
        brush.fillStyle = highlight ? '#fffefa' : '#d9e7ee';
        brush.beginPath();
        for (const lobe of p.lobes) {
          const cx=x+lobe.x*r, cy=y+lobe.y*r-(highlight ? .22*r : 0);
          const radius=lobe.r*r*(highlight ? .87 : 1);
          brush.moveTo(cx+radius,cy);
          brush.arc(cx,cy,radius,0,Math.PI*2);
        }
        brush.fill();
      }
      continue;
    }
    brush.fillStyle = !p.rainbow && t<.72 ? '#e4ba68' : p.color;
    const size = t<.65 ? 2 : 1;
    brush.fillRect(x,y,size,size);
    brush.fillStyle = p.color;
    if(t<.72) {
      brush.fillRect(x+Math.round(p.dx),y+Math.round(p.dy),1,1);
    }
    if(p.glint && t>.15 && t<.55) {
      brush.fillRect(x-2,y,5,1);
      brush.fillRect(x,y-2,1,5);
      brush.fillStyle='#fff8dc';
      brush.fillRect(x,y,1,1);
    }
  }
  brush.globalAlpha=1;
}

function leaveGoldTrail(f,dt) {
  if(!f.golden || !f.airborne) return;
  f.trailTimer-=dt;
  if(f.trailTimer>0) return;
  f.trailTimer+=reduced.matches ? 90 : 55;
  trailSparkles.push({
    x:f.x-Math.sign(f.travel)*sprite*.32, y:f.y+(Math.random()-.5)*sprite*.15,
    age:0, lifetime:240+Math.random()*120, glint:Math.random()<.45
  });
}

function drawGoldTrails(dt) {
  for(let i=trailSparkles.length-1;i>=0;i--) {
    const p=trailSparkles[i];
    p.age+=dt;
    const t=p.age/p.lifetime;
    if(t>=1) { trailSparkles.splice(i,1); continue; }
    const x=Math.round(p.x*effects.width/width), y=Math.round(p.y*effects.height/height);
    brush.globalAlpha=1-t;
    brush.fillStyle='#e6bc67';
    if(p.glint && t<.65) {
      brush.fillRect(x-1,y,3,1);
      brush.fillRect(x,y-1,1,3);
    }
    brush.fillStyle='#fff1b3';
    brush.fillRect(x,y,1,1);
  }
  brush.globalAlpha=1;
}

function leaveRainbowTrail(f,tilt) {
  // The silhouette's fins span 14.8% to 85.5% of the sprite height.
  const halfSpan = sprite*.707/2;
  const line = f.depth*height;
  const rimSpan = Math.sign(f.travel)*halfSpan;
  if (f.y >= line) {
    if (f.lastTrailPoint && f.age >= f.duration/2) {
      const end = {x:(f.start+f.travel)*width,y:line,dx:-rimSpan,dy:0};
      rainbowTrail.push({from:f.lastTrailPoint,to:end,born:activeTime});
      f.lastTrailPoint = null;
    }
    return;
  }
  const angle = tilt*Math.PI/180;
  const center = {x:f.x,y:f.y,dx:Math.sign(f.travel)*Math.sin(angle)*halfSpan,dy:Math.cos(angle)*halfSpan};
  const from = f.lastTrailPoint ?? {x:f.start*width,y:line,dx:rimSpan,dy:0};
  rainbowTrail.push({from,to:center,born:activeTime});
  f.lastTrailPoint = center;
}

function drawRainbowTrail() {
  const lifetime = reduced.matches ? 1600 : 2800;
  while (rainbowTrail.length && activeTime-rainbowTrail[0].born >= lifetime) rainbowTrail.shift();
  const sx = effects.width/width, sy = effects.height/height;
  for (const {from,to,born} of rainbowTrail) {
    brush.globalAlpha = Math.min(1,(1-(activeTime-born)/lifetime)/.45);
    for (let i=0;i<rainbowColors.length;i++) {
      const top = 2*i/rainbowColors.length-1;
      const bottom = 2*(i+1)/rainbowColors.length-1;
      brush.fillStyle = rainbowColors[i];
      brush.beginPath();
      brush.moveTo(Math.round((from.x+from.dx*top)*sx),Math.round((from.y+from.dy*top)*sy));
      brush.lineTo(Math.round((to.x+to.dx*top)*sx),Math.round((to.y+to.dy*top)*sy));
      brush.lineTo(Math.round((to.x+to.dx*bottom)*sx),Math.round((to.y+to.dy*bottom)*sy));
      brush.lineTo(Math.round((from.x+from.dx*bottom)*sx),Math.round((from.y+from.dy*bottom)*sy));
      brush.fill();
    }
  }
  brush.globalAlpha = 1;
}

function advanceSpawnSchedule() {
  // Keep overdue jumps on the clock if a stalled frame exceeds the work limit.
  for (let spawned=0; spawned<64 && nextJump<=activeTime; spawned++) {
    jump().firstFrameMs = activeTime-nextJump;
    const delay = nextSpawnDelay();
    if (delay===0 && spawnBounds().max===0) {
      nextJump = activeTime; // All-zero debug intervals allow one spawn per frame.
      break;
    }
    nextJump += delay;
  }
}

function frame(time) {
  const elapsed = previousTime === null ? 0 : time-previousTime;
  const dt = Math.min(elapsed,60);
  previousTime = time;
  activeTime += elapsed;
  const previousStamp = nextStamp;
  advanceSpawnSchedule();
  const opening = basket.sampleOpening();
  for(const f of fish) {
    const previousX = f.x, previousY = f.y;
    const fishElapsed = f.firstFrameMs ?? elapsed;
    f.firstFrameMs = null;
    f.age=Math.min(f.duration,f.age+fishElapsed*(reduced.matches ? .63 : 1)/1000);
    const t=f.age/f.duration;
    const line=f.cloud ? Infinity : f.depth*height;
    let across=t, tilt=(1-2*t)*38;
    if (f.cloud) {
      const sky=-sprite*.6;
      const lowest=(highestOrigin-maxPeak+f.dipMargin)*height+sprite*.45;
      f.y=sky+(lowest-sky)*Math.sin(Math.PI*t);
      across=t*t*(3-2*t);
      tilt=-18*Math.cos(Math.PI*t);
    } else if (f.rainbow) {
      // Approach and leave the visible arc vertically at its two splash points.
      const submerged=sprite*.45, radius=Math.max(1,f.peakHeight*height-submerged);
      const pathDistance=t*(2*submerged+Math.PI*radius)-submerged;
      const angle=Math.max(0,Math.min(Math.PI,pathDistance/radius));
      const sin=Math.sin(angle), cos=Math.cos(angle);
      across=(1-cos)/2;
      const aboveSurface=Math.min(pathDistance,Math.PI*radius-pathDistance,radius*sin);
      f.y=line-aboveSurface;
      tilt=Math.atan2(radius*cos,Math.abs(f.travel)*width*sin/2)*180/Math.PI;
    } else {
      f.y=line+sprite*.45-4*f.peakHeight*height*t*(1-t);
    }
    f.x=(f.start+f.travel*across)*width;
    if(f.rainbow) leaveRainbowTrail(f,tilt);
    if (opening && crossesBasket(opening,previousX ?? f.x,previousY ?? f.y,f.x,f.y,line)) {
      catchFish(f,opening);
      continue;
    }
    if(t>=1) {
      if (!f.cloud) ripples.push({x:f.start+f.travel,y:f.depth,age:0});
      fish.delete(f);
      f.button.remove();
      continue;
    }
    f.airborne=f.cloud ? f.y+sprite*.36>0 : f.y+sprite*.32<line;
    leaveGoldTrail(f,dt);
    f.button.disabled=!f.airborne;
    f.button.style.transform='translate('+Math.round(f.x-sprite/2)+'px,'+Math.round(f.y-sprite/2)+'px)';
    const crop=Math.max(0,f.y+sprite/2-line);
    f.button.style.clipPath=crop?'inset(0 0 '+crop+'px 0)':'';
    f.button.style.setProperty('--facing','scaleX('+(f.travel>0?-1:1)+') rotate('+tilt+'deg)');
  }
  drawRipples(dt);
  drawGoldTrails(dt);
  drawRainbowTrail();
  drawPops(dt);
  drawCatchParticles(dt);
  if (previousStamp!==nextStamp && document.querySelector('#debug').open) showProgression();
  requestAnimationFrame(frame);
}
resize();
applyProgress(readProgress());
new ResizeObserver(resize).observe(stage);
document.addEventListener('visibilitychange',()=>{ previousTime=null; });
requestAnimationFrame(frame);
