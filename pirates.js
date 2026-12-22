const ships=new Set();
let nextPirateCheck=null;
let nextShipId=0;

function pirateChance() {
  if (!settings.piratesEnabled) return 0;
  const s=settings;
  return tierPercent('pirate',sessionProgress.lightning,s.pirateThreshold,s.pirateBase,s.pirateStep,s.pirateCap,null);
}

function launchPirateShip() {
  if (!settings.piratesEnabled) return;
  preparePirateHats();
  const art=document.querySelector('#pirate-ship').content.firstElementChild.cloneNode(true);
  const direction=Math.random()<.5 ? -1 : 1;
  const clip=art.querySelector('.waterline-clip');
  clip.id='ship-waterline-'+(++nextShipId);
  art.querySelector('.above-water').setAttribute('clip-path',`url(#${clip.id})`);
  const wake=art.querySelector('.ship-wake');
  const wakeFade=art.querySelector('.wake-fade');
  wakeFade.id='ship-wake-'+nextShipId;
  wake.setAttribute('fill',`url(#${wakeFade.id})`);
  const ship={art,direction,crew:[],wheel:art.querySelector('.ship-wheel'),clipRect:clip.querySelector('rect'),wake,
    wind:art.querySelector('.ship-wind'),sailMasks:art.querySelectorAll('.sail-mask'),pennantMasks:art.querySelectorAll('.pennant-mask'),
    launchedAt:activeTime,nextGust:activeTime+1200,sail:0,windFrame:0,
    trail:wake.querySelector('.wake-trail'),crests:wake.querySelector('.wake-crests'),wakeDistance:0,
    contact:art.querySelector('.hull-ripples'),wash:art.querySelector('.hull-wash'),foam:art.querySelector('.contact-foam'),
    depth:highestOrigin+(.25+.5*Math.random())*(lowestOrigin-highestOrigin),
    speed:32+Math.random()*22,phase:Math.random()*2*Math.PI};
  art.style.zIndex=pondLayer(ship.depth)+1;
  const artWidth=art.viewBox.baseVal.width;
  if (direction===-1) art.querySelector('.ship-facing').setAttribute('transform',`translate(${artWidth} 0) scale(-1 1)`);
  school.append(art);
  const boatWidth=pirateShipWidth();
  ship.x=direction===1 ? -boatWidth : width;
  // Centers in the 176 × 182 viewBox, then landing distance in front
  // of the hull. Separate the lookout and the deckhand below it.
  const roles=[
    ['captain',122.2,117.4,11],
    ['deckhand',73,129,9],    // Mast
    ['deckhand',25.8,119,5],  // Stern
    ['lookout',66.8,16.2,26]
  ];
  for (const [role,x,y,landingOffset] of roles) {
    const button=document.querySelector('#pirate-crew').content.querySelector('[role=button]').cloneNode(true);
    button.querySelector(role==='captain' ? '.bandana' : '.captain-hat').remove();
    button.setAttribute('aria-label','Catch pirate '+role);
    const hat=role==='captain'?pirateHeadwear.captain:pirateHeadwear.deckhand;
    const brim=pirateHatOrigin(hat,20).y+pirateBrim(hat,20);
    const member={kind:'pirate',button,x,y,depth:ship.depth,caught:false,hat,brim};
    trackStormFish(member);
    function catchMember(opening=null) {
      if (paused || member.caught || member.escaped) return;
      member.caught=true;
      button.remove();
      member.zone?.remove();
      playCatchEffect('pirate',member.worldX,member.worldY,opening,ship.depth);
      if (member.hat) {
        const line=Math.min(height-5,Math.round(height*ship.depth)+landingOffset*sprite/42);
        startPirateHat(pondCatch,member.hat,member.worldX,member.worldY,ship.direction,line);
      }
      recordCatch('pirate',{byHand:!opening,inStorm:!!member.rainstorm,appearanceAge:activeTime-member.appearedAt});
      resolveStormFish(member,true);
    }
    member.catch=catchMember;
    button.addEventListener('pointerdown',event=>{
      if (event.button!==0) return;
      event.stopPropagation();
      catchMember();
    });
    button.addEventListener('keydown',event=>{
      if (event.key==='Enter' || event.key===' ') { event.preventDefault(); catchMember(); }
    });
    button.addEventListener('click',event=>{ if (!event.detail) catchMember(); });
    art.querySelector('.crew').append(button);
    ship.crew.push(member);
  }
  ships.add(ship);
  moveShip(ship,0,null);
  return ship;
}

