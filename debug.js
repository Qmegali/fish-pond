const debugPanel = document.querySelector('#debug');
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
const secretHatEffects=document.querySelector('#secret-hat-effects');
secretHatEffects.addEventListener('change',()=>{
  settings.secretHatEffects=secretHatEffects.checked;
});
const hatStatus=document.querySelector('#hat-status');
const questEditors=[];
function editHats(edit,message) {
  changeProgress(edit,changed=>{
    showHatQuests();
    showProgression();
    hatStatus.textContent=changed ? message : 'Hat ownership changed. Check the current status.';
  });
}
for (const {id,name} of hats) {
  const quest=hatQuests[id];
  const group=document.createElement(quest ? 'fieldset' : 'div');
  const label=document.createElement('label');
  const stage=document.createElement('select');
  stage.id=id+'-quest-stage';
  stage.add(new Option('Not owned',-1));
  if (quest) {
    const legend=document.createElement('legend');
    legend.textContent=name;
    group.append(legend);
    quest.steps.forEach((step,i)=>{
      const label=i===0 ? 'First effect' : quest.steps.length===2 ? 'Upgrade' : 'Upgrade '+i;
      const action=(step.eat ? 'Eat ' : 'Catch ')+(step.kind ?? 'any')+' fish';
      stage.add(new Option(id==='shark' ? action : label,i));
    });
    stage.add(new Option('Complete',quest.steps.length));
  } else stage.add(new Option('Owned',0));
  label.append(quest ? 'Ownership / quest' : name,stage);
  group.append(label);
  document.querySelector('#hat-quests').append(group);
  stage.addEventListener('change',()=>{
    const tier=Number(stage.value);
    editHats(({player})=>setDebugHatStage(player,id,tier),name+' updated.');
  });

  let countLabel,catches;
  if (quest) {
    countLabel=document.createElement('label');
    countLabel.innerHTML='<span></span><input type="number" min="0" required>';
    group.append(countLabel);
    catches=countLabel.querySelector('input');
    catches.id=id+'-quest-count';
    catches.addEventListener('change',()=>{
      if (!catches.validity.valid) return sync();
      const tier=Number(stage.value);
      const value=quest.steps[tier].start+catches.valueAsNumber;
      editHats(({player})=>{
        if (!player.owned.includes(id) || hatTier(player,id)!==tier) return false;
        player[quest.counter]=value;
      },name+' quest updated.');
    });
  }
  function sync() {
    const player=sessionProgress.player;
    const owned=player.owned.includes(id);
    const tier=quest ? hatTier(player,id) : 0;
    stage.value=owned ? tier : -1;
    if (!quest) return;
    countLabel.hidden=!owned;
    const step=quest.steps[tier] ?? quest.steps[quest.steps.length-1];
    catches.max=step.goal;
    catches.value=player[quest.counter]-step.start;
    catches.disabled=tier===quest.steps.length;
    const fish=step.kind ? step.kind[0].toUpperCase()+step.kind.slice(1)+' fish' : 'Fish';
    const condition=step.streak ? ' in a row' : step.zone==='escape' ? ' at exit' : step.zone ? ' at peak' : '';
    const objective=step.storm ? (step.storm==='rain' ? 'All rain fish' : 'Only non-rain fish') :
      fish+(step.byHand ? ' by hand' : condition);
    countLabel.querySelector('span').textContent=(step.debug ?? objective)+' out of '+step.goal;
  }
  questEditors.push(sync);
}
function showHatQuests() {
  for (const sync of questEditors) sync();
}
document.querySelector('#reset-hats').addEventListener('click',()=>editHats(resetHatPurchases,'Hats and quests reset.'));
document.querySelector('#buy-all-hats').addEventListener('click',()=>editHats(buyAllHats,'All hats owned.'));
document.querySelector('#reset-menu-unlocks').addEventListener('click',()=>{
  changeProgress(resetMenuUnlocks,()=>{
    showProgression();
    hatStatus.textContent='Menu unlocks and notifications reset.';
  });
});
const hitboxToggle = document.querySelector('#show-hitboxes');
const zoneToggle=document.querySelector('#show-quest-zones');
function toggleQuestZones() {
  zoneInk?.canvas.remove();
  zoneInk=null;
  if (!zoneToggle.checked) return;
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',imageRendering:'auto'});
  stage.insertBefore(canvas,school);
  zoneInk=canvas.getContext('2d');
  drawQuestZones();
}
zoneToggle.addEventListener('change',toggleQuestZones);

