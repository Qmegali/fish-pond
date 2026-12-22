const fineEffects=document.querySelector('#fine-effects');
const fineInk=fineEffects.getContext('2d');
const splashes=[];
const crackles=[];

const basketDrops=document.querySelector('#basket-droplets');
const trayInk=basketDrops.getContext('2d');
const basketArt=basketDrops.previousElementSibling;
const frontPixels=document.createElement('canvas').getContext('2d');
let hadBasketFront=false;

const basketScorchHoldMs=3000, basketRecoveryMs=2000;
const basketSmoke=[];
let scorchStart=null, nextSmokeAt=0, nextSmokeSide=-1, smokePuffsLeft=0;

function scorchBasket() {
  setBasketCharge(null);
  scorchStart=activeTime;
  nextSmokeAt=activeTime;
  smokePuffsLeft=3;
}

function resetBasketLightning() {
  setBasketCharge(null);
  scorchStart=null;
  basketSmoke.length=0;
  basketArt.style.removeProperty('filter');
}

function updateBasketScorch(opening) {
  if (scorchStart===null) return;
  const recoveryAge=Math.max(0,activeTime-scorchStart-basketScorchHoldMs);
  const remaining=1-recoveryAge/basketRecoveryMs;
  if (remaining<=0) {
    scorchStart=null;
    basketArt.style.removeProperty('filter');
    return;
  }
  basketArt.style.filter=`grayscale(${.85*remaining}) brightness(${1-.68*remaining})`;
  if (!smokePuffsLeft || remaining<1 || activeTime<nextSmokeAt || basketButton.hidden) return;
  const rim=opening || basket.dockedOpening();
  const basketRect=basketArt.getBoundingClientRect();
  const x=rim.current.x+nextSmokeSide*basketRect.width/4;
  const scaleY=basketRect.height/basketArt.height;
  const rimCenter=basketRim.top+basketRim.height/2;
  const insideDepth=(basketBottom.top-rimCenter)*scaleY;
  const lobes=makePuffLobes();
  const bottomExtent=Math.max(.74,...lobes.map(lobe=>lobe.y+lobe.r));
  const radius=4.5+Math.random()*1.25;
  const puffDepth=bottomExtent*radius*height/effects.height;
  const rise=insideDepth*.25+1.5*puffDepth+18+Math.random()*7;
  // Emit inside the bowl. Its front wall hides the lower part as the smoke rises.
  basketSmoke.push({x,y:rim.current.y+insideDepth*.25,bottomY:rim.current.y+insideDepth,
    lobes,bottomExtent,radius,rise,
    drift:(Math.random()-.5)*12,life:1600+Math.random()*350,born:activeTime});
  nextSmokeSide=-nextSmokeSide;
  smokePuffsLeft--;
  nextSmokeAt=activeTime+1250+Math.random()*150;
}

function drawBasketSmoke() {
  const sx=effects.width/width, sy=effects.height/height;
  brush.save();
  for (let i=basketSmoke.length-1;i>=0;i--) {
    const puff=basketSmoke[i], t=(activeTime-puff.born)/puff.life;
    if (t>=1) { basketSmoke.splice(i,1); continue; }
    const x=Math.round((puff.x+puff.drift*Math.sin(t*Math.PI/2))*sx);
    const radius=puff.radius*(.85+.4*t);
    const y=Math.floor(Math.min((puff.y-puff.rise*t)*sy,puff.bottomY*sy-puff.bottomExtent*radius));
    brush.globalAlpha=.88*(1-t*t);
    paintPuff(brush,puff.lobes,x,y,radius,'#302c2a','#514b46');
  }
  brush.restore();
}