function pirateShipWidth() {
  // A 220 px ship seats three full-size 42 px fish across the deck.
  return Math.min(sprite*220/42,width*.92,height*.70);
}

// The two 12-frame loops are followed by the pennant dropping behind the sail.
const windPoses=12, pennantDropFrameMs=120;
function shipPennantPose(ship) {
  if (ship.stoppedAt!==undefined) {
    ship.sail=1;
    const dropPoses=ship.pennantMasks.length-windPoses;
    const frame=Math.floor((activeTime-ship.stoppedAt)/pennantDropFrameMs);
    return windPoses+Math.min(dropPoses-1,frame);
  }
  while (activeTime>=ship.nextGust) {
    ship.sail=1-ship.sail;
    // A quick change of tension, then a longer hold at full sail.
    ship.nextGust+=ship.sail
      ? 200+(Math.random()<1/3 ? 100 : 0)+(Math.random()<1/3 ? 200 : 0)
      : [1000,1200,1600,1800,2200,2600][Math.floor(Math.random()*6)];
  }
  const cycle=(activeTime-ship.launchedAt)%2250;
  return Math.floor(cycle*windPoses/2250);
}

// Change the transparent catch blockers on the same tick as the painted pixels.
function drawShipWind(ship) {
  const pennant=shipPennantPose(ship);
  const frame=ship.sail*windPoses+pennant;
  if (ship.windFrame===frame) return;
  ship.windFrame=frame;
  ship.wind.setAttribute('x',-176*frame);
  ship.sailMasks.forEach((path,i)=>path.setAttribute('display',i===ship.sail ? 'inline' : 'none'));
  ship.pennantMasks.forEach((path,i)=>path.setAttribute('display',i===pennant ? 'inline' : 'none'));
}

// Rasterize just the catchable silhouette and subtract the near wall. Store horizontal
// strips in ship coordinates, so sailing and mirroring never require another readback.
const crewMaskScale=2;
const crewMask=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
function cacheCrewSilhouette(member,ship) {
  const scale=crewMaskScale, ink=crewMask;
  ink.canvas.width=176*scale;
  ink.canvas.height=182*scale;
  const button=member.button;
  const matrix=button.parentNode.getCTM().inverse().multiply(button.getCTM());
  ink.scale(scale,scale);
  ink.transform(matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f);
  ink.fill(emojiOutline);
  for (const path of button.querySelectorAll(':scope > g.crew-target > path')) {
    ink.fill(new Path2D(path.getAttribute('d')));
  }
  ink.globalCompositeOperation='destination-out';
  ink.setTransform(2*scale,0,0,2*scale,0,0);
  ink.fill(new Path2D(ship.art.querySelector('.ship-front').getAttribute('d')));
  const radius=Math.ceil(100*Math.hypot(matrix.a,matrix.b)*scale);
  const ox=Math.max(0,Math.floor(member.x*scale)-radius);
  const oy=Math.max(0,Math.floor(member.y*scale)-radius);
  const w=Math.min(ink.canvas.width,Math.ceil(member.x*scale)+radius)-ox;
  const h=Math.min(ink.canvas.height,Math.ceil(member.y*scale)+radius)-oy;
  const {data}=ink.getImageData(ox,oy,w,h);
  member.strips=[];
  for (let y=0;y<h;y++) {
    let start=-1;
    for (let x=0;x<=w;x++) {
      const filled=x<w && data[(y*w+x)*4+3]>=128;
      if (filled && start<0) start=x;
      if (!filled && start>=0) {
        member.strips.push({left:(ox+start)/scale,right:(ox+x)/scale,top:(oy+y)/scale,bottom:(oy+y+1)/scale});
        start=-1;
      }
    }
  }
  member.zoneKey=null;
}

