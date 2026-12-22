function describeRolls({rolls,extra}) {
  const base = rolls+' roll'+(rolls===1 ? '' : 's');
  return extra ? base+' + '+Number((extra*100).toFixed(2))+'% chance of one more' : base;
}

function rollPreviewDistribution({min,max,rolls,extra}) {
  const span = max-min;
  const fractionMean = (1-extra)/(rolls+1)+extra/(rolls+2);
  const secondMoment = (1-extra)*2/((rolls+1)*(rolls+2))+extra*2/((rolls+2)*(rolls+3));
  return {min,max,rolls,extra,mean:meanRollWait(min,max,{rolls,extra}),sd:span*Math.sqrt(Math.max(0,secondMoment-fractionMean**2)),
    tail(wait) {
      if (wait<min) return 1;
      if (wait>=max) return 0;
      const x=(wait-min)/span;
      return (1-x)**rolls*(1-extra*x);
    },
    density(wait) {
      if (wait<min || wait>max || span===0) return 0;
      const x = (wait-min)/span;
      // Differentiate the survival function of the shortest roll, for each roll count.
      const tail = rolls===1 ? 1 : Math.exp((rolls-1)*Math.log1p(-x));
      return tail*((1-extra)*rolls+extra*(rolls+1)*(1-x))/span;
    },
    percentile(p) { return rollWaitAtPercentile(min,max,{rolls,extra},-Math.log1p(-p)); }
  };
}

function intervalStats(rates,fraction=1,scale=1) {
  return rollPreviewDistribution({min:rates.min*scale,max:rates.max*scale,...rollOdds(rates.credit*fraction)});
}

// Interval settings from the Dec 10 release (a42e964), independent of live edits.
const dec10Intervals=(()=>{
  const stage=(rate,count)=>({rate,count,cap:rate*count});
  return {
    baseMinInterval:800,baseMaxInterval:8000,startingRollCredit:0,
    intervalStages:{
      min:[10,0,6,5,4,3,2,1].map(rate=>stage(rate,rate ? 10 : 0)),
      max:Array.from({length:8},()=>stage(0,0)),
      maxTotal:[stage(200,10),stage(50,20),stage(20,50)]
    },
    catchBonuses:[4,4,4,2,2,0,0].map(rate=>stage(rate,rate ? 25 : 0))
  };
})();

function dec10Rates(counts) {
  // The release counted only the first seven kinds, including for total stages.
  return baseSpawnRates(counts.slice(0,dec10Intervals.catchBonuses.length),dec10Intervals);
}

const intervalPreview = document.querySelector('#interval-preview');
const compareRelease=document.querySelector('#compare-release');
const previewPhase = document.querySelector('#preview-phase');
const curveCount=document.querySelector('#curve-count');
const curveRange=document.querySelector('#curve-range');
const curvePhase=document.querySelector('#curve-phase');
const playStage=document.querySelector('#play-stage');
let lastPlotKey;

function refreshPreview() { updateIntervalPreview(spawnRates()); }
intervalPreview.addEventListener('toggle',()=>{ if (intervalPreview.open) refreshPreview(); });
previewPhase.addEventListener('change',refreshPreview);
compareRelease.addEventListener('change',refreshPreview);
curvePhase.addEventListener('change',()=>{
  previewPhase.value='curve';
  refreshPreview();
});
curveCount.addEventListener('input',()=>{
  previewPhase.value='curve';
  refreshPreview();
});
curveRange.addEventListener('change',()=>{
  curveCount.max=curveRange.value;
  previewPhase.value='curve';
  refreshPreview();
});

// A representative catch history. Give each type its expected share of the
// next catch, then award the fish furthest behind its running expectation.
function projectedCatches(limit) {
  const counts={...emptyProgress}, owed={...emptyProgress};
  const path=[{...counts}];
  for (let i=0;i<limit;i++) {
    const odds=spawnChances(0,counts,null);
    owed.normal++;
    for (const kind of ['golden','rainbow','cloud','flying']) {
      owed[kind]+=odds[kind]/100;
      owed.normal-=odds[kind]/100;
    }
    let next='normal';
    for (const kind in odds) if (owed[kind]>owed[next]) next=kind;
    owed[next]--;
    counts[next]++;
    path.push({...counts});
  }
  return path;
}

