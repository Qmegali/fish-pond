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
    const t=(y+.5)/h, fall=(1-t)**1.35*Math.min(1,t/.065);
    const halfWidth=topHalf+y+.5; // One pixel wider on each side per pixel down.
    for (let x=0;x<w;x++) {
      const u=(x+.5-w*.5)/halfWidth;
      const edge=Math.min(1,Math.max(0,(1-Math.abs(u))/.22));
      let density=.55*edge*edge*(3-2*edge);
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
  return {
    storm:flyingBeyondUnlock<0 ? 0 : s.stormChanceBase+(s.stormChanceCap-s.stormChanceBase)*stormFraction,
    thunder:s.thunderChanceBase+(s.thunderChance-s.thunderChanceBase)*rainFraction
  };
}

function startStorm(start,thunder,preview=false) {
  clearStrike();
  storm = {
    start, end:start+secondsBetween(settings.stormDurationMin,settings.stormDurationMax),
    initialRain:rainTint, initialThunder:thunderTint,
    thunder, preview, wind:Math.random()<.5 ? -1 : 1, lane:Math.random(), cloudSeed:Math.random()*4294967296,
    nextRain:start+1000*settings.rainStartDelay,
    nextStrike:thunder ? start+secondsBetween(settings.firstStrikeMin,settings.firstStrikeMax) : Infinity
  };
  paintStorm();
  nextStormCheck=null;
}

function dropRainFish(launch) {
  const depth = highestOrigin+(.5+.5*Math.random())*(lowestOrigin-highestOrigin);
  // Sample the crossing point halfway down the fall, including both edges of the pond.
  storm.lane=(storm.lane+.36+Math.random()*.28)%1;
  const travel=storm.wind*.50*(depth*height+sprite*1.15)/width;
  const referenceDrop=(highestOrigin+lowestOrigin)*.5*height+sprite*1.15;
  const fallSeconds=secondsBetween(settings.rainFlightMin,settings.rainFlightMax)/1000;
  const speed=referenceDrop/fallSeconds;
  return addFish({kind:'rain',start:storm.lane-travel/2,travel,
    depth,age:0,duration:(depth*height+sprite*1.15)/speed,firstFrameMs:activeTime-launch,airborne:false});
}

function clearStrike() {
  stormFlash.style.opacity=0;
  strike?.button.remove();
  strike = null;
}