function drawQuestZones() {
  const ink=zoneInk;
  if (ink.canvas.width!==fineEffects.width || ink.canvas.height!==fineEffects.height) {
    ink.canvas.width=fineEffects.width;
    ink.canvas.height=fineEffects.height;
  }
  ink.setTransform(ink.canvas.width/width,0,0,ink.canvas.height/height,0,0);
  ink.clearRect(0,0,width,height);
  ink.lineCap='round';
  const earlyMs=hatQuests.rod?.steps[0].withinMs ?? 0;
  const pace=fishPace();
  for (const f of fish) {
    if (f.zoneWidth!==width || f.zoneHeight!==height || f.zonePace!==pace || f.zoneEntry!==f.entryAge) {
      f.zoneWidth=width;
      f.zoneHeight=height;
      f.zonePace=pace;
      f.zoneEntry=f.entryAge;
      f.zones=questZones(f,height,sprite);
      f.zonePath=new Path2D();
      f.descentPath=new Path2D();
      const duration=f.flying ? flyingDuration(f,height,sprite) : f.duration;
      for (let i=0;i<=128;i++) {
        const {x,y}=fishPosition(f,duration*i/128,width,height,sprite);
        f.zonePath.lineTo(x,y);
        if (i>=64) f.descentPath.lineTo(x,y);
      }
      if (f.entryAge!==undefined) {
        f.entryPath=new Path2D();
        const end=Math.min(duration,f.entryAge+earlyMs*pace/1000);
        for (let i=0;i<=24;i++) {
          const {x,y}=fishPosition(f,f.entryAge+(end-f.entryAge)*i/24,width,height,sprite);
          f.entryPath.lineTo(x,y);
        }
      }
    }
    ink.save();
    ink.beginPath();
    ink.rect(0,0,width,f.cloud ? height : f.depth*height);
    ink.clip();
    ink.setLineDash([3,6]);
    ink.lineWidth=2;
    ink.strokeStyle='#254c58aa';
    ink.stroke(f.zonePath);
    ink.setLineDash([]);
    const active=questCatchZone(f,height,sprite,f.zones);
    const early=activeTime-f.appearedAt<=earlyMs;
    if (f.entryPath) {
      // Leave a blue border where the cloud's entry also counts as a peak.
      ink.lineWidth=f.cloud ? 17 : 10;
      ink.strokeStyle='#163961';
      ink.stroke(f.entryPath);
      ink.lineWidth=f.cloud ? 14 : 6;
      ink.strokeStyle='#63dfff';
      ink.stroke(f.entryPath);
    }
    for (const zone of f.zones) {
      const path=zone.descending ? f.descentPath : f.zonePath;
      const escape=zone.name==='escape';
      ink.save();
      ink.beginPath();
      const top=zone.name==='peak' ? 0 : zone.top;
      ink.rect(0,top,width,zone.bottom-top);
      ink.clip();
      ink.lineWidth=9;
      ink.strokeStyle=escape ? '#793706' : '#125441';
      ink.stroke(path);
      ink.lineWidth=5;
      ink.strokeStyle=escape ? '#ffbe47' : '#67ff98';
      ink.stroke(path);
      ink.restore();
    }
    ink.restore();
    if (f.airborne && (active || early)) {
      ink.beginPath();
      ink.arc(f.x,f.y,sprite*.59,0,2*Math.PI);
      ink.lineWidth=5;
      ink.strokeStyle=early ? '#163961' : active==='escape' ? '#793706' : '#125441';
      ink.stroke();
      ink.lineWidth=2.5;
      ink.strokeStyle=early ? '#63dfff' : active==='escape' ? '#ffbe47' : '#67ff98';
      ink.stroke();
    }
  }
}
const spawnWindow = document.querySelector('#spawn-window');
const liveStats = document.querySelector('#live-stats');
const liveStatsToggle = document.querySelector('#show-live-stats');
let selectedBound = 'min';
const boundButtons = document.querySelectorAll('#stage-bound [data-bound]');
const columnButtons = document.querySelectorAll('#stage-table [data-result]');
const bonusTable = document.querySelector('#bonus-table');
const lullToggle = document.querySelector('#lulls-enabled');
const lullPreview = document.querySelector('#preview-lull');
const swellToggle=document.querySelector('#swells-enabled');
const swellPreview=document.querySelector('#preview-swell');
const swellStrength=document.querySelector('#swell-strength');
for (const phase of curvePhase.options) {
  if (phase.value.startsWith('swell')) swellStrength.add(new Option('',phase.value));
}
function syncSwellTrigger() {
  swellStrength.disabled=swellPreview.disabled=!settings.swellsEnabled;
  for (const option of swellStrength.options) {
    if (option.value) option.textContent='−'+settings[option.value]+'%';
  }
}
const swellReadout=document.querySelector('#swell-rates');
const stageBody = document.querySelector('#stage-table tbody');
const fishLabels=fishKinds.map(kind=>kind[0].toUpperCase()+kind.slice(1));
const stageNames=['Normal 1','Normal 2',...fishLabels.slice(1)];
const stageModes = {min:'cap',max:'cap'};
const allCatchLabels=['All catches',...fishLabels];
const bonusEditors=[
  {table:bonusTable,key:'catchBonuses',names:fishLabels,label:'bonus',result:'count'},
  {table:document.querySelector('#swell-chance-table'),key:'swellChanceBonuses',names:allCatchLabels,label:'first swell upgrade',result:'count'},
  {table:document.querySelector('#swell-huge-table'),key:'swellHugeChanceBonuses',names:allCatchLabels,label:'second swell upgrade',result:'count'},
  {table:document.querySelector('#swell-extreme-table'),key:'swellExtremeChanceBonuses',names:allCatchLabels,label:'third swell upgrade',result:'count'},
  {table:document.querySelector('#swell-frequency-table'),key:'swellFrequencyBonuses',names:allCatchLabels,label:'swell frequency',result:'count'}
];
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

