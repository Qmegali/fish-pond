const debugPanel = document.querySelector('#debug');
const travelSpeeds=document.querySelector('#travel-speeds');
const dimensionControls=document.querySelector('#dimension-controls');
function syncTravelScaling() {
  for (const slider of dimensionControls.querySelectorAll('[data-travel-setting]')) {
    slider.value=settings[slider.dataset.travelSetting];
    slider.nextElementSibling.textContent=slider.value+'%';
  }
  updateTravelFactor();
}
dimensionControls.addEventListener('input',event=>{
  const key=event.target.dataset.travelSetting;
  if (!key) return;
  settings[key]=event.target.valueAsNumber;
  syncTravelScaling();
});
const fpsToggle=document.querySelector('#show-frame-rate');
const fpsOutput=document.querySelector('#frame-rate');
let frameCount=0, frameTime=0, longestFrame=0;
fpsToggle.addEventListener('change',()=>{
  fpsOutput.hidden=!fpsToggle.checked;
  fpsOutput.textContent='Measuring FPS…';
  frameCount=frameTime=longestFrame=0;
});
function recordFrameInterval(elapsed) {
  if (!fpsToggle.checked || elapsed<=0) return;
  frameCount++;
  frameTime+=elapsed;
  longestFrame=Math.max(longestFrame,elapsed);
  if (frameTime<1000) return;
  fpsOutput.textContent=Math.round(1000*frameCount/frameTime)+' FPS · longest frame '+Math.round(longestFrame)+' ms';
  frameCount=frameTime=longestFrame=0;
}
const speedControls=[];
for (const [kind,title] of Object.entries({normal:'Normal / golden',rainbow:'Rainbow',cloud:'Cloud',flying:'Flying',rain:'Rain',lightning:'Lightning bolt'})) {
  const label=document.createElement('label'), slider=document.createElement('input'), value=document.createElement('output');
  slider.type='range';
  slider.min=10;
  slider.max=250;
  slider.id=kind+'-travel-percent';
  slider.setAttribute('aria-label',title+' travel speed');
  value.htmlFor.value=slider.id;
  label.append(title,slider,value);
  travelSpeeds.append(label);
  function sync() {
    slider.value=settings.travelSpeedPercent[kind];
    value.textContent=slider.value+'%';
  }
  slider.addEventListener('input',()=>{
    settings.travelSpeedPercent[kind]=slider.valueAsNumber;
    sync();
  });
  speedControls.push(sync);
}
const originalFishSpeed=document.querySelector('#original-fish-speed');
originalFishSpeed.addEventListener('change',()=>{
  settings.fishTravelSpeed=originalFishSpeed.checked ? 1 : .63;
});
const debugStatus = document.querySelector('#debug-status');
const stormOptions=debugPanel.querySelectorAll('[data-storm-option]');
for (const input of stormOptions) {
  input.addEventListener('change',()=>{
    settings[input.dataset.stormOption]=input.checked;
    if (!settings.postStormRainbow) postStormRainbows.length=0;
    showProgression();
  });
}
const basketToggle = document.querySelector('#basket-enabled');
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
const fishLabels=fishKinds.map(kind=>kind[0].toUpperCase()+kind.slice(1));
const stageNames=['Normal 1','Normal 2',...fishLabels.slice(1)];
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
  renderRows(bonusTable.tBodies[0],fishLabels,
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
const flyingCountInput = document.querySelector('#debug-flying-count');
const rainCountInput = document.querySelector('#debug-rain-count');
const lightningCountInput = document.querySelector('#debug-lightning-count');
const debugFields = Object.fromEntries(
  Array.from(debugPanel.querySelectorAll('input[name]'), input => [input.name,input])
);

function showProgression() {
  const rates = spawnRates();
  updateIntervalPreview(rates);
  const end = spawnRates(fishKinds.map(()=>Infinity));
  const endMean = meanRollWait(end.min,end.max,rollOdds(end.credit));
  const endgame = `Endgame ${Number(end.min.toFixed(3))}–${Number(end.max.toFixed(3))} ms · normal avg ${Math.round(endMean)} ms`;
  document.querySelector('#endgame-range').textContent = endgame;
  const chances = spawnChances();
  const odds = ['golden','rainbow','cloud','flying'].map(kind=>Number(chances[kind].toFixed(6))+'% '+kind).join(' · ');
  const intervals = Math.max(0,stampCount-1);
  const newest = (nextStamp+jumpStamps.length-1)%jumpStamps.length;
  const oldest = (nextStamp+jumpStamps.length-stampCount)%jumpStamps.length;
  const actual = intervals > 0 ? `${Number(((jumpStamps[newest]-jumpStamps[oldest])/intervals).toFixed(1))} ms` : '—';
  const factors = fishKinds.map((kind,i)=>`${kind} +${Number(rates.bonuses[i].toFixed(3))}%`).join(' · ');
  const weatherOdds=weatherChances();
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
    factors, odds,
    `Storm: ${Number(weatherOdds.storm.toFixed(4))}% per clear second · Thunder: ${Number(weatherOdds.thunder.toFixed(4))}% of storms`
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
  syncTravelScaling();
  for (const sync of speedControls) sync();
  for (const input of stormOptions) input.checked=settings[input.dataset.stormOption];
  originalFishSpeed.checked=settings.fishTravelSpeed===1;
  renderStageEditor();
  renderBonusEditor();
  lullToggle.checked = settings.lullsEnabled;
  lullPreview.disabled = !settings.lullsEnabled;
  hitboxToggle.checked = settings.showCatchHitboxes;
  basketToggle.checked = settings.basketEnabled;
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
  flyingCountInput.value = flyingScore;
  rainCountInput.value = sessionProgress.rain;
  lightningCountInput.value = sessionProgress.lightning;
}

for (const [kind,input] of Object.entries({
  normal:normalCountInput, golden:goldenCountInput, rainbow:rainbowCountInput, cloud:cloudCountInput, flying:flyingCountInput,
  rain:rainCountInput, lightning:lightningCountInput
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

for (const button of document.querySelectorAll('[data-preview-weather]')) {
  button.addEventListener('click',()=>{
    debugPanel.close();
    if (paused) pauseButton.click();
    startStorm(activeTime,button.dataset.previewWeather==='thunder',true);
  });
}

basketToggle.addEventListener('change', () => {
  settings.basketEnabled = basketToggle.checked;
  updateBasket();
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
    for (const [low,high] of [['lullSpacingMin','lullSpacingMax'],['lullHoldMin','lullHoldMax'],
      ['stormChanceBase','stormChanceCap'],['thunderChanceBase','thunderChance'],
      ['stormDurationMin','stormDurationMax'],['rainFlightMin','rainFlightMax'],
      ['strikeDepthMin','strikeDepthMax'],['rainIntervalMinPercent','rainIntervalMaxPercent'],
      ['firstStrikeMin','firstStrikeMax'],['strikeSpacingMin','strikeSpacingMax']]) {
      if ((key===low && input.valueAsNumber>settings[high]) || (key===high && input.valueAsNumber<settings[low])) {
        debugStatus.textContent = 'The minimum must be at or below the maximum.';
        input.setCustomValidity(debugStatus.textContent);
        return;
      }
    }
    if (!input.validity.valid) return;
    if (['strikeDuration','strikeTravel'].includes(key)) {
      const timing={...settings,[key]:input.valueAsNumber};
      if (timing.strikeTravel>timing.strikeDuration) {
        debugStatus.textContent='The time at full brightness must cover bolt travel time.';
        input.setCustomValidity(debugStatus.textContent);
        return;
      }
    }
    settings[key] = input.value === '' ? null : input.valueAsNumber;
    if (phase==='normal' && (key==='lullSpacingMin' || key==='lullSpacingMax')) resetLulls(activeTime);
    if (key==='basketRainThreshold') updateBasket();
    if (key==='pauseGoldenThreshold') updatePauseUnlock();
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
  if (event.key.toLowerCase()==='p' && !debugPanel.open && !event.isComposing &&
      !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest?.('input,textarea,select,[contenteditable="true"]')) {
    event.preventDefault();
    if (!event.repeat) pauseButton.click();
  }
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
let counterTaps=0;
stage.addEventListener('click',event=>{
  counterTaps=event.target===count ? counterTaps+1 : 0;
  if (counterTaps===10) {
    counterTaps=0;
    openDebug();
  }
});
window.addEventListener('blur', () => { backtickArmed=false; counterTaps=0; });
debugPanel.addEventListener('close', () => {
  backtickArmed = false;
  counterTaps=0;
  updateBasket();
});

document.querySelector('#debug-close').addEventListener('click', () => debugPanel.close());
document.querySelector('#export-balance').addEventListener('click', () => {
  const balance = {...settings};
  // Omit retired controls when exporting from an older release file.
  for (const key of ['stormSpacingMin','stormSpacingMax','strikeBranchStyle','basketCatchEffects']) delete balance[key];
  // Playtest odds and overlays should not become player defaults.
  for (const key of ['chanceOverride','rainbowChanceOverride','cloudChanceOverride','flyingChanceOverride','showCatchHitboxes']) {
    balance[key] = releaseBalance[key];
  }
  const source = '// Fish Pond release settings. Percentages use 0.5 for 0.5%.\n' +
    'const releaseBalance = Object.freeze(' + JSON.stringify(balance,null,2) + ');\n';
  const url = URL.createObjectURL(new Blob([source],{type:'text/javascript;charset=utf-8'}));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'balance.js';
  debugPanel.append(download);
  download.click();
  download.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  debugStatus.textContent = 'Use the downloaded balance.js in the game folder. Test counts, chance overrides and overlays are excluded.';
});
document.querySelector('#debug-defaults').addEventListener('click', () => {
  previewPhase.value = 'live';
  Object.assign(settings,releaseSettings());
  resetLulls(activeTime);
  stageModes.bonus = 'count';
  stageModes.min = stageModes.max = 'cap';
  liveStats.hidden = true;
  liveStatsToggle.checked = false;
  fpsToggle.checked=false;
  fpsOutput.hidden=true;
  updateBasket();
  updatePauseUnlock();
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