function lightningFork(x,y,side,top,bottom) {
  function limb(sx,sy,angle,length,steps) {
    let path='M'+sx+' '+sy, px=sx, py=sy;
    const joints=[];
    for (let i=1;i<=steps;i++) {
      const direction=angle+(Math.random()-.5)*.92;
      const stride=length/steps*(.65+Math.random()*.7);
      const nx=px+Math.cos(direction)*stride;
      const ny=Math.max(top,Math.min(bottom,py+Math.sin(direction)*stride));
      path+=' L'+nx+' '+ny;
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
    forks[best.index]=lightningFork(best.x,best.y,best.side,top+2,bottom-2);
    preferred=-best.side;
  }
  return forks;
}

function flashLightning(start) {
  const button = document.querySelector('#lightning-sprite').content.firstElementChild.cloneNode(true);
  const svg = button.firstElementChild;
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  const water=height*(settings.strikeDepthMin+Math.random()*(settings.strikeDepthMax-settings.strikeDepthMin))/100;
  if (water<=0) return;
  const spread=Math.min(width*.62,water*.65);
  const center=spread/2+sprite*.5+Math.random()*Math.max(0,width-spread-sprite);
  const facing=Math.random()<.5 ? -1 : 1;
  const points=[[.45,0],[-.38,.57],[.34,.46],[-.5,1]].map(([x,y])=>[center+x*spread*facing,y*water]);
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
    tip.style.display='none';
    svg.append(tip);
    return tip;
  }
  const tip=makeTip('bolt-tip',23), flashTip=makeTip('bolt-flash-tip',flashWidth);
  svg.insertBefore(tip,bodies);
  stormFlash.style.setProperty('--sky-x',points[0][0]/width*100+'%');
  stormFlash.style.setProperty('--water-x',points[3][0]/width*100+'%');
  stormFlash.style.setProperty('--water-y',water/height*100+'%');
  button.style.setProperty('--impact-x',(points[3][0]/width*100)+'%');
  button.style.setProperty('--impact-y',(water/height*100)+'%');
  points[3]=[rootX,rootY];
  for (let i=1;i<points.length;i++) {
    const [x,y]=points[i-1], dx=points[i][0]-x, dy=points[i][1]-y;
    const length=Math.hypot(dx,dy);
    const lastLeg=i===points.length-1;
    const n=Math.max(1,Math.ceil(length/(sprite*.9)+(lastLeg ? .5 : 0)));
    const spans=lastLeg ? n-.5 : n;
    const angle=Math.atan2(dy,dx)*180/Math.PI+180;
    for (let j=0;j<n;j++) {
      const t=(j+.5)/spans;
      const body=document.createElementNS(svg.namespaceURI,'use');
      body.setAttribute('href','#lightning-fish-art');
      const bodySize=lastLeg && j===n-1 ? Math.min(sprite,bareLength/.92) : sprite;
      body.setAttribute('transform',`translate(${x+dx*t} ${y+dy*t}) rotate(${angle}) scale(${bodySize/100}) translate(-50 -50)`);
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
      pieces.push({body,hit,origin,bend:[bendX,bendY],caught:false});
    }
  }
  const forks=spaceLightningForks(pieces,water);
  pieces.forEach((piece,i)=>piece.hit.setAttribute('d',piece.origin+channel[i]+' '+forks[i]));
  const pace=fishPace('lightning');
  const activeEnd=start+settings.strikeDuration/pace;
  const fade=settings.strikeFade/pace;
  function catchStrike(event) {
    if (paused || strike?.button!==button || activeTime>=strike.end) return;
    const pointer=event.type==='pointerdown';
    const target=pointer ? event.target.closest('[data-piece]') : bodies.lastElementChild;
    if (!target) return;
    const piece=pieces[Number(target.dataset.piece)];
    if (piece.caught || !piece.body.isConnected) return;
    const bounds=svg.getBoundingClientRect(), rect=piece.body.getBoundingClientRect();
    const x=(pointer ? event.clientX : rect.left+rect.width/2)-bounds.left;
    const y=(pointer ? event.clientY : rect.top+rect.height/2)-bounds.top;
    piece.caught=true;
    piece.body.remove();
    piece.hit.remove();
    const surge=pathLayer('bolt-surge'), box=svg.viewBox.baseVal;
    surge.style.opacity=settings.catchFlashPercent/100;
    surge.setAttribute('d',piece.origin+' L'+piece.bend.join(' ')+' L'+(x*box.width/bounds.width)+' '+(y*box.height/bounds.height));
    surge.setAttribute('pathLength','1');
    surge.setAttribute('stroke-dasharray','.25 2');
    strike.surges.push({path:surge,start:activeTime});
    scatterCrackles(x,y);
    drawStrike();
    recordCatch('lightning');
  }
  button.addEventListener('pointerdown',event=>{ if (event.button===0) catchStrike(event); });
  button.addEventListener('click',event=>{ if (event.detail===0) catchStrike(event); });
  stormTargets.append(button);
  strike = {button,bodies,hitAreas,pieces,revealed:0,surges:[],start,activeEnd,end:activeEnd+fade,travel:settings.strikeTravel/pace,fade,
    origin:`M${points[0][0]} ${points[0][1]}`,channel,forks,corona,branches,core,filament,flash,tip,flashTip};
  drawStrike();
}

