// Pirate hat motion in milliseconds and pixels at the 42px pond sprite size.
const pirateHatMotion={
  rise:44, outward:30, spin:5, flightMs:1000, maxFallPxSec:200, settleMs:750,
  floatMs:2400, drift:0, bob:1, cycleMs:1500, sinkMs:700, plop:2
};

// The pivot and contact points use the same 100-unit space as #pirate-crew.
const pirateHeadwear={
  captain:{
    selector:'.captain-hat', ax:47, ay:13, rest:6.8, level:-4, crown:11.6,
    outline:[[7,23],[10.7,31.4],[21,35],[46,35],[72.7,39.9],[82.9,36.6],[87,26],[85,18],[68,17],[59,-7],[47,-14],[33,-11],[22,15],[10,17]]
  },
  deckhand:{
    selector:'.bandana', ax:50, ay:26, rest:3.5, level:-1, crown:6.5,
    outline:[[14,35],[17,39],[44,40],[63,42],[75,39],[87,40],[79,33],[89,23],[72,26],[57,16],[37,11],[27,14]]
  }
};

// Reuse the actual costume art, including the part above the sprite box.
function preparePirateHats() {
  const crew=document.querySelector('#pirate-crew').content;
  for (const hat of Object.values(pirateHeadwear)) {
    if (hat.image) continue;
    const art=crew.querySelector(hat.selector).outerHTML;
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 -25 100 100">'+art+'</svg>';
    hat.image=new Image();
    hat.image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }
}

function pirateBrim(hat,angle) {
  const a=angle*Math.PI/180, sin=Math.sin(a), cos=Math.cos(a);
  let bottom=-Infinity;
  for (const [x,y] of hat.outline) bottom=Math.max(bottom,(x-hat.ax)*sin+(y-hat.ay)*cos);
  return bottom*.42;
}

function pirateHatOrigin(hat,angle) {
  const a=angle*Math.PI/180, sin=Math.sin(a), cos=Math.cos(a);
  return {x:.42*((hat.ax-50)*cos-(hat.ay-50)*sin),y:.42*((hat.ax-50)*sin+(hat.ay-50)*cos)};
}

// Only the descent is drag-limited. The outward motion and spin slow with it.
function pirateFlight(ms,p) {
  const down=ms-p.duration/2;
  if (down<=0) {
    const t=ms/p.duration;
    return {t,y:4*p.rise*t*(t-1)};
  }
  const gravity=8*Math.max(20,p.rise)/(p.duration*p.duration);
  const limit=pirateHatMotion.maxFallPxSec/1000, tau=limit/gravity, z=down/tau;
  const distance=limit*tau*(z>16?z-Math.LN2:Math.log(Math.cosh(z)));
  return {t:.5+Math.sqrt(2*distance/gravity)/p.duration,y:distance-p.rise};
}

function startPirateHat(scene,hat,x,y,facing,line,releaseSpeed=0) {
  const m=pirateHatMotion, gallery=scene.gallery;
  const scale=(gallery?52:scene.sprite)/42, angle=gallery?0:20;
  const origin=pirateHatOrigin(hat,angle);
  const p={hat,scale,facing,angle,born:scene.activeTime,
    x:(x-facing*origin.x*scale)/scene.width, line:line/scene.height,
    startY:(y-line)/scale+origin.y,
    rise:gallery?15:m.rise,
    duration:gallery?600:m.flightMs,
    outward:gallery?Math.max(0,Math.min(18,(scene.width/(2*scale)-18)/1.5)):m.outward,
    released:releaseSpeed>0, speed:releaseSpeed, arc:0, flight:0};
  if (!gallery && !p.released) {
    // Find when the rotating brim meets the surface, once per catch.
    let lo=p.duration/2, hi=p.duration;
    while (pirateFlight(hi,p).y < -p.startY) hi*=2;
    for (let n=0;n<18;n++) {
      const ms=(lo+hi)/2, {t,y}=pirateFlight(ms,p);
      if (p.startY+y+pirateBrim(hat,angle+m.spin*t)<0) lo=ms;
      else hi=ms;
    }
    p.flight=hi;
    p.arc=pirateFlight(hi,p).t;
    const before=pirateFlight(hi-.1,p), after=pirateFlight(hi+.1,p);
    p.speed=(after.y-before.y)/.2;
    p.rate=(after.t-before.t)/.2;
  }
  p.angleAtWater=angle+m.spin*p.arc;
  p.contact=pirateBrim(hat,p.angleAtWater);
  scene.pirateHats.push(p);
}

function pirateRock(angle,rate,k,drag,age) {
  const phase=k*age;
  return Math.exp(-drag*phase)*(angle*Math.cos(phase)+(angle*drag+rate/k)*Math.sin(phase));
}

