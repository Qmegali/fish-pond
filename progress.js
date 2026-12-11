// A GitHub Pages account can have several games on the same origin.
const progressKey = 'fish-pond:v1:' + new URL('.',location.href).pathname;
const emptyProgress = Object.freeze({normal:0,golden:0,rainbow:0,cloud:0,flying:0,rain:0,lightning:0});
let sessionProgress = {...emptyProgress};
const effectDemo=window.parent!==window && new URLSearchParams(location.search).has('effect-preview');
let storageAvailable = !effectDemo;

function validProgress(counts) {
  if (!counts || typeof counts !== 'object') return false;
  const values = Object.keys(emptyProgress).map(key=>counts[key]);
  return values.every(n=>Number.isSafeInteger(n) && n>=0)
    && Number.isSafeInteger(values.reduce((a,b)=>a+b,0));
}

function readProgress() {
  if (!storageAvailable) return {...sessionProgress};
  let raw;
  try {
    raw = localStorage.getItem(progressKey);
  } catch {
    storageAvailable = false;
    return {...sessionProgress};
  }
  try {
    const counts = JSON.parse(raw);
    if (counts && typeof counts==='object') {
      for (const kind of ['flying','rain','lightning']) {
        if (!Object.hasOwn(counts,kind)) counts[kind]=0;
      }
    }
    if (validProgress(counts)) return counts;
  } catch { /* A damaged save starts a fresh game. */ }
  return {...emptyProgress};
}

function applyProgress(counts) {
  sessionProgress = counts;
  goldenScore = counts.golden;
  rainbowScore = counts.rainbow;
  cloudScore = counts.cloud;
  flyingScore = counts.flying;
  score = Object.keys(emptyProgress).reduce((sum,kind)=>sum+counts[kind],0);
  renderCounters();
}

function changeProgress(edit, afterChange) {
  function save() {
    const counts = readProgress();
    edit(counts);
    if (!validProgress(counts)) return;
    if (storageAvailable) {
      try {
        localStorage.setItem(progressKey,JSON.stringify(counts));
      } catch { storageAvailable = false; }
    }
    applyProgress(counts);
    afterChange?.();
  }
  // Serialize read-modify-write across tabs, including catches, edits and resets.
  if (storageAvailable && navigator.locks) navigator.locks.request(progressKey,save);
  else save();
}

window.addEventListener('storage',event=>{
  if (storageAvailable && (event.key===progressKey || event.key===null)) {
    applyProgress(readProgress());
    if (debugPanel.open) {
      showCountFields();
      showProgression();
    }
  }
});
