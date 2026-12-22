const pondMenu=document.querySelector('#pond-menu');
const updateMenu=(()=>{
  const menuButton=document.querySelector('#menu-button');
  const title=pondMenu.querySelector('h2');
  const money=document.querySelector('#menu-money');
  const message=document.querySelector('#menu-message');
  const sellButton=document.querySelector('#sell-fish');
  const shopButton=document.querySelector('#buy-hats');
  const galleryButton=document.querySelector('#open-gallery');
  const statsButton=document.querySelector('#open-stats');
  const startSale=document.querySelector('#start-sale');
  const confirmSale=document.querySelector('#confirm-sale');
  const finalSale=document.querySelector('#final-sale');
  const views={
    home:document.querySelector('#menu-options'),
    sell:document.querySelector('#sale-list'),
    shop:document.querySelector('#hat-list'),
    gallery:document.querySelector('#fish-list'),
    stats:document.querySelector('#stats-list')
  };
  const headings={home:'Menu',shop:'Hats',gallery:'Fish gallery',stats:'Stats'};
  const dollars=n=>'$'+n.toLocaleString('en-US');
  let wasPaused=null, quote=null, receipt=null;

  function element(tag,text,css) {
    const node=document.createElement(tag);
    if (text) node.textContent=text;
    if (css) node.className=css;
    return node;
  }

  function icon(id,box,css) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox',box);
    svg.setAttribute('aria-hidden','true');
    if (css) svg.classList.add(css);
    if (id) {
      const use=document.createElementNS(ns,'use');
      use.setAttribute('href','#'+id);
      svg.append(use);
    }
    return svg;
  }

  function notice(node,show) {
    node.classList.toggle('new-option',show);
    const control=node.querySelector('button, select') ?? node;
    if (show) control.setAttribute('aria-description','New option available');
    else control.removeAttribute('aria-description');
  }

  // Before effect-specific levels, every effect matched the hat's tier.
  const effectLevel=typeof unlockedHatLevel==='function' ? unlockedHatLevel :
    (player,key)=>hatTier(player,hatBonuses[key].id);

  function newEffect(player,key) {
    return effectLevel(player,key)>(player.seenEffects[key] ?? 0);
  }

  function hatNotice(player,id) {
    if (!player.owned.includes(id)) return !player.seenHats.includes(id);
    return newObjective(player,id,sessionProgress.stats.caught) ||
      Object.keys(hatBonuses).some(key=>hatBonuses[key].id===id && newEffect(player,key));
  }

  function update() {
    const player=sessionProgress.player;
    updateCornerButton(menuButton,menuUnlocked(player),'right');
    if (menuButton.hidden && !pondMenu.open) return;
    galleryButton.hidden=player.peak.flying<5;
    statsButton.hidden=player.peak.cloud<5;
    const newStats=!statsButton.hidden && !player.statsSeen;
    const newGallery=!galleryButton.hidden && (!player.gallerySeen || (eatingUnlocked(player) && !player.eatSeen));
    const newShop=!player.shopSeen || hats.some(hat=>hatUnlocked(player,hat) && hatNotice(player,hat.id));
    notice(sellButton,!player.sellSeen);
    notice(shopButton,newShop);
    notice(galleryButton,newGallery);
    notice(statsButton,newStats);
    notice(menuButton,!player.sellSeen || newShop || newGallery || newStats);
    if (pondMenu.open) {
      if (menuButton.hidden) {
        finalSale.close();
        confirmSale.close();
        pondMenu.close();
      } else if ((pondMenu.dataset.view==='gallery' && galleryButton.hidden) ||
                 (pondMenu.dataset.view==='stats' && statsButton.hidden)) show('home');
      else {
        render();
        if (pondMenu.dataset.view==='shop') rememberVisibleHats();
      }
    }
  }

  function render() {
    money.textContent=dollars(sessionProgress.player.money);
    switch (pondMenu.dataset.view) {
      case 'sell': renderSale(); break;
      case 'shop': renderHats(); break;
      case 'gallery': renderGallery(); break;
      case 'stats': renderStats(); break;
    }
  }

  function show(view) {
    receipt=null;
    pondMenu.dataset.view=view;
    if (view!=='sell') title.textContent=headings[view];
    message.textContent='';
    money.hidden=view!=='shop' && view!=='sell';
    pondMenu.querySelector('footer').hidden=view==='home';
    startSale.hidden=view!=='sell';
    for (const [key,node] of Object.entries(views)) node.hidden=key!==view;
    if (view!=='gallery') leaveGallery();
    render();
    views[view].scrollTop=0;
    if (view==='shop') rememberVisibleHats();
    else acknowledgeViewedHats();
    if (pondMenu.open) document.querySelector('#menu-close').focus();
  }

  menuButton.addEventListener('click',()=>{
    // A rapid reopen can arrive before the previous dialog's close event.
    wasPaused??=paused;
    show('home');
    pondMenu.showModal();
    setPaused(true);
  });
  document.addEventListener('keydown',event=>{
    if (event.key!=='Escape' || event.defaultPrevented || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        document.fullscreenElement || document.pointerLockElement || document.readyState!=='complete') return;
    // Let the browser dismiss the topmost dialog or picker. Holding the
    // opening key must not immediately close the new menu.
    if (event.repeat) {
      if (pondMenu.open) event.preventDefault();
      return;
    }
    if ((menuButton.disabled && !basket.held) || effectDemo || document.querySelector('dialog[open]') ||
        event.target.isContentEditable || event.target.closest?.('input,textarea,select')) return;
    event.preventDefault();
    if (basket.held) basket.dock();
    else menuButton.click();
  });
  document.querySelector('#menu-close').addEventListener('click',()=>pondMenu.close());
  pondMenu.addEventListener('close',()=>{
    if (pondMenu.open || wasPaused===null) return;
    acknowledgeViewedHats();
    leaveGallery();
    setPaused(wasPaused && !pauseButton.disabled);
    wasPaused=null;
  });
  document.querySelector('#menu-back').addEventListener('click',()=>show('home'));
  for (const [view,button] of Object.entries({sell:sellButton,shop:shopButton,gallery:galleryButton,stats:statsButton})) {
    button.addEventListener('click',()=>{
      if (button.hidden) return;
      show(view);
      const flag=view+'Seen';
      if (!sessionProgress.player[flag]) changeProgress(({player})=>{ player[flag]=true; });
    });
  }

  function renderStats() {
    const {stats}=sessionProgress;
    const list=views.stats;
    list.replaceChildren();
    function line(label,value,css) {
      const row=element('div',null,css);
      row.append(element('span',label),element('span',value.toLocaleString('en-US')));
      list.append(row);
    }
    const total=lifetimeCatches(stats);
    if (total) line('Total fish caught',total,'stat-total');
    for (const kind of fishKinds) {
      if (!stats.caught[kind]) continue;
      line(kind[0].toUpperCase()+kind.slice(1)+' fish',stats.caught[kind],'stat-kind');
    }
    const seconds=Math.floor(stats.playedMs/1000);
    const time=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60];
    line('Time played',time.map(n=>String(n).padStart(2,'0')).join(':'),'stat-time');
    if (stats.missed.rainbow) line('Rainbow fish missed',stats.missed.rainbow);
    for (const [key,label] of Object.entries(specialStats)) {
      if (stats[key]>0) line(label,stats[key]);
    }
  }

  function saleLabel(kept) {
    return kept ? 'Sell fish' : 'Sell all fish';
  }

  function renderSale() {
    const list=views.sell;
    const {keep,sell,kept,total}=receipt ?? saleBreakdown(sessionProgress);
    list.replaceChildren();
    function line(label,value) {
      const row=element('div',null,'price-line');
      row.append(element('span',label),element('span',dollars(value)));
      list.append(row);
    }
    for (const kind of fishKinds) {
      const n=sell[kind], price=settings.fishPrices[kind];
      if (n) line(n+' '+kind+' fish × '+dollars(price)+' →',n*price);
    }
    if (!total) list.append(element('p','No fish to sell.'));
    line(receipt ? 'Sold for' : 'Total',total);
    if (kept) {
      const summary=element('section',null,'kept-fish');
      summary.append(element('strong',receipt ? 'You kept' : 'You’ll keep'));
      for (const [kind,n] of Object.entries(keep)) {
        if (n) summary.append(element('span',n+' '+kind+' fish'));
      }
      list.append(summary);
    }
    title.textContent=receipt ? 'Fish sold' : saleLabel(kept);
    startSale.disabled=!total;
    startSale.hidden=!!receipt;
  }

  startSale.addEventListener('click',()=>{
    quote=saleBreakdown(sessionProgress);
    message.textContent='';
    document.querySelector('#sale-question').textContent=quote.kept
      ? 'Are you sure? This will sell the fish listed for '+dollars(quote.total)+'.'
      : 'Are you sure? This will sell all your fish.';
    const remaining=quote.kept ? quote.kept+' fish left' : 'no fish';
    document.querySelector('#final-question').textContent=
      'Are you really sure? You will have '+remaining+', and you will have to work your way back up to '+quote.rarest+' fish.';
    for (const dialog of [confirmSale,finalSale]) dialog.querySelector('.sell').textContent=saleLabel(quote.kept);
    confirmSale.showModal();
  });
  for (const [dialog,back] of [[confirmSale,'#cancel-sale'],[finalSale,'#cancel-final']]) {
    function cancelConfirmation() {
      quote=null;
      dialog.close();
      render();
    }
    dialog.querySelector(back).addEventListener('click',cancelConfirmation);
    dialog.addEventListener('cancel',cancelConfirmation);
  }
  document.querySelector('#approve-sale').addEventListener('click',()=>{
    confirmSale.close();
    finalSale.showModal();
  });
  document.querySelector('#finish-sale').addEventListener('click',()=>{
    const sale=quote;
    quote=null;
    finalSale.close();
    changeProgress(counts=>sellFish(counts,sale),sold=>{
      if (!pondMenu.open || pondMenu.dataset.view!=='sell') return;
      if (sold && !sale.kept) {
        message.textContent='Sold all fish for '+dollars(sale.total)+'.';
      } else if (sold) {
        receipt=sale;
        renderSale();
      } else message.textContent='Sale canceled. Check the current counts and total.';
    });
  });

  function watchInteraction(node,acknowledge) {
    // Opening a menu can move a control under a stationary pointer and fire
    // pointerenter. Wait for actual movement or a tap on the control.
    node.addEventListener('pointermove',acknowledge);
    node.addEventListener('pointerdown',acknowledge);
  }

  function watchNotice(node,edit) {
    function acknowledge() {
      if (!node.classList.contains('new-option')) return;
      notice(node,false);
      changeProgress(({player})=>edit(player));
    }
    watchInteraction(node,acknowledge);
    node.addEventListener('change',acknowledge);
  }

  function showHatEffect(details,player,hat) {
    const quest=hatQuests[hat.id];
    if (!quest) return;
    const tier=hatTier(player,hat.id);
    const count=player[quest.counter];
    if (!tier && settings.secretHatEffects && count<quest.reveal && !(hat.id==='umbrella' && player.umbrellaStarted)) return;
    const panel=element('div',null,'hat-effect');
    if (tier) {
      for (const [key,bonus] of Object.entries(hatBonuses)) {
        if (bonus.id!==hat.id) continue;
        const unlocked=effectLevel(player,key);
        if (!unlocked) continue;
        const {label,values,format}=bonus;
        const value=hatBonus(player,key);
        const line=element('div',null,'bonus-line');
        const picker=element('span',null,'bonus-picker');
        const select=element('select');
        select.id='hat-'+key+'-level';
        select.setAttribute('aria-label',label);
        for (let level=0;level<=unlocked;level++) {
          select.add(new Option(format(values[level]),level,false,values[level]===value));
        }
        select.addEventListener('change',()=>{
          const level=Number(select.value);
          changeProgress(c=>selectHatLevel(c.player,key,level),()=>{
            if (pondMenu.open && pondMenu.dataset.view==='shop') {
              document.getElementById(select.id)?.focus({preventScroll:true});
            }
          });
        });
        picker.append(select);
        picker.dataset.effect=key;
        watchNotice(picker,p=>{ p.seenEffects[key]=unlocked; });
        line.append(picker,element('span',label));
        panel.append(line);
      }
    }
    const step=visibleQuestStep(player,hat.id,sessionProgress.stats.caught);
    if (step) {
      const goal=step.goal.toLocaleString('en-US');
      const progress=(count-step.start).toLocaleString('en-US')+'/'+goal;
      if (step.eat && step.kind) {
        const caught=quest.steps[tier-1];
        panel.append(element('s','Catch '+caught.goal+' '+caught.kind+' fish','quest-progress'));
      }
      let task=step.task ?? (step.eat ? 'Eat ' : 'Catch ')+goal+(step.kind ? ' '+step.kind : '')+' fish';
      if (step.eat && !step.kind) task+=' of any type';
      if (step.zone==='peak') task+=' at their highest point';
      if (step.zone==='cloudPeak') task='Catch cloud fish at their highest points';
      if (step.zone==='escape') task+=' just before they escape';
      const objective=element('span',task+' ('+progress+')','quest-progress');
      if (quest.notifyObjectives && tier>0) {
        objective.dataset.objective=hat.id;
        watchNotice(objective,p=>{ p.seenObjectives[hat.id]=tier; });
      }
      panel.append(objective);
    }
    if (panel.childElementCount) details.append(panel);
  }

  // Remember only purchases and objectives that scrolled into view.
  // Effect notices stay until the player interacts with their picker.
  const viewedHats=new Set();
  const viewedObjectives=new Map();
  function inView(node,bounds) {
    const box=node.getBoundingClientRect();
    return box.bottom>bounds.top && box.top<bounds.bottom;
  }
  function rememberVisibleHats() {
    if (!pondMenu.open || pondMenu.dataset.view!=='shop' || document.hidden) return;
    const bounds=views.shop.getBoundingClientRect();
    for (const node of views.shop.querySelectorAll('[data-hat].new-option')) {
      const id=node.dataset.hat;
      if (viewedHats.has(id) || sessionProgress.player.owned.includes(id)) continue;
      if (inView(node.closest('.menu-row').querySelector('.hat-icon'),bounds)) viewedHats.add(id);
    }
    for (const node of views.shop.querySelectorAll('[data-objective].new-option')) {
      const id=node.dataset.objective;
      if (inView(node,bounds)) viewedObjectives.set(id,hatTier(sessionProgress.player,id));
    }
  }
  views.shop.addEventListener('scroll',rememberVisibleHats);
  new ResizeObserver(rememberVisibleHats).observe(views.shop);
  document.addEventListener('visibilitychange',rememberVisibleHats);

  function acknowledgeViewedHats() {
    const ids=[...viewedHats].filter(id=>!sessionProgress.player.seenHats.includes(id));
    const objectives=[...viewedObjectives].filter(([id,tier])=>tier>(sessionProgress.player.seenObjectives[id] ?? 0));
    viewedHats.clear();
    viewedObjectives.clear();
    if (ids.length || objectives.length) changeProgress(({player})=>{
      player.seenHats.push(...ids);
      for (const [id,tier] of objectives) player.seenObjectives[id]=Math.max(player.seenObjectives[id] ?? 0,tier);
    });
  }

  function refreshHatNotices(player) {
    for (const node of views.shop.querySelectorAll('[data-objective]')) {
      notice(node,newObjective(player,node.dataset.objective,sessionProgress.stats.caught));
    }
    for (const node of views.shop.querySelectorAll('[data-effect]')) {
      notice(node,newEffect(player,node.dataset.effect));
    }
    for (const node of views.shop.querySelectorAll('[data-hat]')) {
      const id=node.dataset.hat;
      notice(node,hatNotice(player,id));
    }
  }

  let shopKey;
  function renderHats() {
    const player=sessionProgress.player;
    const {owned,wearing,money}=player;
    const available=hats.filter(hat=>hatUnlocked(player,hat));
    // Acknowledging a dot must leave the control under the pointer intact.
    const key=JSON.stringify([available.map(h=>h.id),owned,wearing,money,settings.secretHatEffects,
      player.hatLevels,player.umbrellaStarted,player[hatQuests[wearing]?.counter],
      hatQuests[wearing] && !!visibleQuestStep(player,wearing,sessionProgress.stats.caught)]);
    if (key===shopKey) return refreshHatNotices(player);
    shopKey=key;
    views.shop.replaceChildren();
    for (const hat of available) {
      const row=element('div',null,'menu-row');
      const details=element('div');
      details.append(element('strong',hat.name));
      if (wearing===hat.id) {
        showHatEffect(details,player,hat);
        details.append(element('span','You are wearing this hat. You look great.','wearing'));
        const remove=element('button','Stop wearing');
        remove.setAttribute('aria-label','Stop wearing '+hat.name);
        remove.addEventListener('click',()=>changeProgress(counts=>removeHat(counts.player,hat)));
        details.append(remove);
      } else {
        const wear=owned.includes(hat.id);
        const button=element('button',wear ? 'Wear' : 'Buy for '+dollars(hat.price));
        button.disabled=!wear && money<hat.price;
        button.setAttribute('aria-label',wear ? 'Wear '+hat.name : 'Buy '+hat.name+' for '+dollars(hat.price));
        button.addEventListener('click',()=>{
          changeProgress(counts=>selectHat(counts.player,hat,wear,counts.stats));
        });
        const action=element('span',null,'hat-action');
        action.dataset.hat=hat.id;
        action.append(button);
        if (!wear) watchNotice(action,p=>{ p.seenHats.push(hat.id); });
        details.append(action);
      }
      row.append(icon('hat-'+hat.id,'0 0 120 84','hat-icon'),details);
      views.shop.append(row);
    }
    refreshHatNotices(player);
  }

  // Seeing any Eat button introduces the action for every fish type.
  let viewedEating=false;
  function leaveGallery() {
    if (viewedEating) acknowledgeEating();
    viewedEating=false;
    clearGallery();
  }
  function acknowledgeEating() {
    if (sessionProgress.player.eatSeen) return;
    const buttons=views.gallery.querySelectorAll('button.new-option');
    if (!buttons.length) return;
    viewedEating=false;
    for (const button of buttons) notice(button,false);
    changeProgress(({player})=>{ player.eatSeen=true; });
  }
  function rememberVisibleEating() {
    if (viewedEating || !pondMenu.open || pondMenu.dataset.view!=='gallery' || document.hidden) return;
    const bounds=views.gallery.getBoundingClientRect();
    viewedEating=[...views.gallery.querySelectorAll('button.new-option')].some(button=>inView(button,bounds));
  }
  views.gallery.addEventListener('scroll',rememberVisibleEating);
  new ResizeObserver(rememberVisibleEating).observe(views.gallery);
  document.addEventListener('visibilitychange',rememberVisibleEating);

  let pirateTimer;
  function clearGallery() {
    clearInterval(pirateTimer);
    views.gallery.replaceChildren();
  }

  function cyclePirate(svg,crew) {
    const captain=crew.querySelector('.captain-hat').cloneNode(true);
    const deckhand=crew.querySelector('.bandana').cloneNode(true);
    let hat=captain;
    svg.append(hat);
    pirateTimer=setInterval(()=>{
      const replacement=hat===captain?deckhand:captain;
      hat.replaceWith(replacement);
      hat=replacement;
    },2000);
  }

  function galleryFish(kind) {
    const fish=element('span',null,'fish '+kind);
    fish.setAttribute('aria-hidden','true');
    if (kind==='lightning') {
      fish.append(icon('lightning-fish-art','0 0 100 100'));
    } else if (kind==='pirate') {
      preparePirateHats();
      // Leave room for the captain's crown while the fish is at rest.
      const svg=icon(null,'0 -8 100 100');
      const crew=document.querySelector('#pirate-crew').content;
      svg.append(crew.querySelector('image').cloneNode(true));
      cyclePirate(svg,crew);
      fish.append(svg);
    } else {
      if (kind==='rain') {
        weatherMaterials.rain.water.forEach((color,i)=>fish.style.setProperty('--water-'+i,color));
      }
      fish.append(fishArtwork(kind));
    }
    return fish;
  }

  // Use the pond's particle painters without loading another game or advancing its clock.
  const activeMeals=new WeakMap();
  function playMeal(windowBox,kind) {
    const repeat=activeMeals.get(windowBox);
    if (repeat) return repeat();
    const canvas=element('canvas'), effects=element('canvas');
    const width=canvas.width=windowBox.clientWidth, height=canvas.height=windowBox.clientHeight;
    effects.width=Math.ceil(width/2);
    effects.height=Math.ceil(height/2);
    const fineInk=canvas.getContext('2d'), brush=effects.getContext('2d');
    fineInk.imageSmoothingEnabled=false;
    const scene={
      gallery:true,width,height,sprite:42,pixel:2,activeTime:0,effects,brush,fineInk,
      effectInk:(depth,ink)=>ink,materials:kind==='rain' ? weatherMaterials.rain : weatherMaterials.clear,
      pops:[],catchParticles:[],feathers:[],splashes:[],crackles:[],pirateHats:[]
    };
    windowBox.append(canvas);
    let previous=performance.now(), pending=0, shownFrames=0, restoreTimer=null;
    activeMeals.set(windowBox,()=>{
      pending++;
      // During the return delay the painter is asleep. Resume it only once.
      if (restoreTimer!==null) {
        clearTimeout(restoreTimer);
        restoreTimer=null;
        previous=performance.now();
        requestAnimationFrame(paint);
      }
    });
    function bite() {
      windowBox.classList.add('eating');
      const centerY=height/2+(kind==='pirate'?52*.08:0);
      playCatchEffect(kind,width/2,centerY,null,1,scene);
      if (kind==='pirate') {
        const hat=windowBox.querySelector('.captain-hat')?pirateHeadwear.captain:pirateHeadwear.deckhand;
        startPirateHat(scene,hat,width/2,centerY,1,height);
      }
    }
    function paint(now) {
      if (!canvas.isConnected) return;
      const dt=Math.max(0,now-previous);
      previous=now;
      scene.activeTime+=dt;
      // Show the fish for two rendered frames per repeat without hiding
      // the canvas or clearing particles from earlier bites.
      if (pending) {
        if (shownFrames<2) {
          windowBox.classList.remove('eating');
          shownFrames++;
        } else {
          pending--;
          shownFrames=0;
          bite();
        }
      }
      fineInk.clearRect(0,0,width,height);
      brush.clearRect(0,0,effects.width,effects.height);
      drawPops(dt,scene);
      drawCatchParticles(dt,null,scene);
      fineInk.drawImage(effects,0,0,width,height);
      drawFeathers(null,scene);
      drawSplashes(null,scene);
      drawCrackles(scene);
      if (scene.pirateHats.length) drawPirateHats(scene);
      if (pending || scene.pops.length || scene.catchParticles.length || scene.feathers.length ||
          scene.splashes.length || scene.crackles.length || scene.pirateHats.length) requestAnimationFrame(paint);
      else restoreTimer=setTimeout(()=>{
        windowBox.classList.remove('eating');
        canvas.remove();
        activeMeals.delete(windowBox);
      },600);
    }
    bite();
    paint(previous);
  }

  function renderGallery() {
    const {player}=sessionProgress;
    const canEat=eatingUnlocked(player);
    for (const kind of fishKinds) {
      if (!sessionProgress.player.peak[kind]) continue;
      let row=views.gallery.querySelector('[data-kind="'+kind+'"]');
      if (!row) {
        row=element('div',null,'menu-row');
        row.dataset.kind=kind;
        const box=element('div',null,'fish-window');
        box.append(galleryFish(kind));
        const details=element('div');
        const eat=element('button','Eat 1 '+kind+' fish');
        watchInteraction(eat,acknowledgeEating);
        eat.addEventListener('click',()=>{
          acknowledgeEating();
          changeProgress(counts=>eatFish(counts,kind),ate=>{
            if (ate && box.isConnected) playMeal(box,kind);
          });
        });
        details.append(element('span',null,'held-count'),eat);
        row.append(box,details);
        views.gallery.append(row);
      }
      const n=sessionProgress[kind];
      row.querySelector('.held-count').textContent=n+' '+kind+' fish';
      const button=row.querySelector('button');
      button.hidden=!canEat;
      button.disabled=!canEat || !n;
      notice(button,canEat && !player.eatSeen);
    }
    rememberVisibleEating();
  }
  return update;
})();