function renderBonusEditor({table,key,names,label,result}) {
  for (const button of table.querySelectorAll('[data-result]')) button.setAttribute('aria-pressed',button.dataset.result===result);
  renderRows(table.tBodies[0],names,
    {rate:label+' per catch (%)',cap:label+' cap (%)',count:label+' catches to cap'},settings[key],result);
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
        if (stages===settings.swellFrequencyBonuses) refreshSwellTiming();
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

for (const editor of bonusEditors) {
  if (!editor.table.tHead) editor.table.prepend(bonusTable.tHead.cloneNode(true));
  for (const button of editor.table.querySelectorAll('[data-result]')) button.addEventListener('click',()=>{
    editor.result=button.dataset.result;
    renderBonusEditor(editor);
  });
}

let statsUpdatedAt = -Infinity;
const countInputs=fishKinds.map(kind=>[kind,document.querySelector('#debug-'+kind+'-count')]);
const previewShip=document.querySelector('#preview-ship');
if (settings.piratesEnabled) {
  previewShip.addEventListener('click',()=>{
    debugPanel.close();
    if (paused) pauseButton.click();
    launchPirateShip();
  });
} else {
  document.querySelector('#debug-pirate-count').parentElement.remove();
  previewShip.closest('details').remove();
}
const debugFields = Object.fromEntries(
  Array.from(debugPanel.querySelectorAll('input[name]'), input => [input.name,input])
);

function swellShares({largeChance,hugeChance,extremeChance}) {
  const huge=largeChance*hugeChance/100;
  const extreme=huge*extremeChance/100;
  return [100-largeChance,largeChance-huge,huge-extreme,extreme].map(p=>Number(p.toFixed(6))+'%');
}

function describeSwells(rates) {
  // Start-to-start time is the longer of the rolled gap and the swell itself.
  const gap=(seconds,hold)=>Number(Math.max(seconds,2*settings.swellFade+hold).toFixed(2));
  const low=gap(rates.min,settings.swellHoldMin), high=gap(rates.max,settings.swellHoldMax);
  const odds=swellShares(rates);
  return `${odds.join(' / ')} · ${low===high ? low : low+'–'+high} s gap`;
}

function showProgression() {
  const rates = spawnRates();
  updateIntervalPreview(rates);
  const end = spawnRates(fishKinds.map(()=>Infinity));
  const endModel=intervalStats(end);
  const endgame = `Endgame ${Number(endModel.min.toFixed(3))}–${Number(endModel.max.toFixed(3))} ms · normal avg ${Math.round(endModel.mean)} ms`;
  document.querySelector('#endgame-range').textContent = endgame;
  const chances = spawnChances();
  const odds = ['golden','rainbow','cloud','flying'].map(kind=>Number(chances[kind].toFixed(6))+'% '+kind).join(' · ');
  const intervals = Math.max(0,stampCount-1);
  const newest = (nextStamp+jumpStamps.length-1)%jumpStamps.length;
  const oldest = (nextStamp+jumpStamps.length-stampCount)%jumpStamps.length;
  const actual = intervals > 0 ? `${Number(((jumpStamps[newest]-jumpStamps[oldest])/intervals).toFixed(1))} ms` : '—';
  const factors = fishKinds.map((kind,i)=>`${kind} +${Number(rates.bonuses[i].toFixed(3))}%`).join(' · ');
  const weatherOdds=weatherChances();
  const lullStatus = phase==='normal'
    ? (settings.lullsEnabled ? `${settings.lullChance}% lull chance per second` : 'Lulls disabled')
    : `${Math.max(0,(phaseEnd-activeTime)/1000).toFixed(1)} s left`;
  const fraction = bonusFraction(activeTime);
  const oddsNow = rollOdds(rates.credit*fraction);
  const scale=swellScale(activeTime);
  const {swellSmall:base,swellLarge:large,swellHuge:huge,swellExtreme:extreme}=settings;
  document.querySelector('#first-upgrade').textContent=`${base}% → ${large}% chance per catch`;
  document.querySelector('#second-upgrade').textContent=`${large}% → ${huge}% chance per catch`;
  document.querySelector('#third-upgrade').textContent=`${huge}% → ${extreme}% chance per catch`;
  const current=swellRates();
  const swellStats=describeSwells(current);
  swellReadout.textContent=`Final odds for ${base}% / ${large}% / ${huge}% / ${extreme}% reductions\nNow · ${swellStats}\nAt cap · ${describeSwells(swellRates(true))}`;
  document.querySelector('#third-upgrade-odds').textContent=`Current chance after both upgrades · ${Number(current.extremeChance.toFixed(4))}%`;
  const model=intervalStats(rates,fraction,scale);
  const intended=model.mean;
  const currentRate = 60000/intended;
  const lines = [
    `${phaseNames[phase]} · ${Math.round(fraction*100)}% of bonus · ${lullStatus}`,
    `${storm ? 'Storm · no bonus' : 'Clear'} · ${swell ? 'Swell −'+Number(((1-scale)*100).toFixed(1))+'% interval' : 'No swell'}`,
    settings.swellsEnabled ? `Swells (−${base}% / −${large}% / −${huge}% / −${extreme}%) · ${swellStats}` : 'Swells disabled',
    `Active rolls: ${describeRolls(oddsNow)} · full credit ${Number(rates.credit.toFixed(3))}%`,
    `Current target ${currentRate.toFixed(2)}/min`,
    `Active ${Math.round(model.min)}–${Math.round(model.max)} ms · ${endgame}`,
    `Intended avg now ${Math.round(intended)} ms · actual avg ${actual} (last ${intervals})`,
    factors, odds, ...(settings.piratesEnabled ? [`Pirate ship: ${Number(pirateChance().toFixed(4))}% per second`] : []),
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

swellToggle.addEventListener('change',()=>{
  settings.swellsEnabled=swellToggle.checked;
  resetSwells(activeTime);
  syncSwellTrigger();
  showProgression();
});
swellPreview.addEventListener('click',()=>{
  startSwell(activeTime,swellStrength.value ? settings[swellStrength.value] : undefined);
  debugPanel.close();
});

function saleInput(values,kind,min) {
  const input=document.createElement('input');
  Object.assign(input,{type:'number',min,step:1,required:true,value:values[kind]});
  input.addEventListener('input',()=>{
    if (input.validity.valid && Number.isSafeInteger(input.valueAsNumber)) {
      values[kind]=input.valueAsNumber;
      debugStatus.textContent='';
    }
  });
  input.addEventListener('blur',()=>{input.value=values[kind];});
  return input;
}

const partialSalesToggle=document.querySelector('#partial-sales');
const saleLimits=document.querySelector('#sale-minimums .table-scroll');
partialSalesToggle.addEventListener('change',()=>{
  settings.partialSales=partialSalesToggle.checked;
  saleLimits.hidden=!settings.partialSales;
});

function showSaleSettings() {
  partialSalesToggle.checked=settings.partialSales;
  saleLimits.hidden=!settings.partialSales;
  const prices=document.querySelector('#fish-prices');
  prices.replaceChildren();
  for (const [i,kind] of fishKinds.entries()) {
    const label=document.createElement('label');
    const input=saleInput(settings.fishPrices,kind,1);
    input.id='price-'+kind;
    label.append(fishLabels[i],input);
    prices.append(label);
  }
  const body=document.querySelector('#sale-minimums tbody');
  body.replaceChildren();
  for (const [kind,limits] of Object.entries(settings.saleMinimums)) {
    if (!fishKinds.includes(kind)) continue;
    const row=body.insertRow();
    row.dataset.kind=kind;
    const header=document.createElement('th');
    header.scope='row';
    header.textContent=fishLabels[fishKinds.indexOf(kind)];
    row.append(header);
    for (const held of fishKinds.slice(0,5)) {
      const cell=row.insertCell();
      if (!(held in limits)) { cell.textContent='—'; continue; }
      const input=saleInput(limits,held,0);
      input.setAttribute('aria-label',kind+' sale, '+held+' fish to keep');
      cell.append(input);
    }
  }
  highlightSaleMinimums();
}

function highlightSaleMinimums() {
  const {rarest}=saleBreakdown(sessionProgress);
  for (const row of document.querySelectorAll('#sale-minimums tbody tr')) {
    row.classList.toggle('active',row.dataset.kind===rarest);
  }
}

function showSettings() {
  showSaleSettings();
  syncTravelScaling();
  for (const input of stormOptions) input.checked=settings[input.dataset.stormOption];
  renderStageEditor();
  bonusEditors.forEach(renderBonusEditor);
  lullToggle.checked = settings.lullsEnabled;
  swellToggle.checked=settings.swellsEnabled;
  syncSwellTrigger();
  lullPreview.disabled = !settings.lullsEnabled;
  hitboxToggle.checked = settings.showCatchHitboxes;
  basketToggle.checked = settings.basketEnabled;
  secretHatEffects.checked=settings.secretHatEffects;
  showHatQuests();
  hatStatus.textContent='';
  for (const [key,input] of Object.entries(debugFields)) {
    input.value = settings[key] ?? '';
  }
  showProgression();
}

function showCountFields() {
  for (const [kind,input] of countInputs) input.value=sessionProgress[kind];
}

for (const [kind,input] of countInputs) {
  // Commit once per edit so intermediate digits never earn catches.
  input.addEventListener('change', () => {
    const value = input.valueAsNumber;
    if (!input.validity.valid || !Number.isSafeInteger(value)) {
      input.value=sessionProgress[kind];
      return;
    }
    changeProgress(counts=>setDebugCount(counts,kind,value),changed=>{
      if (document.activeElement!==input) input.value=sessionProgress[kind];
      showHatQuests();
      showProgression();
      debugStatus.textContent=changed ? '' : 'Count is too large to save.';
    });
  });
  input.addEventListener('blur',()=>{
    if (!input.validity.valid) input.value=sessionProgress[kind];
  });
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
  drawCatchHitboxes();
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
    for (const [low,high] of [['lullHoldMin','lullHoldMax'],
      ['stormChanceBase','stormChanceCap'],['thunderChanceBase','thunderChance'],['pirateBase','pirateCap'],
      ['swellSpacingMin','swellSpacingMax'],['swellHoldMin','swellHoldMax'],['swellSmall','swellLarge'],['swellLarge','swellHuge'],
      ['swellHuge','swellExtreme'],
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
    settings[key] = input.value === '' ? null : input.valueAsNumber;
    if (key.startsWith('swell')) syncSwellTrigger();
    if (key.startsWith('swellSpacing')) refreshSwellTiming();
    const player=sessionProgress.player;
    if (key==='basketRainThreshold' && !player.basketUnlocked && player.peak.rain>=settings[key]) {
      changeProgress(c=>{c.player.basketUnlocked=true;});
    }
    if (key==='pauseGoldenThreshold' && !player.pauseUnlocked && player.peak.golden>=settings[key]) {
      changeProgress(c=>{c.player.pauseUnlocked=true;});
    }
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
  if (pondMenu.open) { backtickArmed=false; return; }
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
  updateMenu();
});

document.querySelector('#debug-close').addEventListener('click', () => debugPanel.close());
document.querySelector('#export-balance').addEventListener('click', () => {
  const balance = {...settings};
  // Omit retired controls when exporting from an older release file.
  for (const key of ['stormSpacingMin','stormSpacingMax','strikeBranchStyle','strikeTravel','basketCatchEffects']) delete balance[key];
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
  zoneToggle.checked=false;
  toggleQuestZones();
  previewPhase.value = 'live';
  compareRelease.checked=true;
  curveCount.value=0;
  curvePhase.value='normal';
  swellStrength.value='';
  curveRange.value=curveCount.max='4000';
  Object.assign(settings,releaseSettings());
  resetLulls(activeTime);
  resetSwells(activeTime);
  for (const editor of bonusEditors) editor.result='count';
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

if (progressionPlaytest) {
  document.querySelector('#test-note').hidden=false;
  document.querySelector('#debug-title').textContent='Pond playtest';
  playStage.hidden=false;
  playStage.addEventListener('click',()=>{
    applyProgress({...curvePath[curveCount.valueAsNumber]});
    resetLulls(activeTime);
    resetSwells(activeTime);
    if (curvePhase.value==='lull' && settings.lullsEnabled) startLull(activeTime);
    if (curvePhase.value.startsWith('swell') && settings.swellsEnabled) startSwell(activeTime,settings[curvePhase.value]);
    stampCount=nextStamp=0;
    if (pendingWait && !pendingWait.initial) rollWait();
    previewPhase.value='live';
    debugPanel.close();
    if (paused) setPaused(false);
  });
  intervalPreview.open=true;
  previewPhase.value='curve';
  curveCount.value=new URLSearchParams(location.search).get('catches') ?? '0';
  openDebug();
  intervalPreview.scrollIntoView({block:'start'});
}
