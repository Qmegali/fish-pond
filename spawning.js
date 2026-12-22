// With n guaranteed rolls and chance f of one more, the probability of a
// wait exceeding a fraction x of the range is (1-x)^n * (1-f*x).
function rollOdds(credit) {
  return {rolls:1+Math.floor(credit/100),extra:(credit%100)/100};
}

function meanRollWait(min,max,{rolls,extra}) {
  return min+(max-min)*((1-extra)/(rolls+1)+extra/(rolls+2));
}

// Invert that survival function. Keeping the same random percentile for an
// in-flight wait lets fractional roll credit fade continuously across integers.
function rollWaitAtPercentile(min,max,{rolls,extra},logTail) {
  let z = logTail/(rolls+extra);
  if (extra>0) {
    for (let i=0;i<8;i++) {
      const logMix = Math.log1p(extra*Math.expm1(-z));
      const error = rolls*z-logMix-logTail;
      if (Math.abs(error)<=Number.EPSILON*Math.max(1,logTail)) break;
      z -= error/(rolls+extra*Math.exp(-z-logMix));
    }
  }
  return min-(max-min)*Math.expm1(-z);
}

const phaseNames = {normal:'Normal',fadeOut:'Entering lull',hold:'Lull',fadeIn:'Leaving lull'};
let phase = 'normal', phaseStart = 0, phaseEnd = Infinity;
let scheduleTime = 0, progress = 0, pendingWait = null;
let swell=null, nextSwell=Infinity, swellGap=null;

function catchBonus(stage,count=0) {
  return Math.min(stage.cap,Math.min(count,stage.count)*stage.rate);
}

function swellRates(atCap=false,counts=sessionProgress) {
  const total=counts===sessionProgress ? score : Object.values(counts).reduce((sum,n)=>sum+n,0);
  function bonus(rows) {
    return rows.reduce((sum,row,i)=>{
      if (i>fishKinds.length) return sum;
      const catches=atCap ? Infinity : i===0 ? total : counts[fishKinds[i-1]];
      return sum+catchBonus(row,catches);
    },0);
  }
  const largeChance=Math.min(100,settings.swellLargeChance+bonus(settings.swellChanceBonuses));
  const hugeChance=Math.min(100,bonus(settings.swellHugeChanceBonuses));
  const extremeChance=Math.min(100,settings.swellExtremeChance+bonus(settings.swellExtremeChanceBonuses));
  const frequency=1+bonus(settings.swellFrequencyBonuses)/100;
  return {largeChance,hugeChance,extremeChance,min:settings.swellSpacingMin/frequency,max:settings.swellSpacingMax/frequency};
}

// Keep the same gap roll as catches or tuning change. Never interrupt a swell.
function refreshSwellTiming(time=activeTime) {
  if (!swellGap) return;
  const {min,max}=swellRates();
  const gap=(min+swellGap.roll*(max-min))*1000;
  nextSwell=Math.max(time,swell?.end ?? 0,swellGap.start+gap);
}

function scheduleSwell(time) {
  swellGap={start:time,roll:Math.random()};
  refreshSwellTiming(time);
}

function resetSwells(time) {
  swell=null;
  swellGap=null;
  nextSwell=Infinity;
  if (settings.swellsEnabled) scheduleSwell(time);
}

function rollSwellReduction() {
  const {largeChance,hugeChance,extremeChance}=swellRates();
  if (Math.random()*100>=largeChance) return settings.swellSmall;
  if (Math.random()*100>=hugeChance) return settings.swellLarge;
  return extremeChance>0 && Math.random()*100<extremeChance ? settings.swellExtreme : settings.swellHuge;
}

function startSwell(time,previewPercent) {
  const fade=settings.swellFade*1000;
  const crest=time+fade, retreat=crest+secondsBetween(settings.swellHoldMin,settings.swellHoldMax);
  const percent=previewPercent ?? rollSwellReduction();
  swell={start:time,crest,retreat,end:retreat+fade,fade,reduction:percent/100};
  scheduleSwell(time);
}

function swellScale(time) {
  if (!swell) return 1;
  const amount=Math.max(0,Math.min(1,(time-swell.start)/swell.fade,(swell.end-time)/swell.fade));
  return 1-amount*swell.reduction;
}

function secondsBetween(min,max) {
  return (min+Math.random()*(max-min))*1000;
}

function resetLulls(time) {
  phase = 'normal';
  phaseStart = time;
  // In normal play the next boundary is a chance check, not a scheduled lull.
  phaseEnd = settings.lullsEnabled ? time+1000 : Infinity;
}

function startLull(time) {
  phase = 'fadeOut';
  phaseStart = time;
  phaseEnd = time+settings.lullFadeOut*1000;
}