function splashWater(x,y,rim,depth,scene) {
  const {splashes,activeTime,width,height,sprite}=scene;
  const count=rim ? 12 : 14, turn=Math.random()*2*Math.PI;
  const firstSpeed=Math.floor(Math.random()*count);
  const frontParity=Math.floor(Math.random()*2);
  // The caught fish's entry depth sets the surface under this splash.
  // Match the pond's visible gravity: flight time scales once for velocity, twice for acceleration.
  const pace=fishPace();
  const fall=(scene.gallery ? 360 : height)*gravity*pace**2;
  const launchSpeed=Math.sqrt(fall*sprite);
  for (let i=0;i<count;i++) {
    const fraction=(i+.15+Math.random()*.7)/count;
    const radius=Math.sqrt(Math.random())*sprite*.36;
    let angle=turn+fraction*2*Math.PI;
    let ox=x+radius*.83*Math.cos(angle), oy=y+radius*Math.sin(angle);
    if (rim) {
      ox=rimEmissionX(x,rim,sprite*.92,fraction);
      oy=rim.current.y-rim.halfHeight;
      angle=-Math.PI/2+1.05*(ox-x)/(sprite*.46);
    }
    const waterY=scene.gallery ? height+6 : Math.min(height,Math.max(depth*height,oy+sprite*.1));
    const speedRank=((firstSpeed+5*i)%count+Math.random())/count;
    const speed=launchSpeed*(.13+1.29*speedRank**.8);
    // A shared horizontal speed scale preserves left-to-right order across the rim.
    const vx=Math.cos(angle)*(rim ? launchSpeed : speed)*.83, vy=Math.sin(angle)*speed;
    const flight=(Math.sqrt(vy*vy+2*fall*Math.max(0,waterY-oy))-vy)/fall;
    splashes.push({x:ox/width,y:oy/height,depth,vx:vx/width,vy:vy/height,gravity:fall/height,
      waterY:waterY/height,flight,born:activeTime,big:i%4===0,front:i%2===frontParity,
      trail:(.09+Math.random()*.055)/pace});
  }
}

function paintSplashStream(c,d,t,unit,scene) {
  const {width,height,materials}=scene;
  const start=Math.max(0,t-d.trail);
  const end=Math.min(d.flight,t);
  if (start>end) return;
  const speed=Math.hypot(d.vx*width,Math.max(Math.abs(d.vy+d.gravity*start),Math.abs(d.vy+d.gravity*end))*height);
  const steps=Math.max(1,Math.ceil(speed*(end-start)/unit));
  for (let k=0;k<=steps;k++) {
    const age=start+(end-start)*k/steps, u=t===start ? 1 : (age-start)/(t-start);
    const x=Math.round((d.x+d.vx*age)*width/unit)*unit;
    const y=Math.round((d.y+(d.vy+.5*d.gravity*age)*age)*height/unit)*unit;
    const cells=u<.25 ? 1 : d.big ? 3 : 2;
    const left=x-Math.floor(cells/2)*unit, top=y-Math.floor(cells/2)*unit;
    c.fillStyle=materials.water[1];
    c.fillRect(left,top,cells*unit,cells*unit);
    c.fillStyle=materials.water[2];
    c.fillRect(left,top,(cells-1)*unit,unit);
  }
}

function drawSplashes(front,scene=pondCatch) {
  const {pixel:unit,splashes,activeTime,effectInk,fineInk,width,height,materials}=scene;
  for (let i=splashes.length-1;i>=0;i--) {
    const d=splashes[i], seconds=(activeTime-d.born)/1000;
    const c=effectInk(d.depth,fineInk);
    const t=Math.min(seconds,d.flight);
    const x=Math.round((d.x+d.vx*t)*width/unit)*unit;
    if (seconds>=d.flight) {
      const phase=(seconds-d.flight)/.24;
      if (scene.gallery) {
        if (seconds>=d.flight+d.trail) { splashes.splice(i,1); continue; }
        paintSplashStream(c,d,seconds,unit,scene);
        continue;
      }
      if (phase>=1 || x<0 || x>width) { splashes.splice(i,1); continue; }
      const y=Math.round(d.waterY*height/unit)*unit;
      const span=(1+Math.floor(phase*(d.big ? 4 : 3)))*unit;
      c.globalAlpha=.75*(1-phase); c.fillStyle=materials.water[3];
      c.fillRect(x-span-unit,y,2*unit,unit); c.fillRect(x+span-unit,y,2*unit,unit);
      c.globalAlpha=1;
    }
    paintSplashStream(c,d,seconds,unit,scene);
    if (front && d.front) paintSplashStream(front,d,seconds,unit,scene);
  }
}

