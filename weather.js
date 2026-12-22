const overcast = document.querySelector('#overcast');
const stormTargets = document.querySelector('#storm-targets');
const stormFlash=document.querySelector('#storm-flash');
const weatherSky = document.querySelector('#weather-sky');
const skyInk = weatherSky.getContext('2d');
const cloudBank = document.querySelector('#front-cloud');
const flyingLights = [];
const rayTexture = document.createElement('canvas');
let hadSkyEffects=false;
let nextStormCheck=null, storm=null, strike=null;
let chargedForStrike=null, strikeNumber=0;
const basketButton=document.querySelector('#basket');
function setBasketCharge(next) {
  chargedForStrike=next;
  basketButton.classList.toggle('electrified',next!==null);
}
const postStormRainbows=[];

// Shadow, body, soft light, and rim are shared by sprites and their catch particles.
const weatherMaterials={
  clear:{cloud:['#bacdd8','#d8e6ed','#f5f9fa','#fffefa'],water:['#90c3b7','#a4d0c3','#b8ddcf','#e8fbee']},
  rain:{cloud:['#647e99','#849cb0','#a6bac6','#d3dedc'],water:['#65a7b2','#78b6c0','#94c7cc','#d6f7f2']},
  thunder:{cloud:['#495979','#697e99','#8d9eb4','#bac8cf'],water:['#548f9f','#68a2b2','#80b4c1','#bce9eb']}
};
const materials={cloud:weatherMaterials.clear.cloud,water:[...weatherMaterials.clear.water]};
const waterChannels=['clear','rain','thunder'].map(weather=>weatherMaterials[weather].water.map(
  color=>color.slice(1).match(/../g).map(pair=>parseInt(pair,16))));
const cloudTintMatrix=document.querySelector('#cloud-live-tint feColorMatrix');
const cloudTintEndpoints=['rain','thunder'].map(weather=>
  Array.from(document.querySelector('#cloud-'+weather+'-tint feComponentTransfer').children,
    channel=>({gain:channel.slope.baseVal-1,offset:channel.intercept.baseVal})));
let rainTint=0, thunderTint=0;

function updateWeatherTint(elapsed) {
  let rain, thunder;
  if (storm) {
    // A preview can replace a storm mid-fade. Blend from its visible tint directly.
    const enter=Math.max(0,Math.min(1,(activeTime-storm.start)/650));
    const cover=Number(overcast.style.opacity);
    rain=storm.initialRain*(1-enter)+(storm.thunder ? 0 : cover);
    thunder=storm.initialThunder*(1-enter)+(storm.thunder ? cover : 0);
  } else {
    const clearStep=elapsed/850;
    rain=Math.max(0,rainTint-clearStep);
    thunder=Math.max(0,thunderTint-clearStep);
  }
  if (rain===rainTint && thunder===thunderTint) return;
  rainTint=rain;
  thunderTint=thunder;
  const matrix=[1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,1,0];
  for (let i=0;i<3;i++) {
    const rain=cloudTintEndpoints[0][i], thunder=cloudTintEndpoints[1][i];
    matrix[6*i]+=rain.gain*rainTint+thunder.gain*thunderTint;
    matrix[5*i+4]=rain.offset*rainTint+thunder.offset*thunderTint;
  }
  cloudTintMatrix.setAttribute('values',matrix.join(' '));
  const [clearWater,rainWater,thunderWater]=waterChannels;
  clearWater.forEach((base,i)=>{
    const rgb=base.map((v,c)=>Math.round(v+(rainWater[i][c]-v)*rain+(thunderWater[i][c]-v)*thunder));
    const color='rgb('+rgb.join(',')+')';
    if (materials.water[i]===color) return;
    materials.water[i]=color;
    stage.style.setProperty('--water-'+i,color);
  });
}

function setWeatherMaterials(weather) {
  stage.dataset.weather=weather;
  materials.cloud=weatherMaterials[weather].cloud;
  for (const [name,colors] of Object.entries(materials)) {
    colors.forEach((color,i)=>stage.style.setProperty('--'+name+'-'+i,color));
  }
}

