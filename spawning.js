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
let phase = 'normal', phaseStart = 0, phaseEnd = Infinity, followingLull = Infinity;
let scheduleTime = 0, progress = 0, pendingWait = null;

function secondsBetween(min,max) {
  return (min+Math.random()*(max-min))*1000;
}

function resetLulls(time) {
  phase = 'normal';
  phaseStart = time;
  phaseEnd = settings.lullsEnabled ? time+secondsBetween(settings.lullSpacingMin,settings.lullSpacingMax) : Infinity;
}

function startLull(time) {
  phase = 'fadeOut';
  phaseStart = time;
  phaseEnd = time+settings.lullFadeOut*1000;
  followingLull = time+secondsBetween(settings.lullSpacingMin,settings.lullSpacingMax);
}

function nextPhase(time) {
  phaseStart = time;
  switch (phase) {
    case 'normal': startLull(time); break;
    case 'fadeOut':
      phase = 'hold';
      phaseEnd = time+secondsBetween(settings.lullHoldMin,settings.lullHoldMax);
      break;
    case 'hold':
      phase = 'fadeIn';
      phaseEnd = time+settings.lullFadeIn*1000;
      break;
    case 'fadeIn':
      phase = 'normal';
      phaseEnd = Math.max(time,followingLull);
      break;
  }
}

function bonusFraction(time) {
  if (phase==='normal') return 1;
  if (phase==='hold') return 0;
  const t = Math.max(0,Math.min(1,(time-phaseStart)/(phaseEnd-phaseStart)));
  return phase==='fadeIn' ? t : 1-t;
}

function rollWait() {
  const {min,max,credit} = spawnRates();
  pendingWait = {min,max,credit,logTail:-Math.log1p(-Math.random())};
  progress = 0;
}

function waitSpeed(time) {
  const {min,max,credit,logTail} = pendingWait;
  const odds = rollOdds(credit*bonusFraction(time));
  const wait = rollWaitAtPercentile(min,max,odds,logTail);
  return 1/Math.max(.000001,wait);
}

function advanceSpawnSchedule() {
  // Integrate progress through each ramp, including waits already in flight.
  // Carry the exact launch timestamp forward when a frame covers several jumps.
  if (!pendingWait) pendingWait = {min:settings.firstJumpDelay,max:settings.firstJumpDelay,credit:0,logTail:0};
  for (let steps=0;steps<128 && scheduleTime<activeTime;steps++) {
    if (phaseEnd<=scheduleTime) { nextPhase(scheduleTime); continue; }
    let end = Math.min(activeTime,phaseEnd);
    let from = waitSpeed(scheduleTime), to = from;
    if (phase==='fadeOut' || phase==='fadeIn') {
      // Use the same ramp segments at every frame rate, even on a long frame.
      const step = (phaseEnd-phaseStart)/32;
      let index = Math.min(31,Math.floor((scheduleTime-phaseStart)/step));
      if (index<31 && phaseStart+(index+1)*step<=scheduleTime) index++;
      const left = phaseStart+index*step, right = index===31 ? phaseEnd : phaseStart+(index+1)*step;
      end = Math.min(end,right);
      const startSpeed = waitSpeed(left), slope = (waitSpeed(right)-startSpeed)/(right-left);
      from = startSpeed+slope*(scheduleTime-left);
      to = startSpeed+slope*(end-left);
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
