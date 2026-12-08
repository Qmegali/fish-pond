const debugPanel = document.querySelector('#debug');
const debugStatus = document.querySelector('#debug-status');
const basketToggle = document.querySelector('#basket-enabled');
const basketEffectsToggle = document.querySelector('#basket-catch-effects');
const hitboxToggle = document.querySelector('#show-hitboxes');
const spawnWindow = document.querySelector('#spawn-window');
const liveStats = document.querySelector('#live-stats');
const liveStatsToggle = document.querySelector('#show-live-stats');
let selectedBound = 'min';
const boundButtons = document.querySelectorAll('#stage-bound [data-bound]');
const columnButtons = document.querySelectorAll('#stage-table [data-result]');
const bonusTable = document.querySelector('#bonus-table');
const lullToggle = document.querySelector('#lulls-enabled');
const lullPreview = document.querySelector('#preview-lull');
const stageBody = document.querySelector('#stage-table tbody');
const stageNames = ['Normal 1','Normal 2','Golden','Rainbow','Cloud'];
const stageModes = {min:'cap',max:'cap',bonus:'count'};
const stageColumns = {rate:'ms/catch',cap:'Cap',count:'Catches'};

function deriveStage(stage,key) {
  const next = {...stage};
  if (key==='cap') next.cap = next.rate*next.count;
  if (key==='rate') next.rate = next.count ? next.cap/next.count : 0;
  if (key==='count') {
    const ratio = next.rate ? next.cap/next.rate : 0;
    const nearest = Math.round(ratio);
    next.count = nearest>0 && Math.abs(ratio-nearest)<=Number.EPSILON*ratio ? nearest : Math.ceil(ratio);
  }
  if (!Object.values(next).every(n=>Number.isFinite(n) && n>=0) ||
      !Number.isSafeInteger(next.count) || (next.cap>0 && (!next.rate || !next.count))) return null;
  return next;
}

function renderStageEditor() {
  const bound = selectedBound;
  const result = stageModes[bound];
  for (const button of boundButtons) button.setAttribute('aria-pressed',button.dataset.bound===bound);
  for (const button of columnButtons) button.setAttribute('aria-pressed',button.dataset.result===result);
  const totalStages = bound==='max' ? settings.intervalStages.maxTotal : [];
  const names = totalStages.map((_,i)=>'All catches '+(i+1)).concat(stageNames);
  renderRows(stageBody,names,stageColumns,totalStages.concat(settings.intervalStages[bound]),result);
}

function renderBonusEditor() {
  const result = stageModes.bonus;
  for (const button of bonusTable.querySelectorAll('[data-result]')) button.setAttribute('aria-pressed',button.dataset.result===result);
  renderRows(bonusTable.tBodies[0],['Normal','Golden','Rainbow','Cloud'],
    {rate:'bonus per catch (%)',cap:'bonus cap (%)',count:'catches to cap'},settings.catchBonuses,result);
}

function renderRows(body,names,columns,stages,result) {
  body.replaceChildren();
  names.forEach((name,index)=>{
    const row = body.insertRow();
    const header = document.createElement('th');
    header.scope = 'row';
    header.textContent = name;
    row.append(header);
    const inputs = {};
    for (const [key,label] of Object.entries(columns)) {
      const input = document.createElement('input');
      Object.assign(input,{type:'number',min:'0',step:key==='count' ? '1' : 'any',required:true});
      input.setAttribute('aria-label',name+' '+label);
      input.value = stages[index][key];
      input.readOnly = key===result;
      inputs[key] = input;
      row.insertCell().append(input);
      input.addEventListener('input',()=>{
        if (!input.validity.valid) return;
        const next = deriveStage({...stages[index],[key]:input.valueAsNumber},result);
        if (!next) { debugStatus.textContent = 'A positive cap needs a positive rate and catch count.'; return; }
        Object.assign(stages[index],next);
        inputs[result].value = next[result];
        debugStatus.textContent = '';
        showProgression();
      });
      input.addEventListener('blur',()=>{ input.value = stages[index][key]; });
    }
  });
}

for (const button of boundButtons) button.addEventListener('click',()=>{
  selectedBound = button.dataset.bound;
  renderStageEditor();
});

for (const button of columnButtons) button.addEventListener('click',()=>{
  stageModes[selectedBound] = button.dataset.result;
  renderStageEditor();
  showProgression();
});