function projectedPhase() {
  const key=curvePhase.value;
  if (key==='lull') return {fraction:0,scale:1};
  return {fraction:1,scale:key==='normal' ? 1 : 1-settings[key]/100};
}

function curveStyle(ctx,release) {
  ctx.strokeStyle=release ? '#a3441d' : '#356958';
  ctx.lineWidth=release ? 3.5 : 5;
  ctx.setLineDash(release ? [14,9] : []);
}

let curveKey,curvePath,curvePoints,curveSelection;
function updateRateCurve() {
  const canvas=document.querySelector('#rate-chart');
  const limit=Number(curveRange.value);
  const selected=curveCount.valueAsNumber;
  const {fraction,scale}=projectedPhase();
  const compare=compareRelease.checked;
  const key=JSON.stringify([limit,curvePhase.value,compare,canvas.clientWidth,settings,hatIntervalScale(),
    hatBonus(sessionProgress.player,'spawn'),hatBonus(sessionProgress.player,'cloud'),hatBonus(sessionProgress.player,'flying')]);
  const countsAt=n=>fishKinds.map(kind=>curvePath[n][kind]);
  function ratesAt(n) {
    const counts=countsAt(n);
    const values=[60000/intervalStats(spawnRates(counts),fraction,scale).mean];
    if (compare) values.push(60000/intervalStats(dec10Rates(counts),fraction).mean);
    return values;
  }
  if (key!==curveKey) {
    for (const option of curvePhase.options) {
      if (option.value.startsWith('swell')) option.textContent='Swell −'+settings[option.value]+'%';
    }
    curveKey=key;
    curvePath=projectedCatches(limit);
    const segments=Math.min(200,limit);
    curvePoints=Array.from({length:segments+1},(_,i)=>ratesAt(Math.round(i*limit/segments)));
    curveSelection=null;
  }
  if (selected===curveSelection) return countsAt(selected);
  curveSelection=selected;
  const values=ratesAt(selected);
  document.querySelector('#curve-end').textContent=limit.toLocaleString();
  document.querySelector('#curve-caption').textContent=`${selected.toLocaleString()} catches · ${values.map(v=>v.toFixed(2)).join(' vs ')} fish/min`;
  const mix=fishKinds.filter(k=>curvePath[selected][k]).map(k=>curvePath[selected][k]+' '+k);
  document.querySelector('#curve-mix').textContent='Estimated mix · '+(mix.join(' · ') || 'New pond');
  const shares=swellShares(swellRates(false,curvePath[selected]));
  const reductions=[settings.swellSmall,settings.swellLarge,settings.swellHuge,settings.swellExtreme];
  document.querySelector('#curve-swells').textContent=settings.swellsEnabled
    ? 'Swell odds · '+reductions.map((size,i)=>`−${size}% at ${shares[i]}`).join(' · ') : 'Swells disabled';
  canvas.width=Math.max(250,canvas.clientWidth)*2;
  canvas.height=canvas.clientHeight*2;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const unit=10;
  const ceiling=Math.max(1,Math.ceil(Math.max(...values,...curvePoints.flat())/unit))*unit;
  ctx.font='24px monospace';
  const left=ctx.measureText(String(ceiling)).width+16;
  const x=ratio=>left+ratio*(w-left-14), y=value=>h-22-value/ceiling*(h-44);
  ctx.fillStyle='#365e50';
  ctx.strokeStyle='#bdccb9';
  ctx.textBaseline='middle';
  for (const v of [0,ceiling/2,ceiling]) {
    ctx.fillText(v,6,y(v));
    ctx.beginPath(); ctx.moveTo(left,y(v)); ctx.lineTo(w,y(v)); ctx.stroke();
  }
  values.forEach((value,j)=>{
    curveStyle(ctx,j===1);
    ctx.beginPath();
    curvePoints.forEach((row,i)=>ctx.lineTo(x(i/(curvePoints.length-1)),y(row[j])));
    ctx.stroke();
    ctx.fillStyle=ctx.strokeStyle;
    ctx.beginPath(); ctx.arc(x(selected/limit),y(value),j ? 6 : 9,0,2*Math.PI); ctx.fill();
  });
  return countsAt(selected);
}

