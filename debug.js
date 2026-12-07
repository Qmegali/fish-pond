const debugPanel = document.querySelector('#debug');
const debugStatus = document.querySelector('#debug-status');
const basketToggle = document.querySelector('#basket-enabled');
const basketEffectsToggle = document.querySelector('#basket-catch-effects');
const spawnWindow = document.querySelector('#spawn-window');
const normalCountInput = document.querySelector('#debug-normal-count');
const goldenCountInput = document.querySelector('#debug-golden-count');
const rainbowCountInput = document.querySelector('#debug-rainbow-count');
const cloudCountInput = document.querySelector('#debug-cloud-count');
const debugFields = Object.fromEntries(
  Array.from(debugPanel.querySelectorAll('input[name]'), input => [input.name,input])
);

function showProgression() {
  const {min,max} = spawnBounds();
  const chances = spawnChances();
  const odds = ['golden','rainbow','cloud'].map(kind=>Number(chances[kind].toFixed(6))+'% '+kind).join(' · ');
  const {guaranteed,extraPercent} = spawnRolls();
  // The expected minimum of n uniform rolls is 1/(n+1) of the interval.
  const p = extraPercent/100;
  const average = min + (max-min)*((1-p)/(guaranteed+1) + p/(guaranteed+2));
  const intervals = stampCount-1;
  const newest = (nextStamp+jumpStamps.length-1)%jumpStamps.length;
  const oldest = (nextStamp+jumpStamps.length-stampCount)%jumpStamps.length;
  const actual = intervals > 0 ? `${Number(((jumpStamps[newest]-jumpStamps[oldest])/intervals).toFixed(1))} ms` : '—';
  const rolls = `${guaranteed} ${guaranteed===1 ? 'roll' : 'rolls'}`;
  const bonus = extraPercent ? `, ${Number(extraPercent.toFixed(4))}% chance of one more` : '';
  spawnWindow.textContent = `${odds} · Min ${min} ms · Intended avg ${Number(average.toFixed(1))} ms · Actual avg ${actual} (last ${intervals} intervals) · Max ${max} ms · ${rolls}${bonus}.`;
}

function showSettings() {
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

function refreshAfterCountEdit() {
  nextJump = nextSpawnDelay();
  showProgression();
}

for (const [kind,input] of Object.entries({
  normal:normalCountInput, golden:goldenCountInput, rainbow:rainbowCountInput, cloud:cloudCountInput
})) {
  input.addEventListener('input', () => {
    const value = input.valueAsNumber;
    if (!input.validity.valid || !Number.isSafeInteger(value)) return;
    changeProgress(counts=>{ counts[kind]=value; },refreshAfterCountEdit);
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

for (const [key,input] of Object.entries(debugFields)) {
  input.addEventListener('input', () => {
    if (!input.validity.valid) return;
    settings[key] = input.value === '' ? null : input.valueAsNumber;
    if (key==='basketRainbowThreshold') updateBasket();
    debugStatus.textContent = '';
    if (input.closest('#spawn-timing')) {
      nextJump = nextSpawnDelay();
    }
    showProgression();
  });
  input.addEventListener('blur', () => {
    if (!input.validity.valid) {
      input.value = settings[key] ?? '';
      debugStatus.textContent = `Use a value from ${input.min} to ${input.max}.`;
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
  Object.assign(settings, releaseBalance);
  updateBasket();
  nextJump = nextSpawnDelay();
  showSettings();
  debugStatus.textContent = 'Default settings restored.';
});
document.querySelector('#reset-counters').addEventListener('click', () => {
  changeProgress(counts=>Object.assign(counts,emptyProgress),()=>{
    refreshAfterCountEdit();
    showCountFields();
    debugStatus.textContent = 'All counters reset.';
  });
});