function scatterCrackles(x,y,depth,scene=pondCatch) {
  const {sprite,activeTime,crackles}=scene;
  const arcs=[], turn=Math.random()*2*Math.PI;
  const count=10;
  for (let i=0;i<count;i++) {
    const angle=turn+(i+Math.random()*.55)*2*Math.PI/count;
    const length=sprite*(1.10+Math.random()*1.40);
    const points=[];
    for (let j=0;j<=8;j++) {
      const along=length*j/8, side=j===0 ? 0 : length*(Math.random()-.5)*.27;
      points.push([x+along*Math.cos(angle)-side*Math.sin(angle),y+along*Math.sin(angle)+side*Math.cos(angle)]);
    }
    const forkAt=3+Math.floor(Math.random()*3), [fx,fy]=points[forkAt];
    const side=(i%2 ? -1 : 1), forkAngle=angle+side*(.65+Math.random()*1.15);
    const branch=[[fx,fy]];
    for (let j=1;j<=4;j++) {
      const along=j*length*.085, kink=(j%2)*side*length*.065;
      branch.push([fx+along*Math.cos(forkAngle)-kink*Math.sin(forkAngle),
        fy+along*Math.sin(forkAngle)+kink*Math.cos(forkAngle)]);
    }
    arcs.push({points,branch,forkAt,delay:Math.random()*12,life:305+Math.random()*80});
  }
  crackles.push({x,y,depth,born:activeTime,arcs});
}

function pointOnArc(points,index) {
  const i=Math.min(points.length-2,Math.floor(index)), fraction=index-i;
  return [points[i][0]+(points[i+1][0]-points[i][0])*fraction,
    points[i][1]+(points[i+1][1]-points[i][1])*fraction];
}

// Trace a growing section of a channel on the same square grid as the pond.
function traceCurrent(c,points,from,to,pixel) {
  if (to<=from) return;
  const end=pointOnArc(points,to);
  let [x,y]=pointOnArc(points,from);
  c.beginPath();
  function segment(nx,ny) {
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(nx-x),Math.abs(ny-y))/pixel));
    for (let k=0;k<=steps;k++) {
      c.rect(Math.round((x+(nx-x)*k/steps)/pixel)*pixel,
        Math.round((y+(ny-y)*k/steps)/pixel)*pixel,pixel,pixel);
    }
    x=nx; y=ny;
  }
  for (let j=Math.floor(from)+1;j<to;j++) segment(...points[j]);
  segment(...end);
  c.lineJoin='bevel'; c.strokeStyle='#a8b9ff'; c.lineWidth=pixel*1.5; c.stroke();
  c.strokeStyle='#ffd35f'; c.lineWidth=pixel*.8; c.stroke();
  c.fillStyle='#ffffec'; c.fill();
}

function drawCrackles(scene=pondCatch) {
  const {pixel,crackles,activeTime,sprite,effectInk,fineInk}=scene;
  for (let i=crackles.length-1;i>=0;i--) {
    const burst=crackles[i], age=activeTime-burst.born;
    if (age>=415) { crackles.splice(i,1); continue; }
    const c=effectInk(burst.depth,fineInk);
    c.save();
    c.globalCompositeOperation='lighter';
    const secondBeat=Math.max(0,1-Math.abs(age-178)/92);
    const pulse=secondBeat*secondBeat*(3-2*secondBeat);
    const power=Math.min(1,Math.max(0,1-age/140)+pulse);
    if (power>0) {
      const spread=1-(1-Math.min(1,age/65))**2;
      const radius=sprite*(.42+2.35*spread);
      const halo=c.createRadialGradient(burst.x,burst.y,0,burst.x,burst.y,radius);
      halo.addColorStop(0,'#fffff5'); halo.addColorStop(.13,'#fff3af');
      halo.addColorStop(.38,'rgba(255,226,142,.80)'); halo.addColorStop(.68,'rgba(255,235,187,.38)');
      halo.addColorStop(1,'rgba(255,235,187,0)');
      c.fillStyle=halo; c.globalAlpha=power*settings.catchFlashPercent/100;
      c.fillRect(burst.x-radius,burst.y-radius,radius*2,radius*2);
    }
    for (const arc of burst.arcs) {
      const t=(age-arc.delay)/arc.life;
      if (t<=0 || t>=1) continue;
      const last=arc.points.length-1;
      const growth=Math.min(1,(age-arc.delay)/78);
      const head=last*(1-(1-growth)**1.45);
      const tail=last*Math.max(0,(t-.36)/.64);
      const charge=.40+.60*Math.min(1,Math.max(0,1-age/100)+pulse);
      c.globalAlpha=Math.min(1,t*32,(1-t)*5)*charge*settings.catchFlashPercent/100;
      traceCurrent(c,arc.points,tail,head,pixel);
      const forkT=(head-arc.forkAt)/3;
      if (forkT>0) {
        const tip=arc.branch.length-1;
        traceCurrent(c,arc.branch,tip*Math.max(0,(t-.68)/.32),tip*Math.min(1,forkT),pixel);
      }
    }
    c.restore();
  }
}