for (const button of bonusTable.querySelectorAll('[data-result]')) button.addEventListener('click',()=>{
  stageModes.bonus = button.dataset.result;
  renderBonusEditor();
});

let statsUpdatedAt = -Infinity;
const normalCountInput = document.querySelector('#debug-normal-count');
const goldenCountInput = document.querySelector('#debug-golden-count');
const rainbowCountInput = document.querySelector('#debug-rainbow-count');
const cloudCountInput = document.querySelector('#debug-cloud-count');
const debugFields = Object.fromEntries(
  Array.from(debugPanel.querySelectorAll('input[name]'), input => [input.name,input])
);

function showProgression() {
  const rates = spawnRates();
  const startOdds = rollOdds(settings.startingRollCredit);
  const startMean = meanRollWait(settings.baseMinInterval,settings.baseMaxInterval,startOdds);
  document.querySelector('#base-rate').textContent = (60000/startMean).toFixed(2);
  updateIntervalPreview(rates);
  const end = spawnRates(Infinity,Infinity,Infinity,Infinity);
  const endMean = meanRollWait(end.min,end.max,rollOdds(end.credit));
  const endgame = `Endgame ${Number(end.min.toFixed(3))}–${Number(end.max.toFixed(3))} ms · normal avg ${Math.round(endMean)} ms`;
  document.querySelector('#endgame-range').textContent = endgame;
  const chances = spawnChances();
  const odds = ['golden','rainbow','cloud'].map(kind=>Number(chances[kind].toFixed(6))+'% '+kind).join(' · ');
  const intervals = Math.max(0,stampCount-1);
  const newest = (nextStamp+jumpStamps.length-1)%jumpStamps.length;
  const oldest = (nextStamp+jumpStamps.length-stampCount)%jumpStamps.length;
  const actual = intervals > 0 ? `${Number(((jumpStamps[newest]-jumpStamps[oldest])/intervals).toFixed(1))} ms` : '—';
  const factors = ['normal','golden','rainbow','cloud'].map((kind,i)=>`${kind} +${Number(rates.bonuses[i].toFixed(3))}%`).join(' · ');
  const timeLeft = Number.isFinite(phaseEnd) ? ` · ${Math.max(0,(phaseEnd-activeTime)/1000).toFixed(1)} s left` : '';
  const fraction = bonusFraction(activeTime);
  const oddsNow = rollOdds(rates.credit*fraction);
  const intended = meanRollWait(rates.min,rates.max,oddsNow);
  const currentRate = 60000/intended;
  const lines = [
    `${phaseNames[phase]} · ${Math.round(fraction*100)}% of bonus${timeLeft}`,
    `Active rolls: ${describeRolls(oddsNow)} · full credit ${Number(rates.credit.toFixed(3))}%`,
    `Current target ${currentRate.toFixed(2)}/min`,
    `Active ${Math.round(rates.min)}–${Math.round(rates.max)} ms · ${endgame}`,
    `Intended avg now ${Math.round(intended)} ms · actual avg ${actual} (last ${intervals})`,
    factors, odds
  ].join('\n');
  spawnWindow.textContent = lines;
  if (!liveStats.hidden) liveStats.textContent = lines;
  statsUpdatedAt = activeTime;
}

function refreshLiveStats() {
  if ((debugPanel.open || !liveStats.hidden) && activeTime-statsUpdatedAt>=200) showProgression();
}

liveStatsToggle.addEventListener('change',()=>{
  liveStats.hidden = !liveStatsToggle.checked;
  showProgression();
});
lullToggle.addEventListener('change',()=>{
  settings.lullsEnabled = lullToggle.checked;
  resetLulls(activeTime);
  lullPreview.disabled = !settings.lullsEnabled;
  showProgression();
});
lullPreview.addEventListener('click',()=>{
  startLull(activeTime);
  showProgression();
  debugPanel.close();
});

function showSettings() {
  renderStageEditor();
  renderBonusEditor();
  lullToggle.checked = settings.lullsEnabled;
  lullPreview.disabled = !settings.lullsEnabled;
  hitboxToggle.checked = settings.showCatchHitboxes;
  basketToggle.checked = settings.basketEnabled;
  basketEffectsToggle.checked = settings.basketCatchEffects;
  for (const [key,input] of Object.entries(debugFields)) {
    input.value = settings[key] ?? '';
  }
  showProgression();
}

function showCountFields() {
  normalCountInput.value = normalCatches();
  goldenCountInput.value = goldenScore;
  rainbowCountInput.value = rainbowScore;
  cloudCountInput.value = cloudScore;
}