function drawDensityCurve(models) {
  const canvas=document.querySelector('#interval-chart'), ctx=canvas.getContext('2d');
  const w=canvas.width,h=canvas.height,top=10,bottom=h-5;
  // A single time axis and density scale preserve both the range and peak differences.
  const min=Math.min(...models.map(m=>m.min)),max=Math.max(...models.map(m=>m.max));
  const peak=Math.max(...models.map(m=>m.density(m.min)));
  const x=wait=>max===min ? w/2 : 4+(w-8)*(wait-min)/(max-min);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.strokeStyle='#c5cfbb';
  for (const y of [top,(top+bottom)/2,bottom]) {
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke();
  }
  models.forEach((model,j)=>{
    curveStyle(ctx,j===1);
    ctx.beginPath();
    ctx.moveTo(x(model.min),bottom);
    if (model.min===model.max) {
      ctx.lineTo(x(model.min),top);
    } else {
      const samples=Math.ceil(x(model.max)-x(model.min)) || 1;
      for (let i=0;i<=samples;i++) {
        const wait=i===samples ? model.max : model.min+(model.max-model.min)*i/samples;
        ctx.lineTo(x(wait),bottom-(bottom-top)*model.density(wait)/peak);
      }
      ctx.lineTo(x(model.max),bottom);
    }
    ctx.stroke();
  });
  ctx.restore();
  document.querySelector('#plot-scale').textContent=peak
    ? 'Density scale: 0–'+Number((peak*1000).toPrecision(3))+' per second.' : 'Fixed intervals.';
  document.querySelector('#plot-min').textContent=plotMs(min)+' ms';
  document.querySelector('#plot-mid').textContent=min===max ? '' : plotMs((min+max)/2)+' ms';
  document.querySelector('#plot-max').textContent=min===max ? '' : plotMs(max)+' ms';
}

function plotMs(value) { return Number(value.toFixed(1)).toLocaleString(); }

function updateIntervalPreview(rates) {
  if (!intervalPreview.open || !document.querySelector('#debug').open) return;
  const projected=updateRateCurve();
  const phase=previewPhase.value;
  const counts=phase==='curve' ? projected : fishKinds.map(kind=>sessionProgress[kind]);
  if (phase==='curve') rates=spawnRates(counts);
  const {fraction,scale}=phase==='live'
    ? {fraction:bonusFraction(activeTime),scale:swellScale(activeTime)}
    : phase==='curve' ? projectedPhase()
    : {fraction:Number(phase),scale:1};
  // Storms did not suppress extra rolls in the Dec 10 release.
  const releaseFraction=phase==='live' ? lullFraction(activeTime) : fraction;
  const release=compareRelease.checked ? dec10Rates(counts) : null;
  const plotKey=[rates.min,rates.max,rates.credit,fraction,scale,
    release?.min,release?.max,release?.credit,releaseFraction].join(',');
  if (plotKey===lastPlotKey) return;
  lastPlotKey=plotKey;
  const models=[intervalStats(rates,fraction,scale)];
  if (release) models.push(intervalStats(release,releaseFraction));
  drawDensityCurve(models);
  const body=document.querySelector('#plot-summary');
  body.replaceChildren();
  const percent=p=>(p*100).toFixed(1)+'%';
  for (const [label,format] of [
    ['Fish/min',m=>(60000/m.mean).toFixed(2)],
    ['Range (ms)',m=>plotMs(m.min)+'–'+plotMs(m.max)],
    ['Mean (ms)',m=>plotMs(m.mean)],
    ['Middle 80% (ms)',m=>[.1,.9].map(p=>Number(m.percentile(p).toFixed(1))).join('–')],
    ['Std. dev. (ms)',m=>plotMs(m.sd)],
    ['Within 1 s',m=>percent(1-m.tail(1000))],
    ['Over 2 s',m=>percent(m.tail(2000))],
    ['Rolls',m=>m.extra ? m.rolls+' + '+Number((100*m.extra).toFixed(2))+'%' : m.rolls]
  ]) {
    const row=body.insertRow(),heading=document.createElement('th');
    heading.scope='row';
    heading.textContent=label;
    row.append(heading);
    for (const model of models) row.insertCell().textContent=format(model);
  }
}