function nextPhase(time) {
  phaseStart = time;
  switch (phase) {
    case 'normal':
      if (Math.random()<settings.lullChance/100) startLull(time);
      else phaseEnd=time+1000;
      break;
    case 'fadeOut':
      phase = 'hold';
      phaseEnd = time+secondsBetween(settings.lullHoldMin,settings.lullHoldMax);
      break;
    case 'hold':
      phase = 'fadeIn';
      phaseEnd = time+settings.lullFadeIn*1000;
      break;
    case 'fadeIn': resetLulls(time); break;
  }
}

function bonusFraction(time) {
  if (storm && time>=storm.start && time<storm.end) return 0;
  return lullFraction(time);
}

function lullFraction(time) {
  if (phase==='normal') return 1;
  if (phase==='hold') return 0;
  const t = Math.max(0,Math.min(1,(time-phaseStart)/(phaseEnd-phaseStart)));
  return phase==='fadeIn' ? t : 1-t;
}

function hatIntervalScale() {
  return 1/sharkSpawnRate();
}

// Rain and the interval previews use the current bounds after catch bonuses.
function spawnRates(counts) {
  const rates=baseSpawnRates(counts);
  const scale=hatIntervalScale();
  rates.min*=scale;
  rates.max*=scale;
  return rates;
}

function rollWait() {
  // Apply the hat live so switching hats preserves the roll and elapsed progress.
  const {min,max,credit}=baseSpawnRates();
  pendingWait={min,max,credit,logTail:-Math.log1p(-Math.random())};
  progress=0;
}

function waitSpeed(time,stormActive) {
  const {min,max,credit,logTail} = pendingWait;
  const odds = rollOdds(stormActive ? 0 : credit*lullFraction(time));
  const wait = rollWaitAtPercentile(min,max,odds,logTail)*(pendingWait.initial ? 1 : swellScale(time)*hatIntervalScale());
  return 1/Math.max(.000001,wait);
}

// Shared interpolation points keep the result independent of animation frame size.
function rampSegment(time,start,end) {
  const step=(end-start)/32;
  let index=Math.min(31,Math.floor((time-start)/step));
  if (index<31 && start+(index+1)*step<=time) index++;
  return [start+index*step,index===31 ? end : start+(index+1)*step];
}

function advanceSpawnSchedule() {
  // Integrate progress through each ramp, including waits already in flight.
  // Carry the exact launch timestamp forward when a frame covers several jumps.
  if (!pendingWait) pendingWait = {min:settings.firstJumpDelay,max:settings.firstJumpDelay,credit:0,logTail:0,initial:true};
  for (let steps=0;steps<128;steps++) {
    if (phaseEnd<=scheduleTime) { nextPhase(scheduleTime); continue; }
    if (scheduleTime>=activeTime) break;
    if (nextSwell<=scheduleTime) startSwell(scheduleTime);
    if (swell && scheduleTime>=swell.end) swell=null;
    const stormActive=storm && scheduleTime>=storm.start && scheduleTime<storm.end;
    let left=phaseStart, right=Math.min(phaseEnd,nextSwell);
    if (stormActive) { left=Math.max(left,storm.start); right=Math.min(right,storm.end); }
    else if (storm && scheduleTime<storm.start) right=Math.min(right,storm.start);
    if (phase==='fadeOut' || phase==='fadeIn') {
      const [lo,hi]=rampSegment(scheduleTime,phaseStart,phaseEnd);
      left=Math.max(left,lo);
      right=Math.min(right,hi);
    }
    if (swell) {
      const [lo,hi]=scheduleTime<swell.crest ? rampSegment(scheduleTime,swell.start,swell.crest)
        : scheduleTime<swell.retreat ? [swell.crest,swell.retreat] : rampSegment(scheduleTime,swell.retreat,swell.end);
      left=Math.max(left,lo);
      right=Math.min(right,hi);
    }
    const end=Math.min(activeTime,right);
    let from=waitSpeed(scheduleTime,stormActive), to=from;
    if ((phase==='fadeOut' || phase==='fadeIn' || (swell && (scheduleTime<swell.crest || scheduleTime>=swell.retreat))) && right>left) {
      const base=waitSpeed(left,stormActive), slope=(waitSpeed(right,stormActive)-base)/(right-left);
      from=base+slope*(scheduleTime-left);
      to=base+slope*(end-left);
    }
    const elapsed = end-scheduleTime;
    const advance = elapsed*(from+to)/2;
    if (progress+advance<1) {
      progress += advance;
      scheduleTime = end;
      continue;
    }
    // Speed is linear inside a ramp segment. Solve its integral for the crossing time.
    const remaining = 1-progress;
    const atJump = Math.sqrt(Math.max(0,from*from+2*(to-from)*remaining/elapsed));
    scheduleTime += Math.min(elapsed,2*remaining/(from+atJump));
    jump(scheduleTime).firstFrameMs = activeTime-scheduleTime;
    rollWait();
  }
}