function beginBasketFront() {
  if (hadBasketFront) {
    trayInk.resetTransform();
    trayInk.clearRect(0,0,basketDrops.width,basketDrops.height);
    hadBasketFront=false;
  }
  if (basketArt.parentElement.hidden) return null;
  if (![catchParticles,feathers,splashes].some(batch=>batch.some(p=>p.front))) return null;
  const tray=basketDrops.getBoundingClientRect(), bounds=stage.getBoundingClientRect();
  if (!tray.width || !tray.height) return null;
  const scale=fineEffects.width/width;
  const w=Math.max(1,Math.round(tray.width*scale)), h=Math.max(1,Math.round(tray.height*scale));
  if (basketDrops.width!==w || basketDrops.height!==h) { basketDrops.width=w; basketDrops.height=h; }
  const left=tray.left-bounds.left, top=tray.top-bounds.top;
  trayInk.setTransform(w/tray.width,0,0,h/tray.height,-left*w/tray.width,-top*h/tray.height);
  trayInk.imageSmoothingEnabled=false;
  hadBasketFront=true;
  return {left,top,width:tray.width,height:tray.height};
}

let hadFineEffects=false;
function drawCatchEffects(dt) {
  const tray=beginBasketFront();
  const sx=effects.width/width, sy=effects.height/height;
  let pixels=null, left,top;
  if (tray && catchParticles.some(p=>p.front)) {
    // Align this small overlay to the pond pixel grid, even while the basket moves.
    left=Math.floor(tray.left*sx); top=Math.floor(tray.top*sy);
    const w=Math.ceil((tray.left+tray.width)*sx)-left, h=Math.ceil((tray.top+tray.height)*sy)-top;
    pixels=frontPixels;
    if (pixels.canvas.width!==w || pixels.canvas.height!==h) { pixels.canvas.width=w; pixels.canvas.height=h; }
    pixels.setTransform(1,0,0,1,-left,-top);
    pixels.clearRect(left,top,w,h);
  }
  drawCatchParticles(dt,pixels);
  if (pixels) trayInk.drawImage(pixels.canvas,left/sx,top/sy,pixels.canvas.width/sx,pixels.canvas.height/sy);
  if (basketSmoke.length) drawBasketSmoke();
  const hasFineEffects=!!(feathers.length || splashes.length || crackles.length || pondCatch.pirateHats.length);
  if (hadFineEffects || hasFineEffects) fineInk.clearRect(0,0,width,height);
  if (hasFineEffects) {
    drawSplashes(tray && trayInk);
    drawCrackles();
    drawFeathers(tray && trayInk);
    if (pondCatch.pirateHats.length) drawPirateHats(pondCatch);
  }
  hadFineEffects=hasFineEffects;
  if (tray) {
    // Outside the painted basket the ordinary pond layers already show every particle.
    trayInk.resetTransform();
    trayInk.globalCompositeOperation='destination-in';
    trayInk.drawImage(basketArt,0,0,basketDrops.width,basketDrops.height);
    trayInk.globalCompositeOperation='source-over';
  }
}