function crewMarginTarget(x,y,margin,blocker,nearest,distance) {
  if (!margin || !ships.size) return nearest;
  const bounds=stage.getBoundingClientRect();
  for (const ship of ships) {
    if (blocker && blocker!==ship.art && +blocker.style.zIndex>=+ship.art.style.zIndex) continue;
    const unit=ship.drawnWidth/176;
    let px=(x-bounds.left-ship.drawLeft)/unit;
    if (ship.direction<0) px=176-px;
    const py=(y-bounds.top-ship.drawTop)/unit;
    const limit=Math.min(margin,distance)/unit;
    for (const member of ship.crew) {
      if (member.caught || !member.button.isConnected ||
          Math.hypot(px-member.x,py-member.y)>(sprite*.85/unit+limit)) continue;
      for (const strip of member.strips) {
        const bottom=Math.min(strip.bottom,ship.waterRow);
        if (bottom<=strip.top) continue;
        const dx=Math.max(strip.left-px,0,px-strip.right),dy=Math.max(strip.top-py,0,py-bottom);
        const d=Math.hypot(dx,dy)*unit;
        if (d<=margin && (d<distance || (d===distance && ship.depth>=nearest.depth))) {
          distance=d;
          nearest=member;
        }
      }
    }
  }
  return nearest;
}

function drawCrewMargins(mouse,touch) {
  for (const ship of ships) {
    const unit=ship.drawnWidth/176;
    for (const member of ship.crew) {
      if (member.caught || !member.button.isConnected) { member.zone?.remove(); continue; }
      const last=member.strips.at(-1);
      const bottom=Math.min(ship.waterRow,last?.bottom ?? 0);
      const key=[mouse,touch,bottom].join('/');
      if (member.zoneKey===key) continue;
      member.zoneKey=key;
      const ns=ship.art.namespaceURI;
      if (!member.zone) {
        member.zone=document.createElementNS(ns,'g');
        ship.art.querySelector('.crew-margins').append(member.zone);
      }
      member.zone.replaceChildren();
      let outline='';
      for (const r of member.strips) {
        if (r.top>=bottom) break;
        outline+=`M${r.left} ${r.top}H${r.right}V${Math.min(r.bottom,bottom)}H${r.left}Z`;
      }
      for (const [radius,color] of [[mouse,'#00827f'],[touch,'#dc9200']].sort((a,b)=>b[0]-a[0])) {
        const path=document.createElementNS(ns,'path');
        path.setAttribute('d',outline);
        path.setAttribute('fill',color);
        path.setAttribute('stroke',color);
        path.setAttribute('stroke-width',2*radius/unit);
        member.zone.append(path);
      }
    }
  }
}

// Only painted ship parts intercept catches; water and gaps around the mast stay open.
function shipCoversPoint(x,y,layer) {
  if (!ships.size) return false;
  const bounds=stage.getBoundingClientRect();
  return document.elementsFromPoint(bounds.left+x,bounds.top+y).some(element=>{
    const ship=element.closest('.pirate-ship');
    return ship && +ship.style.zIndex>layer;
  });
}

function drawShipWake(ship,maxSpread) {
  // Match the first and last painted hull pixels at each bobbing height.
  const row=Math.max(78,Math.min(81,Math.ceil(ship.waterRow/2)-1));
  const stern=Math.max(10,row-69), bow=138-row;
  const step=Math.floor(ship.wakeDistance)%12;
  if (ship.wakeStep===step && ship.maxSpread===maxSpread && ship.contactRow===row) return;
  ship.wakeStep=step;
  ship.maxSpread=maxSpread;
  ship.contactRow=row;
  // Both arms follow the same staircase. A continuous faint line joins the
  // brighter crests, which travel aft one sprite pixel at a time.
  const length=78;
  let trail='',crests='';
  for(let start=0;start<length;) {
    const spread=Math.round(start*maxSpread/length);
    const end=Math.min(length,Math.ceil((spread+.5)*length/maxSpread));
    for(const y of spread ? [-spread,spread] : [0]) {
      trail+=`M${bow-end} ${y}h${end-start}v1h${start-end}z`;
      for(let d=start;d<end;) {
        const phase=(d-step+12)%12;
        const lit=phase<7;
        const run=Math.min(end-d,(lit?7:12)-phase);
        if(lit) crests+=`M${bow-d-run} ${y}h${run}v1h${-run}z`;
        d+=run;
      }
    }
    start=end;
  }
  ship.trail.setAttribute('d',trail);
  ship.crests.setAttribute('d',crests);
  // Cover the same bottom row from stern to bow. Only the ripples below it drift.
  const lap=Math.floor(step/4);
  ship.wash.setAttribute('d',`M${stern-3} -1H${bow-13}V0H${stern+12}v1h-15z M${stern+16-lap} 0h11v1h-11z M${bow-13} 0v-1h12v-1h2v2h-5v1h-9z`);
  ship.foam.setAttribute('d',`M${stern-5-lap} 1h5v1h-5z M${stern-2} -1h5v1h-5z M${bow-7-lap} 0h5v-1h3v-1h2v-1h2v2h-2v1h-4v1h-6z`);
}