function paintStorm() {
  paintPond(width,height,overcast,storm.thunder ? 'thunder' : 'rain');
  const unit = sprite*pond.width/width;
  const w = cloudBank.width = pond.width+Math.ceil(unit*2);
  cloudBank.height = Math.ceil(unit*1.9);
  const c = cloudBank.getContext('2d');
  setWeatherMaterials(storm.thunder ? 'thunder' : 'rain');
  const colors=materials.cloud;
  let seed = storm.cloudSeed;
  function random() { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
  // Overlapping scallops share a silver lower rim and cooler, deeper upper folds.
  const billows=[];
  for (let x=-unit;x<w+unit;) {
    const rx = unit*(.52+random()*.85), ry = unit*(.37+random()*.30);
    const y = unit*(.12+.16*Math.sin(x/(unit*2))+.13*random());
    billows.push({x,y,rx,ry});
    x+=rx*(.65+random()*.25);
  }
  // Each receding band has its own scallops and slow undulation. Reusing the
  // foreground profile here makes its peaks line up vertically in the distance.
  const back=overcast.getContext('2d'), horizon=Math.min(pond.height*.35,unit*5.7);
  const backColors=storm.thunder ? ['#7688a0','#8395ab','#96a6b9','#aab9c5'] :
    ['#8da7b9','#9ab0be','#aec1ca','#c1d0d3'];
  back.save();
  for (const depth of [.22,.27,.33,.40,.48,.57,.67,.78,.90]) {
    const bandUnit=unit*depth, phase=random()*Math.PI*2;
    const spacing=unit*(2.4+random()*2.6), center=horizon*(1-depth)+bandUnit*(random()-.5)*.34;
    const row=[];
    for (let x=-2*bandUnit;x<pond.width+2*bandUnit;) {
      const rx=bandUnit*(.72+random()*1.04), ry=bandUnit*(.54+random()*.55);
      const y=center+bandUnit*(.27*Math.sin(x/spacing+phase)+.17*(random()-.5));
      row.push({x,y,rx,ry});
      x+=rx*(.64+.24*random());
    }
    back.globalAlpha=.27+.52*depth;
    paintCloudBank(back,row,backColors);
  }
  back.restore();
  paintCloudBank(c,billows,colors);
  const pixels=c.getImageData(0,0,w,cloudBank.height).data;
  const scale=width/pond.width;
  cloudBank.style.width=w*scale+'px';
  cloudBank.style.height=cloudBank.height*scale+'px';
  // Match pointer coverage to the stepped lip so an exposed fish remains clickable.
  const edge=['0 0'];
  let last=-1;
  for (let x=0;x<w;x++) {
    let y=cloudBank.height;
    while (y && pixels[((y-1)*w+x)*4+3]<32) y--;
    if (y!==last) {
      if (last>=0) edge.push(x*scale+'px '+last*scale+'px');
      edge.push(x*scale+'px '+y*scale+'px');
      last=y;
    }
  }
  edge.push('100% '+last*scale+'px','100% 0');
  cloudBank.style.clipPath='polygon('+edge.join(',')+')';
}

function paintCloudBank(c,billows,colors) {
  for (let band=3;band>=0;band--) {
    c.fillStyle=colors[band];
    for (const {x,y,rx,ry} of billows) {
      const lift=[.53,.29,.075,0][band]*ry;
      c.beginPath();
      c.ellipse(x+lift*.32,y-lift,rx,ry,0,0,2*Math.PI);
      c.fill();
    }
  }
}

function prepareRayTexture(pixelRatio) {
  // Sample the fan once at display resolution. Subpixel alpha dithering breaks up
  // the visible horizontal contours of an 8-bit transparent gradient.
  const h=rayTexture.height=Math.ceil(sprite*2.6*pixelRatio);
  const topHalf=sprite*1.05*pixelRatio;
  const w=rayTexture.width=Math.ceil(2*(topHalf+h));
  const ink=rayTexture.getContext('2d'), image=ink.createImageData(w,h);
  const bands=[[-.58,.13,.26],[-.04,.16,.35],[.60,.11,.23]];
  let noise=713;
  for (let y=0;y<h;y++) {
    const t=(y+.5)/h, fall=(1-t)**.95*Math.min(1,t/.065);
    const halfWidth=topHalf+y+.5; // One pixel wider on each side per pixel down.
    for (let x=0;x<w;x++) {
      const u=(x+.5-w*.5)/halfWidth;
      const edge=Math.min(1,Math.max(0,(1-Math.abs(u))/.22));
      let density=.65*edge*edge*(3-2*edge);
      for (const [center,spread,strength] of bands) density+=strength*Math.exp(-((u-center)**2)/(2*spread**2));
      const i=4*(y*w+x);
      image.data[i]=255; image.data[i+1]=248; image.data[i+2]=215;
      noise=(Math.imul(noise,1664525)+1013904223)>>>0;
      image.data[i+3]=Math.floor(255*fall*density*edge+noise/4294967296);
    }
  }
  ink.putImageData(image,0,0);
}

function drawWeatherSky() {
  if (!storm && !flyingLights.length && !hadSkyEffects) return;
  hadSkyEffects=!!storm || flyingLights.length>0;
  const c=skyInk, density=weatherSky.width/width;
  c.clearRect(0,0,weatherSky.width,weatherSky.height);
  cloudBank.hidden=!storm;
  if (storm) {
    const cover=Math.max(0,Math.min(1,(activeTime-storm.start)/750,(storm.end-activeTime)/850));
    const drift=sprite*(.5+.4*Math.sin((activeTime-storm.start)/4000));
    const top=(cover-1)*cloudBank.height*width/pond.width;
    cloudBank.style.transform='translate('+Math.round(-drift)+'px,'+Math.round(top)+'px)';
  }
  for (let i=flyingLights.length-1;i>=0;i--) {
    const light=flyingLights[i];
    const fadeIn=Math.min(1,((light.end ?? activeTime)-light.start)/950);
    const fadeOut=light.end===null ? 1 : Math.max(0,1-(activeTime-light.end)/1200);
    if (!fadeOut) { flyingLights.splice(i,1); continue; }
    c.save();
    c.globalAlpha=fadeIn*fadeIn*(3-2*fadeIn)*fadeOut;
    const left=Math.round(light.x*weatherSky.width-rayTexture.width/2);
    c.drawImage(rayTexture,left,-Math.ceil(sprite*density*.16));
    c.restore();
  }
}

function weatherChances() {
  const s=settings;
  const flyingBeyondUnlock=flyingScore-s.stormFlyingThreshold;
  const stormFraction=Math.min(1,Math.max(0,flyingBeyondUnlock)/s.stormGrowthCatches);
  const rainFraction=Math.min(1,sessionProgress.rain/s.thunderGrowthCatches);
  const chance=s.stormChanceBase+(s.stormChanceCap-s.stormChanceBase)*stormFraction;
  const thunder=s.thunderChanceBase+(s.thunderChance-s.thunderChanceBase)*rainFraction;
  const player=sessionProgress.player;
  const rod=player.wearing==='rod';
  const storms=player.wearing==='fisher' ? 1+hatBonus(player,'spawn')/100 :
    hatBonus(player,rod ? 'storm' : 'rain') || 1;
  const thunderBonus=rod ? hatBonus(player,'thunder') : 0;
  return {
    storm:flyingBeyondUnlock<0 ? 0 : Math.min(100,chance*storms),
    thunder:Math.min(100,thunder*(thunderBonus || 1))
  };
}

// Fish retain their own storm's tally until caught or gone. A storm can end
// with rain still falling, or with a late jump or pirate ship still in play.
function rainstormTally() {
  return {rain:0,falling:0,caught:0,others:0,othersWithHat:0,allWithHat:true};
}

function trackStormFish(f,launch=activeTime) {
  if (!storm?.tally || launch<storm.start || launch>=storm.end) return;
  const tally=f.rainstorm=storm.tally;
  if (f.kind==='rain') {
    tally.rain++;
    tally.falling++;
  } else tally.others++;
}

function resolveStormFish(f,caught) {
  const tally=f.rainstorm;
  if (!tally) return;
  const player=sessionProgress.player;
  const tier=player.wearing==='umbrella' ? hatTier(player,'umbrella') : -1;
  if (f.kind==='rain') {
    tally.falling--;
    if (caught) {
      tally.caught++;
      if (tier!==2) tally.allWithHat=false;
    }
  } else if (caught && tier===0) tally.othersWithHat++;
  settleRainstorm(tally);
}

function settleRainstorm(tally) {
  if (!tally.closed || tally.falling || tally.settled) return;
  const perfect=tally.rain>0 && tally.caught===tally.rain;
  const onlyOthers=!tally.caught && tally.others>0 && tally.othersWithHat===tally.others;
  if (!onlyOthers && !perfect) return;
  tally.settled=true;
  if (perfect) {
    tally.celebrated=true;
    celebrateMilestone();
  }
  changeProgress(({player,stats})=>{
    if (perfect) stats.perfectRainstorms++;
    const step=hatQuests.umbrella.steps[hatTier(player,'umbrella')];
    const qualifies=onlyOthers ? step?.storm==='nonRain' : tally.allWithHat && step?.storm==='rain';
    if (player.wearing==='umbrella' && qualifies) player.umbrellaProgress++;
    else if (!perfect) return false;
  },()=>{ if (debugPanel.open) showHatQuests(); });
}

function startStorm(start,thunder,preview=false) {
  clearStrike();
  setBasketCharge(null);
  storm = {
    start, end:start+secondsBetween(settings.stormDurationMin,settings.stormDurationMax),
    tally:thunder ? null : rainstormTally(),
    initialRain:rainTint, initialThunder:thunderTint,
    thunder, preview, lane:Math.random(), cloudSeed:Math.random()*4294967296,
    nextRain:start+1000*settings.rainStartDelay/sharkSpawnRate(),
    nextStrike:thunder ? start+secondsBetween(settings.firstStrikeMin,settings.firstStrikeMax)/sharkSpawnRate() : Infinity
  };
  paintStorm();
  nextStormCheck=null;
}

// Distances above the screen and below the waterline, in sprite heights.
const rainEntry=.65, rainExit=.5;
function dropRainFish(launch) {
  const depth = highestOrigin+(.5+.5*Math.random())*(lowestOrigin-highestOrigin);
  const padding=sprite*(rainEntry+rainExit);
  const fall=depth*height+padding;
  const minVisible=.70;
  if (depth*height<minVisible*fall) return null;
  // For a straight fall, time and distance fractions match. Bound the start
  // so the center spends at least minVisible inside both axes at once.
  // Only steepen the angle if the pond is too narrow for a full crossing.
  const travel=Math.min(.50*fall/width,1/minVisible);
  const entersTop=sprite*rainEntry/fall, reachesWater=1-sprite*rainExit/fall;
  const first=-(reachesWater-minVisible)*travel;
  const last=1-(entersTop+minVisible)*travel;
  // Leave space between consecutive paths, but allow runs on the same side.
  storm.lane=(storm.lane+.18+Math.random()*.64)%1;
  const start=first+storm.lane*(last-first);
  const referenceDrop=(highestOrigin+lowestOrigin)*.5*height+padding;
  const fallSeconds=secondsBetween(settings.rainFlightMin,settings.rainFlightMax)/1000;
  const speed=referenceDrop/fallSeconds;
  return addFish({kind:'rain',start,travel,
    depth,age:0,duration:fall/speed,firstFrameMs:activeTime-launch,airborne:false},launch);
}

function clearStrike() {
  // Replacing or canceling a live storm is not an escape.
  if (strike && activeTime>=strike.end) {
    const missed=strike.pieces.filter(piece=>!piece.caught).length;
    if (missed) recordEscape('lightning',missed);
  }
  if (strike && chargedForStrike===strike.number) setBasketCharge(null);
  stormFlash.style.opacity=0;
  strike?.button.remove();
  strike = null;
}

function lightningFork(x,y,side,top,bottom,segments) {
  function limb(sx,sy,angle,length,steps) {
    let path='M'+sx+' '+sy, px=sx, py=sy;
    const joints=[];
    for (let i=1;i<=steps;i++) {
      const direction=angle+(Math.random()-.5)*.92;
      const stride=length/steps*(.65+Math.random()*.7);
      const nx=px+Math.cos(direction)*stride;
      const ny=Math.max(top,Math.min(bottom,py+Math.sin(direction)*stride));
      path+=' L'+nx+' '+ny;
      segments.push([[px,py],[nx,ny]]);
      px=nx; py=ny;
      joints.push([px,py]);
    }
    return {path,joints};
  }
  const slant=.18+Math.random()*.35;
  const angle=side>0 ? slant : Math.PI-slant;
  const length=Math.min(sprite*(1.6+Math.random()*1.15),side>0 ? width-x : x);
  const trunk=limb(x,y,angle,length,4+Math.floor(Math.random()*4));
  const joint=trunk.joints[1+Math.floor(Math.random()*(trunk.joints.length-2))];
  const split=-side*(.85+Math.random()*.34);
  return trunk.path+' '+limb(...joint,angle+split,length*(.36+Math.random()*.34),3).path;
}

function spaceLightningForks(pieces,water) {
  const forks=pieces.map(()=>'');
  const bands=Math.max(1,Math.floor(water/(sprite*2.1)));
  const bandHeight=water/bands;
  let preferred=Math.random()<.5 ? -1 : 1;
  for (let i=0;i<bands;i++) {
    const top=i*bandHeight, bottom=top+bandHeight;
    const target=top+bandHeight*(.38+.24*Math.random());
    let best=null;
    for (let j=0;j<pieces.length;j++) {
      const [x,y]=pieces[j].bend;
      if (y<top+bandHeight*.12 || y>bottom-bandHeight*.12) continue;
      for (const side of [preferred,-preferred]) {
        // Prefer the outside of folded sections so forks emerge into open sky.
        let obstruction=0;
        for (const other of pieces) {
          const [ox,oy]=other.bend;
          if (Math.abs(oy-y)<sprite*.85) obstruction=Math.max(obstruction,side*(ox-x));
        }
        const room=side>0 ? width-x : x;
        const score=-Math.abs(y-target)-obstruction*2-Math.max(0,2.5*sprite-room)*2+
          (side===preferred ? .8*sprite : 0);
        if (!best || score>best.score) best={index:j,x,y,side,score};
      }
    }
    if (!best) continue;
    forks[best.index]=lightningFork(best.x,best.y,best.side,top+2,bottom-2,pieces[best.index].segments);
    preferred=-best.side;
  }
  return forks;
}

// The glow is soft enough to paint at quarter resolution. Keep the steady halo
// separate so fading the flash never needs to blur the whole SVG again.
function boltGlow(button,line,forks,flashWidth,impactX,impactY) {
  const channel=new Path2D(line);
  function layer() {
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(width/4);
    canvas.height=Math.ceil(height/4);
    button.prepend(canvas);
    const c=canvas.getContext('2d');
    c.scale(canvas.width/width,canvas.height/height);
    // Draw only the blurred shadow on the canvas, leaving the crisp edge to SVG.
    c.translate(-2*width,0);
    c.shadowOffsetX=2*canvas.width;
    c.lineJoin=c.lineCap='round';
    return c;
  }
  function stroke(c,path,size,color,blur) {
    c.lineWidth=size;
    c.shadowColor=c.strokeStyle=color;
    c.shadowBlur=blur/4;
    c.stroke(path);
  }
  const steady=layer(), burst=layer();
  stroke(steady,channel,30,'#ffeca6',18);
  stroke(steady,new Path2D(forks),4,'#fffddd',8);
  stroke(burst,channel,flashWidth+12,'#fff8b9',28);
  channel.lineTo(impactX,impactY);
  stroke(burst,channel,flashWidth+42,'#ffe6a0',48);
  return burst.canvas;
}

function lightningBend() {
  // A fair sign and a square-root magnitude give a V-shaped density around level.
  const direction=Math.random()<.5 ? -1 : 1;
  return direction*.055*Math.sqrt(Math.random());
}

function flashLightning(start) {
  const button = document.querySelector('#lightning-sprite').content.firstElementChild.cloneNode(true);
  const svg = button.firstElementChild;
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  const water=height*(settings.strikeDepthMin+Math.random()*(settings.strikeDepthMax-settings.strikeDepthMin))/100;
  if (water<=0) return;
  stormTargets.style.zIndex=pondLayer(water/height);
  const spread=Math.min(width*.62,water*.65);
  const center=spread/2+sprite*.5+Math.random()*Math.max(0,width-spread-sprite);
  const facing=Math.random()<.5 ? -1 : 1;
  const offset=lightningBend();
  const points=[[.45,0],[-.38,.515+offset],[.34,.515-offset],[-.5,1]].map(([x,y])=>[center+x*spread*facing,y*water]);
  const [impactX,impactY]=points[3];
  const lastDx=impactX-points[2][0], lastDy=impactY-points[2][1], lastLength=Math.hypot(lastDx,lastDy);
  const ux=lastDx/lastLength, uy=lastDy/lastLength;
  const bareLength=Math.min(sprite*.92,lastLength*.60);
  const rootX=impactX-ux*bareLength, rootY=impactY-uy*bareLength;
  const pieces=[];
  const channel=[];
  function pathLayer(className) {
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('class',className);
    svg.append(path);
    return path;
  }
  const corona=pathLayer('bolt-corona');
  const branches=pathLayer('bolt-forks');
  const bodies=document.createElementNS(svg.namespaceURI,'g');
  const core=pathLayer('bolt-core'), filament=pathLayer('bolt-filament');
  const hitAreas=document.createElementNS(svg.namespaceURI,'g');
  svg.append(hitAreas,bodies);
  const flash=pathLayer('bolt-flash');
  const flashWidth=sprite*.98;
  flash.setAttribute('stroke-width',flashWidth);
  function makeTip(css,width) {
    const tip=document.createElementNS(svg.namespaceURI,'polygon');
    tip.setAttribute('class',css);
    const half=Math.min(bareLength*.55,width/2);
    tip.setAttribute('points',[[rootX-uy*half,rootY+ux*half],[impactX,impactY],[rootX+uy*half,rootY-ux*half]].map(p=>p.join(',')).join(' '));
    return tip;
  }
  svg.insertBefore(makeTip('bolt-tip',23),bodies);
  const flashTip=makeTip('bolt-flash-tip',flashWidth);
  svg.append(flashTip);
  const zones=document.createElementNS(svg.namespaceURI,'g');
  zones.classList.add('bolt-zones');
  svg.append(zones);
  points[3]=[rootX,rootY];
  for (let i=1;i<points.length;i++) {
    const [x,y]=points[i-1], dx=points[i][0]-x, dy=points[i][1]-y;
    const length=Math.hypot(dx,dy);
    const lastLeg=i===points.length-1;
    const n=Math.max(1,Math.ceil(length/(sprite*.9)+(lastLeg ? .5 : 0)));
    const spans=lastLeg ? n-.5 : n;
    // The artwork faces left. Mirror rightward legs so the dorsal fin stays up.
    const angle=Math.atan2(-dy,Math.abs(dx))*180/Math.PI;
    const flip=dx>0 ? -1 : 1;
    for (let j=0;j<n;j++) {
      const t=(j+.5)/spans;
      const body=document.createElementNS(svg.namespaceURI,'use');
      body.setAttribute('href','#lightning-fish-art');
      const bodySize=lastLeg && j===n-1 ? Math.min(sprite,bareLength/.92) : sprite;
      const scale=bodySize/100;
      body.setAttribute('transform',`translate(${x+dx*t} ${y+dy*t}) scale(${flip*scale} ${scale}) rotate(${angle}) translate(-50 -50)`);
      body.classList.add('strike');
      body.dataset.piece=pieces.length;
      const cx=x+dx*t, cy=y+dy*t;
      const kink=i===3 && j===n-1 ? 0 : (Math.random()-.5)*Math.min(sprite*.36,length*.3);
      const bendX=cx-kink*dy/length, bendY=cy+kink*dx/length;
      const end=Math.min(1,(j+1)/spans);
      const tipX=x+dx*end, tipY=y+dy*end;
      channel.push(`L${bendX} ${bendY} ${tipX} ${tipY}`);

      const origin='M'+(x+dx*j/spans)+' '+(y+dy*j/spans);
      const hit=document.createElementNS(svg.namespaceURI,'path');
      hit.setAttribute('class','bolt-hit');
      hit.dataset.piece=pieces.length;
      const bend=[bendX,bendY];
      pieces.push({body,hit,origin,bend,center:[cx,cy],caught:false,
        segments:[[[x+dx*j/spans,y+dy*j/spans],bend],[bend,[tipX,tipY]]]});
    }
  }
  const forks=spaceLightningForks(pieces,water);
  pieces[pieces.length-1].segments.push([[rootX,rootY],[impactX,impactY]]);
  // Assemble the entire strike before attaching it, including every catch target.
  pieces.forEach((piece,i)=>{
    piece.hit.setAttribute('d',piece.origin+channel[i]+' '+forks[i]);
    hitAreas.append(piece.hit);
    bodies.append(piece.body);
  });
  const line=`M${points[0][0]} ${points[0][1]}`+channel.join('');
  for (const layer of [corona,core,filament,flash]) layer.setAttribute('d',line);
  const forkPath=forks.join(' ');
  branches.setAttribute('d',forkPath);
  const glow=boltGlow(button,line,forkPath,flashWidth,impactX,impactY);
  const activeEnd=start+settings.strikeDuration;
  const fade=settings.strikeFade;
  const bolt={total:pieces.length,caught:0};
  const appearedAt=activeTime;
  function catchStrike(event) {
    if (paused || strike?.button!==button || activeTime>=strike.end) return;
    const pointer=event.type==='pointerdown';
    const target=pointer ? event.target.closest('[data-piece]') : bodies.lastElementChild;
    if (!target) return;
    const piece=pieces[Number(target.dataset.piece)];
    if (piece.caught || !piece.body.isConnected) return;
    const bounds=pointer && svg.getBoundingClientRect();
    const x=pointer ? event.clientX-bounds.left : piece.center[0]*width/svg.viewBox.baseVal.width;
    const y=pointer ? event.clientY-bounds.top : piece.center[1]*height/svg.viewBox.baseVal.height;
    collect(piece,x,y,true);
  }
  function collect(piece,x,y,byHand) {
    if (piece.caught) return;
    piece.caught=true;
    piece.body.remove();
    piece.hit.remove();
    piece.margin?.remove();
    piece.zone?.remove();
    const surge=pathLayer('bolt-surge'), box=svg.viewBox.baseVal;
    surge.style.opacity=settings.catchFlashPercent/100;
    surge.setAttribute('d',piece.origin+' L'+piece.bend.join(' ')+' L'+(x*box.width/width)+' '+(y*box.height/height));
    surge.setAttribute('pathLength','1');
    surge.setAttribute('stroke-dasharray','.25 2');
    strike.surges.push({path:surge,start:activeTime});
    scatterCrackles(x,y,strike.depth);
    drawStrike();
    recordCatch('lightning',{appearanceAge:activeTime-appearedAt,bolt,byHand});
  }
  button.addEventListener('pointerdown',event=>{
    if (event.button!==0) return;
    event.stopPropagation();
    catchStrike(event);
  });
  button.addEventListener('click',event=>{ if (event.detail===0) catchStrike(event); });
  stormTargets.append(button);
  strike = {number:++strikeNumber,depth:water/height,collect,button,bodies,zones,pieces,
    surges:[],start,activeEnd,end:activeEnd+fade,fade,flash,flashTip,glow,svg};
  updateStrikeMargin();
  if (settings.piratesEnabled) strikePirateShips(impactX,impactY/height);
  drawStrike();
}

// A hat can change while a paused strike is already on screen.
function updateStrikeMargin() {
  const extra=hatMargin();
  if (extra===(strike.extraMargin ?? 0)) return;
  strike.extraMargin=extra;
  strike.button.style.setProperty('--hit-stroke',7+extra*2+'px');
  for (const piece of strike.pieces) {
    if (piece.caught) continue;
    piece.zone?.remove();
    piece.zone=null;
    piece.margin?.remove();
    piece.margin=null;
    if (!extra) continue;
    const outline=document.querySelector('#emoji-outline').cloneNode();
    outline.removeAttribute('id');
    outline.setAttribute('transform',piece.body.getAttribute('transform'));
    outline.setAttribute('vector-effect','non-scaling-stroke');
    outline.setAttribute('stroke-width',extra*2);
    outline.setAttribute('stroke','transparent');
    outline.classList.add('strike');
    outline.dataset.piece=piece.body.dataset.piece;
    piece.hit.before(outline);
    piece.margin=outline;
  }
}

// Clip a segment against the basket in each axis, including horizontal forks.
function segmentTouchesRim(a,b,rim,padding=0) {
  let enter=0, exit=1;
  for (const [i,center,radius] of [[0,rim.current.x,rim.halfWidth],[1,rim.current.y,rim.halfHeight]]) {
    const delta=b[i]-a[i], low=center-radius-padding, high=center+radius+padding;
    if (!delta) {
      if (a[i]<low || a[i]>high) return false;
    } else {
      const t0=(low-a[i])/delta, t1=(high-a[i])/delta;
      enter=Math.max(enter,Math.min(t0,t1));
      exit=Math.min(exit,Math.max(t0,t1));
      if (enter>exit) return false;
    }
  }
  return true;
}

// Check the scheduled time, so a frame arriving slightly late cannot turn
// an eligible charge into a charge with no following bolt.
function nextStrikeFits() {
  return storm.nextStrike+settings.strikeDuration+settings.strikeFade<=storm.end;
}

function onBasketStrike() {
  const player=sessionProgress.player;
  const base=settings.basketElectrifyChance;
  const chance=base && player.wearing==='rod' ? hatBonus(player,'electrify') || base : base;
  if (nextStrikeFits() && Math.random()*100<chance) {
    resetBasketLightning();
    setBasketCharge(strike.number+1);
  } else scorchBasket();

  // The hit that finishes this quest still uses the previous charge chance.
  if (player.wearing!=='rod' || !hatQuests.rod.steps[hatTier(player,'rod')]?.basketStrike) return;
  changeProgress(({player})=>{
    if (player.wearing!=='rod' || !hatQuests.rod.steps[hatTier(player,'rod')]?.basketStrike) return false;
    player.rodProgress++;
  },()=>{ if (debugPanel.open) showHatQuests(); });
}

function touchBasketLightning(opening) {
  if (!strike || !storm || strike.hitBasket) return;
  const collecting=chargedForStrike===strike.number;
  const rim=opening || (!collecting && basket.dockedOpening());
  if (!rim) return;
  const box=strike.svg.viewBox.baseVal;
  const sx=width/box.width, sy=height/box.height;
  for (const piece of strike.pieces) {
    if (collecting) {
      if (piece.caught) continue;
      const x=piece.center[0]*sx,y=piece.center[1]*sy;
      // Sweep the held rim past each stationary fish, including between frames.
      const dx=rim.current.x-rim.previous.x, dy=rim.current.y-rim.previous.y;
      if (segmentTouchesRim([x+dx,y+dy],[x,y],rim,sprite*.23+hatMargin()) &&
          (!settings.piratesEnabled || !shipCoversPoint(x,y,+stormTargets.style.zIndex))) {
        strike.collect(piece,x,y,false);
      }
    } else if (piece.segments.some(([a,b])=>segmentTouchesRim(
      [a[0]*sx,a[1]*sy],[b[0]*sx,b[1]*sy],rim,3))) {
      strike.hitBasket=true;
      onBasketStrike();
      return;
    }
  }
}

function drawStrike() {
  const {bodies,button,start,activeEnd,end,fade}=strike;
  const age=activeTime-start;
  for (let i=strike.surges.length-1;i>=0;i--) {
    const {path,start}=strike.surges[i], t=(activeTime-start)/85;
    if (t>=1) { path.remove(); strike.surges.splice(i,1); }
    else path.setAttribute('stroke-dashoffset',.25-1.25*t);
  }
  button.inert=activeTime>=end || !bodies.childElementCount;
  // One crest during the strike. Finish revealing the fish before their own fade.
  const full=activeEnd-start, hold=Math.min(120,full*.32);
  const reveal=Math.min(280,full*.55);
  const t=Math.min(1,Math.max(0,(age-hold)/reveal));
  const glare=1-t*t*(3-2*t);
  const whiteout=settings.boltFlashPercent/100*glare;
  strike.flash.style.opacity=whiteout;
  strike.glow.style.opacity=whiteout;
  strike.flashTip.style.opacity=whiteout;
  bodies.style.opacity=1-.96*whiteout;
  // The whole pond flashes once on contact, then the longer bolt reveal plays over it.
  stormFlash.style.opacity=settings.screenFlashPercent/100*Math.max(0,1-age/245)**2;
  button.classList.toggle('charged',settings.boltFlashPercent>0 && !button.inert && age<100);
  button.style.opacity=Math.max(0,Math.min(1,(end-activeTime)/Math.max(1,fade)));
}

function launchDoubleRainbow() {
  const paths=doubleRainbowPaths(width,height,sprite);
  const flightMs=paths[0].duration*1000/fishPace();
  for (const path of paths) {
    path.trailHoldUntil=activeTime+flightMs;
    launchFish('rainbow',0,path).firstFrameMs=0;
  }
  return flightMs;
}

function releaseStormRainbows() {
  if (storm && settings.blockStormRainbows) return;
  while (postStormRainbows.length && postStormRainbows[0].at<=activeTime) {
    const {tally}=postStormRainbows[0];
    if (tally?.falling) return;
    postStormRainbows.shift();
    if (tally?.celebrated) launchDoubleRainbow();
    else launchFish('rainbow').firstFrameMs=0;
  }
}

function advanceWeather() {
  // Pay due rewards before rolling for another storm, including after a debug preview.
  releaseStormRainbows();
  if (flyingScore<settings.stormFlyingThreshold && !storm?.preview) {
    nextStormCheck=null;
    if (storm) {
      clearStrike();
      setBasketCharge(null);
      storm=null;
      setWeatherMaterials('clear');
      overcast.style.opacity = 0;
    }
    return;
  }
  if (!storm) {
    // Let any rain fish still falling resolve before the next storm.
    if (settings.blockStormRainbows && postStormRainbows.length) return;
    if (nextStormCheck===null) nextStormCheck=activeTime+1000;
    if (activeTime<nextStormCheck) return;
    const seconds=1+Math.floor((activeTime-nextStormCheck)/1000);
    nextStormCheck+=seconds*1000;
    const odds=weatherChances();
    // Combine missed whole-second rolls without making the odds depend on frame rate.
    const startChance=-Math.expm1(seconds*Math.log1p(-odds.storm/100));
    if (Math.random()>=startChance) return;
    startStorm(activeTime,Math.random()*100<odds.thunder);
  }
  if (activeTime>=storm.end) {
    if (storm.tally) {
      storm.tally.closed=true;
      settleRainstorm(storm.tally);
    }
    if (settings.postStormRainbow) postStormRainbows.push({at:storm.end+1000,tally:storm.tally});
    clearStrike();
    setBasketCharge(null);
    storm = null;
    releaseStormRainbows();
    nextStormCheck=activeTime+1000;
    setWeatherMaterials('clear');
    overcast.style.opacity = 0;
    return;
  }
  const fade = Math.min(1,(activeTime-storm.start)/650,(storm.end-activeTime)/850);
  overcast.style.opacity = fade;
  for (let drops=0;storm.nextRain<=activeTime && drops<128;drops++) {
    dropRainFish(storm.nextRain);
    const interval = (storm.thunder ? 2 : 1)*swellScale(storm.nextRain)*spawnRates().min*(settings.rainIntervalMinPercent+
      Math.random()*(settings.rainIntervalMaxPercent-settings.rainIntervalMinPercent))/100;
    // A zero minimum in debug produces one drop per frame.
    if (interval===0) { storm.nextRain=activeTime; break; }
    storm.nextRain += interval;
  }
  if (strike && activeTime>=strike.end) clearStrike();
  if (activeTime>=storm.nextStrike) {
    clearStrike();
    const displayTime=settings.strikeDuration+settings.strikeFade;
    if (nextStrikeFits()) {
      flashLightning(Math.min(activeTime,storm.end-displayTime));
      const player=sessionProgress.player;
      const frequency=hatBonus(player,'frequency') || sharkSpawnRate();
      storm.nextStrike=activeTime+Math.max(displayTime,secondsBetween(settings.strikeSpacingMin,settings.strikeSpacingMax)/frequency);
    } else storm.nextStrike=Infinity;
  } else if (strike) drawStrike();
}