function drawStrike() {
  const {bodies,button,pieces,start,activeEnd,end,travel,fade}=strike;
  const age=activeTime-start;
  const lit=Math.min(pieces.length,1+Math.floor(pieces.length*(Math.min(activeTime,activeEnd)-start)/travel));
  if (strike.revealed<lit) {
    while (strike.revealed<lit) {
      const piece=pieces[strike.revealed++];
      bodies.append(piece.body);
      strike.hitAreas.append(piece.hit);
    }
    const line=strike.origin+strike.channel.slice(0,lit).join('');
    for (const layer of [strike.corona,strike.core,strike.filament,strike.flash]) layer.setAttribute('d',line);
    strike.branches.setAttribute('d',strike.forks.slice(0,lit).join(' '));
    if (lit===pieces.length) {
      strike.tip.style.display='';
      strike.flashTip.style.display='';
    }
  }
  for (let i=strike.surges.length-1;i>=0;i--) {
    const {path,start}=strike.surges[i], t=(activeTime-start)/85;
    if (t>=1) { path.remove(); strike.surges.splice(i,1); }
    else path.setAttribute('stroke-dashoffset',.25-1.25*t);
  }
  button.inert=activeTime>=end || (lit===pieces.length && !bodies.childElementCount);
  // One crest during the strike. Finish revealing the fish before their own fade.
  const full=activeEnd-start, hold=Math.min(travel+120,full*.32);
  const reveal=Math.min(280,full*.55);
  const t=Math.min(1,Math.max(0,(age-hold)/reveal));
  const glare=1-t*t*(3-2*t);
  const whiteout=settings.boltFlashPercent/100*glare;
  strike.flash.style.opacity=whiteout;
  strike.flashTip.style.opacity=whiteout;
  bodies.style.opacity=1-.96*whiteout;
  // The whole pond flashes once on contact, then the longer bolt reveal plays over it.
  const flashAge=Math.max(0,age-Math.min(70,travel));
  stormFlash.style.opacity=settings.screenFlashPercent/100*Math.max(0,1-flashAge/245)**2;
  button.classList.toggle('charged',settings.boltFlashPercent>0 && !button.inert && age>=travel && age<travel+100);
  button.style.opacity=Math.max(0,Math.min(1,(end-activeTime)/Math.max(1,fade)));
}

function releaseStormRainbows() {
  if (storm && settings.blockStormRainbows) return;
  while (postStormRainbows.length && postStormRainbows[0]<=activeTime) {
    postStormRainbows.shift();
    launchFish('rainbow').firstFrameMs=0;
  }
}

function advanceWeather() {
  // Pay due rewards before rolling for another storm, including after a debug preview.
  releaseStormRainbows();
  if (flyingScore<settings.stormFlyingThreshold && !storm?.preview) {
    nextStormCheck=null;
    if (storm) {
      clearStrike();
      storm=null;
      setWeatherMaterials('clear');
      overcast.style.opacity = 0;
    }
    return;
  }
  if (!storm) {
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
    if (settings.postStormRainbow) postStormRainbows.push(storm.end+1000);
    clearStrike();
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
    const interval = spawnRates().min*(settings.rainIntervalMinPercent+
      Math.random()*(settings.rainIntervalMaxPercent-settings.rainIntervalMinPercent))/100;
    // A zero minimum in debug produces one drop per frame.
    if (interval===0) { storm.nextRain=activeTime; break; }
    storm.nextRain += interval;
  }
  if (strike && activeTime>=strike.end) clearStrike();
  if (activeTime>=storm.nextStrike) {
    clearStrike();
    const displayTime=(settings.strikeDuration+settings.strikeFade)/fishPace('lightning');
    if (storm.end-activeTime>=displayTime) flashLightning(activeTime);
    storm.nextStrike = activeTime+Math.max(displayTime,secondsBetween(settings.strikeSpacingMin,settings.strikeSpacingMax));
  }
  if (strike) drawStrike();
}