for (const [kind,input] of Object.entries({
  normal:normalCountInput, golden:goldenCountInput, rainbow:rainbowCountInput, cloud:cloudCountInput
})) {
  input.addEventListener('input', () => {
    const value = input.valueAsNumber;
    if (!input.validity.valid || !Number.isSafeInteger(value)) return;
    changeProgress(counts=>{ counts[kind]=value; },showProgression);
    debugStatus.textContent = '';
  });
  input.addEventListener('blur', showCountFields);
}

function openDebug() {
  basket.dock();
  showCountFields();
  showSettings();
  debugStatus.textContent = '';
  debugPanel.showModal();
  updateIntervalPreview(spawnRates());
}

basketToggle.addEventListener('change', () => {
  settings.basketEnabled = basketToggle.checked;
  updateBasket();
  debugStatus.textContent = '';
});

basketEffectsToggle.addEventListener('change', () => {
  settings.basketCatchEffects = basketEffectsToggle.checked;
  debugStatus.textContent = '';
});

hitboxToggle.addEventListener('change', () => {
  settings.showCatchHitboxes = hitboxToggle.checked;
});

for (const [key,input] of Object.entries(debugFields)) {
  input.addEventListener('input', () => {
    input.setCustomValidity('');
    if ((key==='baseMinInterval' && input.valueAsNumber>settings.baseMaxInterval) ||
        (key==='baseMaxInterval' && input.valueAsNumber<settings.baseMinInterval)) {
      debugStatus.textContent = 'The minimum interval must be at or below the maximum.';
      input.setCustomValidity(debugStatus.textContent);
      return;
    }
    for (const [low,high] of [['lullSpacingMin','lullSpacingMax'],['lullHoldMin','lullHoldMax']]) {
      if ((key===low && input.valueAsNumber>settings[high]) || (key===high && input.valueAsNumber<settings[low])) {
        debugStatus.textContent = 'The shortest time must be at or below the longest.';
        input.setCustomValidity(debugStatus.textContent);
        return;
      }
    }
    if (!input.validity.valid) return;
    settings[key] = input.value === '' ? null : input.valueAsNumber;
    if (phase==='normal' && (key==='lullSpacingMin' || key==='lullSpacingMax')) resetLulls(activeTime);
    if (key==='basketRainbowThreshold') updateBasket();
    debugStatus.textContent = '';
    showProgression();
  });
  input.addEventListener('blur', () => {
    if (!input.validity.valid) {
      debugStatus.textContent = input.validationMessage;
      input.setCustomValidity('');
      input.value = settings[key] ?? '';
    }
  });
}

let backtickArmed = false;
document.addEventListener('keydown', event => {
  if (event.key !== '`' || event.ctrlKey || event.altKey || event.metaKey) {
    backtickArmed = false;
    return;
  }
  event.preventDefault();
  if (event.repeat) return;
  backtickArmed = !backtickArmed;
  if (backtickArmed) return;
  if (debugPanel.open) debugPanel.close();
  else openDebug();
});
window.addEventListener('blur', () => { backtickArmed = false; });

let counterTaps = [];
count.addEventListener('click', () => {
  const now = performance.now();
  counterTaps = counterTaps.filter(time => now-time <= 5000);
  counterTaps.push(now);
  if (counterTaps.length === 5) {
    counterTaps = [];
    openDebug();
  }
});
debugPanel.addEventListener('close', () => {
  backtickArmed = false;
  counterTaps = [];
  updateBasket();
});

document.querySelector('#debug-close').addEventListener('click', () => debugPanel.close());
document.querySelector('#debug-defaults').addEventListener('click', () => {
  previewPhase.value = 'live';
  Object.assign(settings, releaseBalance);
  settings.intervalStages = structuredClone(releaseBalance.intervalStages);
  settings.catchBonuses = structuredClone(releaseBalance.catchBonuses);
  resetLulls(activeTime);
  stageModes.bonus = 'count';
  stageModes.min = stageModes.max = 'cap';
  liveStats.hidden = true;
  liveStatsToggle.checked = false;
  updateBasket();
  showSettings();
  debugStatus.textContent = 'Default settings restored.';
});
document.querySelector('#reset-counters').addEventListener('click', () => {
  changeProgress(counts=>Object.assign(counts,emptyProgress),()=>{
    showProgression();
    showCountFields();
    debugStatus.textContent = 'All counters reset.';
  });
});
