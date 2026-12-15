// Play the live effect in an isolated pond so previews leave saved progress alone.
function playEffectSample(value,tuning,pondFactor) {
  if (!effectDemo) return;
  Object.assign(settings,tuning);
  previewTravelFactor=pondFactor;
  stage.classList.add('demo-pond');
  const [action,kind]=value.split('/');
  const x=width*.5, y=height*.44;
  if (action==='weather') {
    startStorm(activeTime,kind==='thunder',true);
    const firstStrike=storm.thunder ? storm.nextStrike-activeTime+1400 : 0;
    return Math.min(storm.end-activeTime,Math.max(4500,storm.nextRain-activeTime+1400,firstStrike));
  }
  if (action==='strike' || kind==='lightning') {
    flashLightning(activeTime);
    if (kind==='lightning' && strike) {
      // Activate an actual fish so the surge, crackles and gap all appear.
      setTimeout(()=>strike?.button.click(),Math.min(strike.activeEnd-strike.start-1,150));
    }
    return strike.end-strike.start+520;
  }
  if (action==='double') return launchDoubleRainbow()+rainbowTrailLifetime+50;
  if (action==='confetti') {
    stage.classList.add('confetti-demo');
    count.textContent='100 fish';
    celebrateMilestone();
    return 7200;
  }
  if (action==='flight') {
    let f;
    if (kind==='rain') {
      startStorm(activeTime,false,true);
      storm.nextRain=Infinity;
      f=dropRainFish(activeTime);
      if (!f) return 1150;
    } else {
      f=launchFish(kind);
    }
    if (f.flying) {
      return 1200+1000*flyingDuration(f,height,sprite)/fishPace();
    }
    return f.duration*1000/fishPace()+(f.rainbow ? rainbowTrailLifetime+50 : 1150);
  }
  let rim=null;
  if (action==='basket') {
    const tray=stage.querySelector('#basket');
    tray.hidden=false;
    const {width:w,height:h}=tray.getBoundingClientRect();
    const lip=basketRim.top/24*h;
    tray.style.left=(x-w/2)+'px';
    tray.style.top=(y-lip)+'px';
    const halfHeight=basketRim.height/48*h;
    rim={current:{x,y:y+halfHeight},halfWidth:w*(.5-basketRim.left/64),halfHeight};
  }
  playCatchEffect(kind,x,y,rim,.86);
  if (kind==='rain') return 1000*Math.max(...splashes.map(drop=>drop.flight+.24));
  if (kind==='cloud') return catchParticles[0].lifetime;
  return kind==='normal' ? 700 : 1800;
}

if (!effectDemo) {
  const gallery=document.querySelector('#effect-gallery'), choice=document.querySelector('#effect-choice');
  const pane=document.querySelector('#effect-pane'), stop=document.querySelector('#effect-stop');
  const fishNames=['Normal','Golden','Rainbow','Cloud','Flying','Rain'];
  const groups=[
    ['Hand catches','catch',[...fishNames,'Lightning']],['Basket catches','basket',fishNames],
    ['Fish in flight','flight',fishNames],['Weather','weather',['Rain','Thunder']],
    ['Other effects','',['Lightning strike','Milestone confetti','Double rainbow']]
  ];
  for (const [label,action,names] of groups) {
    const group=document.createElement('optgroup');
    group.label=label;
    names.forEach((name,i)=>{
      const value=action ? action+'/'+name.toLowerCase() : ['strike','confetti','double'][i];
      const suffix={catch:' catch',basket:' basket catch',flight:' flight',weather:'storm'};
      group.append(new Option(name+(suffix[action] || ''),value));
    });
    choice.append(group);
  }
  let run=0, timer;
  function stopPlayback() {
    run++;
    clearTimeout(timer);
    pane.replaceChildren();
    stop.disabled=true;
  }
  function play(index,all) {
    stopPlayback();
    const id=run;
    choice.selectedIndex=index;
    stop.disabled=false;
    const frame=document.createElement('iframe');
    frame.title=choice.selectedOptions[0].textContent+' preview';
    frame.inert=true;
    const value=choice.value;
    if (value==='double') frame.style.height='22rem';
    frame.addEventListener('load',()=>{
      if (id!==run) return;
      const sample=frame.contentWindow;
      const duration=sample.playEffectSample(value,JSON.parse(JSON.stringify(settings)),travelFactor);
      timer=setTimeout(()=>{
        if (id!==run) return;
        if (all && index+1<choice.length) play(index+1,true);
        else sample.setPaused(true);
      },duration+200);
    },{once:true});
    const url=new URL(location.href);
    url.searchParams.set('effect-preview','1');
    frame.src=url.href;
    pane.append(frame);
  }
  document.querySelector('#effect-play').addEventListener('click',()=>play(choice.selectedIndex,false));
  document.querySelector('#effect-all').addEventListener('click',()=>play(0,true));
  stop.addEventListener('click',stopPlayback);
  choice.addEventListener('change',stopPlayback);
  gallery.addEventListener('toggle',()=>{ if (!gallery.open) stopPlayback(); });
  debugPanel.addEventListener('close',stopPlayback);
}