function pirateFloat(p,age) {
  const m=pirateHatMotion, hat=p.hat;
  const gap=p.contact-hat.rest, turn=(p.angleAtWater-hat.level+540)%360-180;
  const clamp=t=>Math.max(0,Math.min(1,t));
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  let y, tilt, travel, waveTime;
  if (!p.released) {
    // Dip with the impact, then let the cloth right itself more slowly.
    const k=(hat===pirateHeadwear.captain?5.5:6.3)/m.settleMs;
    const speed=Math.min(p.speed,(gap+.5)*k*1.45);
    y=pirateRock(-gap,speed,k,.55,age)+(p.speed-speed)*age*Math.exp(-age/36);
    const rate=m.spin*p.rate, roll=Math.min(rate,120/m.settleMs);
    tilt=pirateRock(turn,roll,4.5/m.settleMs,.68,age)+(rate-roll)*age*Math.exp(-age/42);
    travel=p.outward*p.rate*age*Math.exp(-age/122);
    waveTime=age-m.settleMs*.58;
  } else {
    // The trailing corner floats first as the fish slides under it.
    const duration=2*gap/p.speed, t=clamp(age/duration);
    tilt=pirateRock(turn,0,Math.PI/duration,.39,age);
    const a=(hat.level+tilt)*Math.PI/180, b=p.angle*Math.PI/180;
    const [bx,by]=hat.outline[5];
    travel=.42*((bx-hat.ax)*(Math.cos(b)-Math.cos(a))-(by-hat.ay)*(Math.sin(b)-Math.sin(a)));
    travel*=1-smooth((age-duration)/(duration*1.4));
    y=-gap*(1-t)**2;
    waveTime=age-.55*duration;
  }
  const progress=clamp(age/Math.max(1,m.floatMs)), sink=clamp((age-m.floatMs)/m.sinkMs);
  const wave=m.bob*smooth(waveTime/340), phase=2*Math.PI*waveTime/m.cycleMs;
  y-=wave*Math.sin(phase);
  tilt+=.45*wave*Math.cos(phase);
  travel+=m.drift*progress*(2-progress);
  const submerge=sink*sink;
  return {y:(y-hat.rest)*(1-submerge)+(hat.crown+.5)*submerge,
    tilt:(tilt+hat.level)*(1-submerge),travel,sink};
}

function drawHatWater(ink,p,age,pose) {
  const m=pirateHatMotion, plopAge=age-m.floatMs-m.sinkMs;
  function pixel(x,y,w,color,opacity) {
    ink.fillStyle=color;
    ink.globalAlpha=opacity;
    ink.fillRect(2*Math.round(x/2),2*Math.round(y/2),2*Math.ceil(w/2),2);
  }
  if (!p.released && age<430) {
    const t=age/430, spread=4+14*t*(2-t);
    for (const side of [-1,1]) {
      pixel(side*spread-3-p.facing*pose.travel,0,6,'#e8fbee',1-t);
      pixel(side*.76*spread-5-p.facing*pose.travel,1+spread*.13,10,'#e8fbee',.95*(1-t));
      pixel(side*.62*spread-4-p.facing*pose.travel,-1-spread*.13,8,'#508d83',.6*(1-t));
    }
  }
  if (plopAge<0) {
    const t=Math.min(1,age/(p.released?340:100)), wet=t*t*(3-2*t);
    const span=14*(1-pose.sink**2)*wet;
    pixel(-span,0,2*span,'#508d83',.53*wet);
    pixel(-span,-1,span*.56,'#e8fbee',.82*wet);
    pixel(span*.5,-1,span*.46,'#e8fbee',.7*wet);
  } else if (m.plop) {
    const t=plopAge/340, spread=1+(9+Math.min(5,m.plop/2))*t*(2-t);
    for (const side of [-1,1]) pixel(side*spread-2,2*t,4,'#e8fbee',.64*(1-t));
    const u=plopAge/(126+6*m.plop);
    if (u<1) pixel(-1,-4*m.plop*u*(1-u),2,'#e8fbee',.8*(1-u*u));
  }
}

function drawPirateHats(scene) {
  const m=pirateHatMotion;
  for (let i=scene.pirateHats.length-1;i>=0;i--) {
    const p=scene.pirateHats[i], elapsed=scene.activeTime-p.born, age=elapsed-p.flight;
    const {scale,facing,hat}=p;
    const flying=scene.gallery || age<0;
    const path=flying?pirateFlight(elapsed,p):null;
    const pose=flying?null:pirateFloat(p,age);
    const y=flying?p.startY+path.y:pose.y;
    if (scene.gallery ? y>22 : age>=m.floatMs+m.sinkMs+340) {
      scene.pirateHats.splice(i,1);
      continue;
    }
    const travel=flying?p.outward*path.t:p.outward*p.arc+pose.travel;
    const tilt=flying?p.angle+m.spin*path.t:pose.tilt;
    const x=p.x*scene.width-facing*travel*scale;
    const c=scene.effectInk(p.line+1e-6,scene.fineInk);
    c.save();
    c.globalAlpha=1;
    c.translate(x,Math.round(p.line*scene.height));
    c.scale(scale,scale);
    c.save();
    if (!scene.gallery) {
      c.beginPath(); c.rect(-32,y-32,64,32-y); c.clip();
    }
    c.translate(0,y);
    c.scale(-facing,1);
    c.rotate(tilt*Math.PI/180);
    c.imageSmoothingEnabled=true;
    c.drawImage(hat.image,-hat.ax*.42,(-25-hat.ay)*.42,42,42);
    c.restore();
    if (pose) drawHatWater(c,p,age,pose);
    c.restore();
  }
}
