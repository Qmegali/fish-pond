// Draw on a small integer grid so the landscape keeps its pixel edges at every size.
const pond = document.querySelector('#pond');
const pondPalettes={
    clear:['#c4e2dc','#f0eed1','#a8d2c3','#96c7b9','#76b0a5'],
    rain:['#718fad','#d2dcd7','#7eb6bc','#65a7b1','#4e909f'],
    thunder:['#526585','#b6c4cd','#679fae','#538e9f','#40798a']
};
function paintPond(width, height, canvas=pond, weather='clear') {
  const pixel = Math.max(2, Math.min(4, Math.round(width / 420)));
  const w = canvas.width = Math.ceil(width / pixel);
  const h = canvas.height = Math.ceil(height / pixel);
  const c = canvas.getContext('2d');
  const palette=pondPalettes[weather];
  let seed = 2026;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  function rect(x,y,dx,dy,color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x),Math.round(y),Math.ceil(dx),Math.ceil(dy));
  }
  const bank = Math.round(h * .54);
  const sky = c.createLinearGradient(0,0,0,bank);
  sky.addColorStop(0,palette[0]); sky.addColorStop(1,palette[1]);
  c.fillStyle = sky; c.fillRect(0,0,w,bank);
  function cloud(x,y,size) {
    [[0,5,31,2],[4,3,23,3],[9,1,12,4],[12,0,6,3],[22,3,5,3],[-3,7,37,1]].forEach(([a,b,d,e])=>rect(x+a*size,y+b*size,d*size,e*size,'#faf8df'));
  }
  if (weather==='clear') {
    cloud(w*.10,h*.23,1); cloud(w*.42,h*.16,.72); cloud(w*.71,h*.235,1.18); cloud(w*.92,h*.14,.65);
  }
  // Layered distant banks use quantized heights and a few flat runs along each ridge.
  for (let x=0; x<w; x+=3) {
    const t=x/w;
    const far=bank-Math.round((.048+.038*Math.cos(10*t-.4)+.023*Math.sin(20*t))*h/2)*2;
    rect(x,far,3,bank-far,'#b6cdb0');
  }
  for (let x=0; x<w; x+=2) {
    const t=x/w;
    const middle=bank-Math.round((.035+.023*Math.cos(13*t+.7)+.013*Math.sin(27*t))*h/2)*2;
    rect(x,middle,2,bank-middle,'#95b99c');
  }
  // Small deciduous crowns break up the far shoreline.
  for (let x=-3;x<w;x+=3+Math.floor(random()*5)) {
    const grove = (1+Math.cos(x/w*17+.5))/2;
    const tall = 2+Math.round((3+6*random())*grove);
    rect(x,bank-tall,5,tall,'#779e7e');
    rect(x+1,bank-tall-2,3,2,'#779e7e');
    rect(x-2,bank-tall+3,3,Math.max(1,tall-3),'#779e7e');
  }
  rect(0,bank-2,w,2,'#a5b67f');
  const water = c.createLinearGradient(0,bank,0,h);
  water.addColorStop(0,palette[2]); water.addColorStop(.3,palette[3]); water.addColorStop(1,palette[4]);
  c.fillStyle=water; c.fillRect(0,bank,w,h-bank);
  for(let i=0;i<w*.78;i++) {
    const t=random(), x=random()*w, y=bank+(h-bank)*t*t;
    const color = random()>.52 ? '#e3ecd2' : '#68a898';
    c.globalAlpha=.29+random()*.36;
    const len=2+random()*(3+t*8);
    rect(x,y,len,1,color);
    if(t>.25 && random()>.76) rect(x+len+2,y-1,2,1,color);
  }
  c.globalAlpha=1;
}
