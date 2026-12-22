const basketRim = {left:5, top:9, height:2};
const basketBottom = {left:8, top:22, height:1};

function paintBasket(canvas) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const dark = '#50432e', willow = '#857046', light = '#a18a60';
  function block(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  for (let i=0;i<7;i++) {
    for (const x of [1+i,width-5-i]) {
      block(x,1+i,4,4,dark);
      block(x+1,1+i,2,2,light);
    }
  }
  block(basketRim.left,basketRim.top,width-2*basketRim.left,basketRim.height,dark);
  for (let tier=0;tier<3;tier++) {
    const x=6+tier, y=11+tier*4;
    block(x,y,width-2*x,4,dark);
    block(x+1,y,width-2*x-2,4,willow);
  }
  block(7,11,width-14,1,light);
  block(8,17,width-16,1,'#75613f');
  block(basketBottom.left,basketBottom.top,width-2*basketBottom.left,basketBottom.height,dark);
}

// Sweep the fish's center against the painted upper rim.
// Intersect the times spent inside each axis, including parallel and grazing hits.
function crossesBasket(opening,oldX,oldY,x,y,waterline,layer) {
  const {previous,current,halfWidth,halfHeight} = opening;
  const startY = oldY-previous.y, endY = y-current.y;
  if (endY <= startY) return false;
  let enter=0, exit=1;
  function overlaps(start,end,low,high) {
    if(start===end) return start>=low && start<=high;
    const a=(low-start)/(end-start), b=(high-start)/(end-start);
    enter=Math.max(enter,Math.min(a,b));
    exit=Math.min(exit,Math.max(a,b));
    return enter<=exit;
  }
  const extra=hatMargin();
  const crossed=overlaps(oldX-previous.x,x-current.x,-halfWidth-extra,halfWidth+extra)
    && overlaps(startY,endY,-halfHeight-extra,halfHeight+extra)
    && overlaps(oldY,y,-Infinity,waterline);
  if (!crossed || layer===undefined) return crossed;
  const t=(enter+exit)/2;
  return !shipCoversPoint(oldX+t*(x-oldX),oldY+t*(y-oldY),layer);
}

function createBasket(stage) {
  const button = stage.querySelector('#basket');
  const canvas = button.querySelector('canvas');
  paintBasket(canvas);
  let entryAnimation = null;
  let held = false, pointerId = null, touchDrag = false;
  let heldKey = null;
  let current, previous, trayWidth, trayHeight;

  function move(clientX,clientY) {
    const bounds = stage.getBoundingClientRect();
    const grabX = Math.max(0,Math.min(bounds.width,clientX-bounds.left));
    const grabY = Math.max(0,Math.min(bounds.height,clientY-bounds.top));
    const left = grabX-trayWidth/2;
    const top = grabY-trayHeight*(touchDrag ? .85 : .4);
    button.style.left = left+'px';
    button.style.top = top+'px';
    current.x = grabX;
    current.y = top+trayHeight*(basketRim.top+basketRim.height/2)/24;
  }

  function dock() {
    if (!held) return;
    held = false;
    if (pointerId!==null && button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
    pointerId = null;
    touchDrag = false;
    heldKey = null;
    button.classList.remove('held');
    button.style.removeProperty('left');
    button.style.removeProperty('top');
    button.setAttribute('aria-label','Pick up fishing basket');
    button.setAttribute('aria-pressed','false');
  }

  function pickup(x,y) {
    const rect = button.getBoundingClientRect();
    trayWidth = rect.width;
    trayHeight = rect.height;
    entryAnimation?.cancel();
    button.classList.add('held');
    button.setAttribute('aria-label',pointerId!==null && !touchDrag?'Release fishing basket':'Holding fishing basket');
    button.setAttribute('aria-pressed','true');
    held = true;
    // Each pickup has its own anchor so released sprays finish where the basket was.
    current = {};
    move(x,y);
    previous = {...current};
  }

  function setAvailable(available) {
    if (button.hidden === available) {
      dock();
      entryAnimation?.cancel();
      button.hidden = !available;
      if (available) {
        const distance = stage.getBoundingClientRect().right-button.getBoundingClientRect().left;
        entryAnimation = button.animate(
          [{transform:`translateX(${distance}px)`},{transform:'translateX(0)'}],
          {duration:2000,easing:'linear'}
        );
        entryAnimation.startTime = document.timeline.currentTime;
      }
    }
  }
  // Mouse pickup stays active between clicks. Intercept the release before
  // a fish under the pointer can also receive the press.
  window.addEventListener('pointerdown',event=>{
    if (!held || touchDrag || event.pointerId!==pointerId || event.button!==0) return;
    event.preventDefault();
    event.stopPropagation();
    dock();
  },true);
  button.addEventListener('pointerdown',event=>{
    if (held || event.button!==0 || !event.isPrimary) return;
    event.preventDefault();
    pointerId = event.pointerId;
    touchDrag = event.pointerType!=='mouse';
    if (touchDrag) button.setPointerCapture(pointerId);
    pickup(event.clientX,event.clientY);
  });
  window.addEventListener('pointermove',event=>{
    if (!held || event.pointerId!==pointerId) return;
    if (touchDrag && !(event.buttons & 1)) dock();
    else move(event.clientX,event.clientY);
  });
  window.addEventListener('pointerup',event=>{
    if (touchDrag && event.pointerId===pointerId) dock();
  });
  window.addEventListener('pointercancel',event=>{ if (event.pointerId===pointerId) dock(); });
  button.addEventListener('lostpointercapture',event=>{ if (touchDrag && event.pointerId===pointerId) dock(); });
  window.addEventListener('blur',dock);
  window.addEventListener('resize',dock);

  button.addEventListener('blur',()=>{ if (heldKey) dock(); });
  button.addEventListener('keyup',event=>{
    if (heldKey===event.key) { event.preventDefault(); dock(); }
  });
  button.addEventListener('keydown',event=>{
    if (event.key===' ' || event.key==='Enter') {
      event.preventDefault();
      if (!held && !event.repeat) {
        heldKey = event.key;
        const r = button.getBoundingClientRect();
        pickup(r.left+r.width/2,r.top+r.height*.4);
      }
      return;
    }
    if (!held) return;
    if (event.key==='Escape') { event.preventDefault(); dock(); return; }
    const delta = {ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[event.key];
    if (!delta) return;
    event.preventDefault();
    const r = button.getBoundingClientRect();
    move(r.left+r.width/2+delta[0],r.top+r.height*.4+delta[1]);
  });

  function sampleOpening(elapsed) {
    if (!held) return null;
    const scaleY = trayHeight/canvas.height;
    const seconds=elapsed/1000;
    const opening = {previous,current,elapsed,vx:seconds>0 ? (current.x-previous.x)/seconds : 0,
      vy:seconds>0 ? (current.y-previous.y)/seconds : 0,halfWidth:trayWidth*(.5-basketRim.left/canvas.width),
      halfHeight:basketRim.height*scaleY/2};
    previous = {...current};
    return opening;
  }
  function dockedOpening() {
    if (button.hidden) return null;
    const r=button.getBoundingClientRect(), bounds=stage.getBoundingClientRect();
    return {current:{x:r.left-bounds.left+r.width/2,y:r.top-bounds.top+r.height*10/24},
      halfWidth:r.width*.5,halfHeight:r.height*.5};
  }
  return {setAvailable,dock,sampleOpening,dockedOpening,get held() { return held; }};
}
