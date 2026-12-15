const pondMenu=document.querySelector('#pond-menu');
const updateMenu=(()=>{
  const menuButton=document.querySelector('#menu-button');
  const title=pondMenu.querySelector('h2');
  const money=document.querySelector('#menu-money');
  const message=document.querySelector('#menu-message');
  const sellButton=document.querySelector('#sell-fish');
  const shopButton=document.querySelector('#buy-hats');
  const galleryButton=document.querySelector('#open-gallery');
  const startSale=document.querySelector('#start-sale');
  const confirmSale=document.querySelector('#confirm-sale');
  const finalSale=document.querySelector('#final-sale');
  const views={
    home:document.querySelector('#menu-options'),
    sell:document.querySelector('#sale-list'),
    shop:document.querySelector('#hat-list'),
    gallery:document.querySelector('#fish-list')
  };
  const headings={home:'Menu',shop:'Buy hats',gallery:'Fish gallery'};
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
    return Object.keys(hatBonuses).some(key=>hatBonuses[key].id===id && newEffect(player,key));
  }

  function update() {
    const player=sessionProgress.player;
    updateCornerButton(menuButton,menuUnlocked(player),'right');
    if (menuButton.hidden && !pondMenu.open) return;
    galleryButton.hidden=player.peak.flying<5;
    const newGallery=!galleryButton.hidden && !player.gallerySeen;
    const newShop=!player.shopSeen || hats.some(hat=>hatUnlocked(player,hat) && hatNotice(player,hat.id));
    notice(sellButton,!player.sellSeen);
    notice(shopButton,newShop);
    notice(galleryButton,newGallery);
    notice(menuButton,!player.sellSeen || newShop || newGallery);
    if (pondMenu.open) {
      if (menuButton.hidden) {
        finalSale.close();
        confirmSale.close();
        pondMenu.close();
      } else if (pondMenu.dataset.view==='gallery' && galleryButton.hidden) show('home');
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
    if (view!=='gallery') clearGallery();
    render();
    views[view].scrollTop=0;
    if (view==='shop') rememberVisibleHats();
    else if (viewedHats.size) acknowledgeViewedHats();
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
    clearGallery();
    setPaused(wasPaused && !pauseButton.disabled);
    wasPaused=null;
  });
  document.querySelector('#menu-back').addEventListener('click',()=>show('home'));
  for (const [view,button] of Object.entries({sell:sellButton,shop:shopButton,gallery:galleryButton})) {
    button.addEventListener('click',()=>{
      show(view);
      const flag=view+'Seen';
      if (!sessionProgress.player[flag]) changeProgress(({player})=>{ player[flag]=true; });
    });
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

  function watchNotice(node,edit) {
    function acknowledge() {
      if (!node.classList.contains('new-option')) return;
      notice(node,false);
      changeProgress(({player})=>edit(player));
    }
    node.addEventListener('pointerenter',acknowledge);
  }

  function showHatEffect(details,player,hat) {
    const quest=hatQuests[hat.id];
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
    const step=quest.steps[tier];
    if (step) {
      const progress=(count-step.start)+'/'+step.goal;
      let task=step.task ?? 'Catch '+step.goal+(step.kind ? ' '+step.kind : '')+' fish';
      if (step.zone==='peak') task+=' at their highest point';
      if (step.zone==='cloudPeak') task='Catch cloud fish at their highest points';
      if (step.zone==='escape') task+=' just before they escape';
      panel.append(element('span',task+' ('+progress+')','quest-progress'));
    }
    details.append(panel);
  }

  // Remember only purchase notices whose hat actually scrolled into view.
  // Effect notices are separate and stay until their picker is hovered.
  const viewedHats=new Set();
  function rememberVisibleHats() {
    if (!pondMenu.open || pondMenu.dataset.view!=='shop' || document.hidden) return;
    const bounds=views.shop.getBoundingClientRect();
    for (const node of views.shop.querySelectorAll('[data-hat].new-option')) {
      const id=node.dataset.hat;
      if (viewedHats.has(id) || sessionProgress.player.owned.includes(id)) continue;
      const icon=node.closest('.menu-row').querySelector('.hat-icon').getBoundingClientRect();
      if (icon.bottom>bounds.top && icon.top<bounds.bottom) viewedHats.add(id);
    }
  }
  views.shop.addEventListener('scroll',rememberVisibleHats);
  new ResizeObserver(rememberVisibleHats).observe(views.shop);
  document.addEventListener('visibilitychange',rememberVisibleHats);

  function acknowledgeViewedHats() {
    const ids=[...viewedHats].filter(id=>!sessionProgress.player.seenHats.includes(id));
    viewedHats.clear();
    if (ids.length) changeProgress(({player})=>{ player.seenHats.push(...ids); });
  }

  function refreshHatNotices(player) {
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
      player.hatLevels,player.umbrellaStarted,player[hatQuests[wearing]?.counter]]);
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
          changeProgress(counts=>selectHat(counts.player,hat,wear));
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

  function clearGallery() {
    views.gallery.replaceChildren();
  }

  function galleryFish(kind) {
    const fish=element('span',null,'fish '+kind);
    fish.setAttribute('aria-hidden','true');
    if (kind==='lightning') {
      fish.append(icon('lightning-fish-art','0 0 100 100'));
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
      materials:kind==='rain' ? weatherMaterials.rain : weatherMaterials.clear,
      pops:[],catchParticles:[],feathers:[],splashes:[],crackles:[]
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
      playCatchEffect(kind,width/2,height/2,null,1,scene);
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
      if (pending || scene.pops.length || scene.catchParticles.length || scene.feathers.length ||
          scene.splashes.length || scene.crackles.length) requestAnimationFrame(paint);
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
        eat.addEventListener('click',()=>{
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
      row.querySelector('button').disabled=!n;
    }
  }
  return update;
})();