// The ship's hit masks already trace the pixel art. Cache the spans of
// material in each row once, in the ship's unmirrored 88 x 91 pixel grid.
// The pennant finishes dropping long before the water reaches it.
let sinkingRows;
function shipContactRows(ship) {
  const ink=document.createElement('canvas').getContext('2d');
  ink.canvas.width=88;
  ink.canvas.height=91;
  for (const path of [ship.art.querySelector('.ship-front'),ship.art.querySelector('.ship-back > path'),
                      ship.sailMasks[1],ship.pennantMasks[ship.pennantMasks.length-windPoses-1]]) {
    ink.fill(new Path2D(path.getAttribute('d')));
  }
  const pixels=ink.getImageData(0,0,88,91).data;
  return Array.from({length:91},(_,row)=>{
    const spans=[];
    let left=null;
    for (let x=0;x<=88;x++) {
      const filled=x<88 && pixels[4*(row*88+x)+3]>127;
      if (filled && left===null) left=x;
      if (!filled && left!==null) {
        spans.push([left,x]);
        left=null;
      }
    }
    return spans;
  });
}

function drawSinkingWake(ship,left,unit,hitAge) {
  sinkingRows??=shipContactRows(ship);
  const row=Math.ceil(ship.waterRow/2)-1, spans=sinkingRows[row] ?? [];
  ship.wake.style.opacity=Math.max(0,1-hitAge/600);
  if (ship.sinkingRow!==row) {
    ship.sinkingRow=row;
    let wash='',foam='';
    for (const [start,end] of spans) {
      wash+='M'+(start-1)+' 0H'+(end+1)+'v1H'+(start-1)+'z';
      foam+='M'+(start-2)+' 0h4v1h-4z';
      if (end-start>5) foam+='M'+(end-2)+' 0h4v1h-4z';
    }
    ship.wash.setAttribute('d',wash);
    ship.foam.setAttribute('d',foam);
  }
  if (!spans.length || activeTime<ship.nextLap) return;
  ship.nextLap=activeTime+300;
  // A narrow mast needs just one ripple. On the hull or sail the two
  // sources follow the painted edges, including the flared bow.
  const start=spans[0][0], end=spans.at(-1)[1];
  const contacts=end-start<=6?[(start+end)/2]:[start,end];
  for (const x of contacts) {
    const worldX=left+2*unit*(ship.direction===1?x:88-x);
    ripples.push({x:worldX/width,y:ship.depth,age:0,ship:true});
  }
}

function strikePirateShips(x,depth) {
  const tolerance=(lowestOrigin-highestOrigin)*.1;
  for (const ship of ships) {
    if (ship.hitAt!==undefined || Math.abs(ship.depth-depth)>tolerance+1e-10) continue;
    if (x<ship.drawLeft || x>ship.drawLeft+ship.drawnWidth) continue;
    ship.hitAt=activeTime;
    ship.speed=0;
    ship.nextLap=activeTime;
  }
}

