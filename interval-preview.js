function describeRolls({rolls,extra}) {
  const base = rolls+' roll'+(rolls===1 ? '' : 's');
  return extra ? base+' + '+Number((extra*100).toFixed(2))+'% chance of one more' : base;
}

function rollPreviewDistribution({min,max,rolls,extra}) {
  const span = max-min;
  const fractionMean = (1-extra)/(rolls+1)+extra/(rolls+2);
  const secondMoment = (1-extra)*2/((rolls+1)*(rolls+2))+extra*2/((rolls+2)*(rolls+3));
  return {min,max,mean:meanRollWait(min,max,{rolls,extra}),sd:span*Math.sqrt(Math.max(0,secondMoment-fractionMean**2)),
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

const intervalPreview = document.querySelector('#interval-preview');
const previewPhase = document.querySelector('#preview-phase');
let lastPlotKey;

function refreshPreview() { updateIntervalPreview(spawnRates()); }
intervalPreview.addEventListener('toggle',()=>{ if (intervalPreview.open) refreshPreview(); });
previewPhase.addEventListener('change',refreshPreview);

function drawDensityCurve(model) {
  const canvas = document.querySelector('#interval-chart'), ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height, top = 10, bottom = h-4;
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.strokeStyle = '#c5cfbb';
  for (const y of [top,(top+bottom)/2,bottom]) {
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke();
  }
  ctx.strokeStyle = '#356958';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  const scale = document.querySelector('#plot-scale');
  if (model.min===model.max) {
    ctx.moveTo(w/2,bottom); ctx.lineTo(w/2,top);
    scale.textContent = 'Fixed interval.';
  } else {
    // The shortest-roll density peaks at the minimum interval.
    const peak = model.density(model.min);
    for (let x=2;x<=w-2;x++) {
      const wait = model.min+(model.max-model.min)*(x-2)/(w-4);
      const y = bottom-(bottom-top)*model.density(wait)/peak;
      if (x===2) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    scale.textContent = 'Density scale: 0–'+Number((peak*1000).toPrecision(3))+' per second.';
  }
  ctx.stroke();
  ctx.restore();
}

function updateIntervalPreview(rates) {
  if (!intervalPreview.open || !document.querySelector('#debug').open) return;
  const {min,max,credit} = rates;
  const fraction = previewPhase.value==='live' ? bonusFraction(activeTime) : Number(previewPhase.value);
  const current = {min,max,...rollOdds(credit*fraction)};
  const plotKey = [min,max,current.rolls,current.extra].join(',');
  if (plotKey===lastPlotKey) return;
  lastPlotKey = plotKey;
  const model = rollPreviewDistribution(current);
  drawDensityCurve(model);
  const ms = value=>Number(value.toFixed(1)).toLocaleString();
  document.querySelector('#plot-min').textContent = ms(min)+' ms';
  document.querySelector('#plot-mid').textContent = min===max ? '' : ms((min+max)/2)+' ms';
  document.querySelector('#plot-max').textContent = ms(max)+' ms';
  const body = document.querySelector('#plot-summary');
  body.replaceChildren();
  for (const [label,value] of [
    ['Range (ms)',ms(model.min)+'–'+ms(model.max)],
    ['Mean (ms)',ms(model.mean)],
    ['Middle 80% (ms)',ms(model.percentile(.1))+'–'+ms(model.percentile(.9))],
    ['Std. deviation (ms)',ms(model.sd)]
  ]) {
    const row = body.insertRow(), heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    row.insertCell().textContent = value;
  }
  document.querySelector('#roll-count').textContent = describeRolls(current);
}