function moveShip(ship,elapsed,opening) {
  const sinking=ship.hitAt!==undefined;
  const hitAge=sinking ? activeTime-ship.hitAt : 0;
  const descent=Math.min(1,Math.max(0,(hitAge-300)/8700));
  if (ship.speed===0) {
    ship.stoppedAt??=ship.hitAt ?? activeTime;
  } else if (ship.stoppedAt!==undefined) {
    ship.stoppedAt=undefined;
    ship.nextGust=activeTime+1200;
    ship.sail=0;
  }
  drawShipWind(ship);
  // Half the speed is fixed, half scales with pond width (393 px reference).
  const travel=ship.speed*(.5+.5*width/393)*elapsed/1000*hatSpeed();
  ship.x+=ship.direction*travel;
  const artWidth=ship.art.viewBox.baseVal.width;
  const boatWidth=pirateShipWidth(), unit=boatWidth/artWidth;
  if (ship.drawnWidth!==boatWidth || ship.fishSize!==sprite) {
    ship.art.style.width=boatWidth+'px';
    // The crew uses the same screen-space sprite width as jumping fish.
    const crewSize=sprite/unit;
    for (const member of ship.crew) {
      const {button,x,y}=member;
      if (!button.isConnected) continue;
      button.setAttribute('transform',`translate(${x} ${y}) scale(-1 1) rotate(20) scale(${crewSize/100}) translate(-50 -50)`);
      cacheCrewSilhouette(member,ship);
    }
    ship.wheel.setAttribute('transform',`translate(139 116) scale(${Math.min(1,.8*crewSize/20)})`);
    ship.drawnWidth=boatWidth;
    ship.fishSize=sprite;
  }
  const shake=Math.max(0,1-hitAge/650)*Math.sin(hitAge/26)*2.5;
  const left=Math.round(ship.x+unit*shake);
  const waterY=Math.round(height*ship.depth);
  const bob=1.4*Math.sin(activeTime/750+ship.phase);
  const top=Math.round(waterY+unit*(-160+bob+166*descent**1.3));
  const waterRow=(waterY-top)/unit;
  if (waterRow!==ship.waterRow) {
    ship.clipRect.setAttribute('height',Math.max(0,waterRow));
    const surface=`translate(0 ${waterRow}) scale(2)`;
    ship.wake.setAttribute('transform',surface);
    ship.contact.setAttribute('transform',surface);
    ship.waterRow=waterRow;
  }
  ship.wakeDistance+=travel/(2*unit);
  if (sinking) {
    drawSinkingWake(ship,left,unit,hitAge);
  } else {
    drawShipWake(ship,Math.min(12,Math.max(2,Math.floor((height-waterY)/(2*unit))-2)));
  }
  ship.art.style.transform=`translate3d(${left}px,${top}px,0)`;
  ship.drawLeft=left;
  ship.drawTop=top;
  const gone=descent===1 || (ship.direction===1 ? ship.x>width : ship.x+boatWidth<0);
  for (const member of ship.crew) {
    if (member.caught || member.escaped) continue;
    const x=left+(ship.direction===-1 ? artWidth-member.x : member.x)*unit, y=top+member.y*unit;
    const previousX=member.worldX ?? x, previousY=member.worldY ?? y;
    member.worldX=x;
    member.worldY=y;
    if (x+sprite*.5>=0 && x-sprite*.5<=width) member.appearedAt??=activeTime;
    if (sinking && member.hat && y+member.brim*sprite/42>=waterY) {
      const speed=unit*166*1.3*descent**.3/8700;
      startPirateHat(pondCatch,member.hat,x,y,ship.direction,height*ship.depth,Math.max(.01,speed*42/sprite));
      member.button.querySelector(member.hat.selector).remove();
      member.hat=null;
      cacheCrewSilhouette(member,ship);
    }
    const sailedPast=ship.direction===1 ? x-sprite*.7>width : x+sprite*.7<0;
    if (gone || sailedPast || (sinking && y-sprite*.7>waterY)) {
      member.escaped=true;
      member.button.remove();
      member.zone?.remove();
      recordEscape('pirate');
      resolveStormFish(member,false);
      continue;
    }
    if (opening && crossesBasket(opening,previousX,previousY,x,y,waterY,+ship.art.style.zIndex)) member.catch(opening);
  }
  if (gone) {
    ship.art.remove();
    ships.delete(ship);
  }
}

function advancePirates(elapsed,opening) {
  for (const ship of ships) moveShip(ship,elapsed,opening);
  if (sessionProgress.lightning<settings.pirateThreshold) { nextPirateCheck=null; return; }
  if (nextPirateCheck===null) nextPirateCheck=activeTime+1000;
  while (activeTime>=nextPirateCheck) {
    nextPirateCheck+=1000;
    if (Math.random()*100<pirateChance()) launchPirateShip();
  }
}
