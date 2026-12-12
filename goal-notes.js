const preview = location.origin === 'http://localhost:4197';
const endpoint = preview ? 'http://localhost:8788' : 'https://buffys-goals.9cynnfrz92.workers.dev';
const statusCopy = {open:'Still working on it',achieved:'I did it!',unfinished:'Didn’t quite get there'};

export async function request(route, data) {
  let response;
  try {
    response = await fetch(endpoint+'/'+route, {method:data ? 'POST' : 'GET', credentials:'omit',
      headers:data ? {'Content-Type':'application/json'} : {}, body: data && JSON.stringify(data),
      signal:AbortSignal.timeout(14000)});
  } catch { throw Error('Can’t reach the wall right now. Please check your connection and try again.'); }
  const result = await response.json().catch(()=>null);
  if (!response.ok || !result) {
    const error=Error(result?.error || 'Couldn’t load the wall. Please try again.');
    error.status=response.status;
    throw error;
  }
  return result;
}
const check = '<svg class="goal-check" aria-hidden="true" viewBox="0 0 62 61" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round"><path stroke-width="3.2" d="M46 10C29 1 7 11 5 31S20 58 36 55s24-21 17-34M13 14Q26 2 41 8"/><path stroke-width="5" d="M16 30q5 4 11 14Q38 24 58 6"/></svg>';
const bubble = '<svg class="comment-mark" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 18C-2 13 2 3 12 3S25 16 14 18l-9 4z"/></svg>';
const paperclip = '<svg class="paperclip" viewBox="0 0 30 72" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M5 21v31c0 16 20 16 20 1V13c0-12-15-12-15 0v34c0 8 9 8 9 0V22" stroke="#615f57" stroke-width="3.6"/><path d="M4.6 21v31c0 16 20 16 20 1V13c0-12-15-12-15 0v34c0 8 9 8 9 0V22" stroke="#e8e7d8" stroke-width="1.5"/></svg>';

export function makeNote(item, {mine=false, celebrate=false}={}) {
  const el=document.createElement('button');
  el.type='button';
  el.setAttribute('aria-haspopup','dialog');
  el.className='sticky'+(celebrate?' celebrate':'');
  el.dataset.id=item.id;
  el.dataset.colour=item.colour;
  el.dataset.state=item.status;
  el.setAttribute('aria-label',[item.name,item.goal,statusCopy[item.status],item.photos?.length?'View photos and story':'Flip note'].join(' — '));
  el.innerHTML='<span class="sticky-copy"></span><span class="sticky-sign"><span></span></span>';
  el.firstElementChild.textContent=item.goal;
  el.lastElementChild.firstElementChild.textContent='— '+item.name+(mine?' (you)':'');
  if(item.photos?.length) el.insertAdjacentHTML('beforeend',paperclip);
  if(item.status==='achieved') el.insertAdjacentHTML('beforeend',check);
  else if(item.reflection || item.status==='unfinished') el.insertAdjacentHTML('beforeend',bubble);
  return el;
}

export function fitNotes(shapes) {
  // Fit the signature independently so the last letter, descenders and check all have room.
  // Read each round together, avoiding a forced layout for every individual note.
  for(const [selector,scale] of [['.sticky-copy',.137],['.sticky-sign',.112]]) {
    let fields=shapes.map(({el,s})=>({field:el.querySelector(selector),size:s*scale}));
    fields.forEach(({field,size})=>field.style.fontSize=size+'px');
    for(let step=0;fields.length && step<30;step++){
      fields=fields.filter(({field})=>field.firstElementChild ? field.firstElementChild.offsetHeight>field.clientHeight || field.firstElementChild.scrollWidth>field.firstElementChild.clientWidth+1 : field.scrollHeight>field.clientHeight+1 || field.scrollWidth>field.clientWidth+1);
      fields.forEach(f=>{ f.size=Math.max(8,f.size*.947); f.field.style.fontSize=f.size+'px'; });
    }
  }
}

const $ = id => document.getElementById(id);
export function message(id,content='') {
  $(id).textContent = content;
  $(id).hidden = !content;
}

export function photoURL(id) {
  if(preview && /^\/assets\/Actual\/Selected\/[\w-]+\.jpg$/.test(id)) return id;
  if(id.startsWith('data:image/jpeg;base64,')) return id;
  return endpoint+'/photos/'+encodeURIComponent(id);
}

// The homepage and wall use the same back, photo viewer and reversible flip.
export function createGoalReader({isMine=()=>false, isBusy=()=>false, onClose=()=>{}}={}) {
  const dialog=$('sheet');
  const panels=dialog.querySelectorAll('#read, #compose, #edit, #confirm-delete');
  const zoom=$('zoom-photo');
  zoom.onclick=e=>{ if(e.target!==zoom.querySelector('img')) zoom.close(); };
  zoom.onclose=()=>zoom.querySelector('img').removeAttribute('src');
  function showPrints(item) {
    const prints=$('prints');
    prints.replaceChildren();
    for(const [index,id] of (item.photos||[]).entries()) {
      const print=document.createElement('button'), image=new Image();
      print.type='button';
      image.src=photoURL(id);
      image.alt='Photo '+(index+1)+' from '+item.name+'’s goal';
      print.setAttribute('aria-label','Enlarge photo '+(index+1));
      print.append(image);
      print.onclick=()=>{
        const large=zoom.querySelector('img');
        large.src=image.src;
        large.alt=image.alt;
        zoom.showModal();
      };
      prints.append(print);
    }
  }

  let flip, closing=false;
  function clearFlip() {
    if(!flip) return;
    flip.source.style.opacity='';
    flip.front?.remove();
    flip.animations.forEach(animation=>animation.cancel());
    flip=null;
  }
  function turnOver(source) {
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const origin=source.getBoundingClientRect(), dest=dialog.getBoundingClientRect();
    const front=source.cloneNode(true), inside=dialog.querySelector('.sheet-inside');
    front.removeAttribute('data-id');
    front.classList.remove('celebrate');
    front.classList.add('flip-front');
    front.inert=true;
    front.setAttribute('aria-hidden','true');
    Object.assign(front.style,{left:'50%',top:'50%',marginLeft:-source.offsetWidth/2+'px',
      marginTop:-source.offsetHeight/2+'px',zIndex:'1'});
    dialog.append(front);
    source.style.opacity='0';
    const dx=origin.left+origin.width/2-dest.left-dest.width/2;
    const dy=origin.top+origin.height/2-dest.top-dest.height/2;
    const turn=getComputedStyle(source).getPropertyValue('--turn').trim() || '0deg';
    // Two faces share one pivot. Keep the front's original handwriting intact as it grows.
    const frames=(back)=>{
      const w=back?dest.width:source.offsetWidth, h=back?dest.height:source.offsetHeight;
      const frame=(x,y,angle,width,height,spin)=>'perspective(1400px) translate('+x+'px,'+y+'px) rotate('+angle+
        ') scale('+width/w+','+height/h+') rotateY('+(spin-(back?180:0))+'deg)';
      return [
        {transform:frame(dx,dy,turn,source.offsetWidth,source.offsetHeight,0)},
        {transform:frame(0,0,'0deg',dest.width,back?dest.height:dest.width,180)}
      ];
    };
    const options={duration:520,easing:'cubic-bezier(.36,.09,.24,1)',fill:'both'};
    const animations=[front.animate(frames(false),options),inside.animate(frames(true),options)];
    flip={source,front,animations};
  }
  function show(panel,title) {
    clearFlip();
    dialog.classList.toggle('reading',panel==='read');
    for (const el of panels) el.hidden=el.id!==panel;
    $('sheet-title').textContent=title;
    message('sheet-message');
    if(!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    $('close-sheet').focus({preventScroll:true});
  }
  function read(item,source) {
    if (closing || dialog.open) return;
    $('full-goal').textContent=item.goal;
    dialog.dataset.colour=item.colour;
    $('full-name').textContent='— '+item.name;
    $('full-status').textContent=statusCopy[item.status];
    $('progress-note').dataset.state=item.status;
    const done=item.status==='achieved';
    const date=done ? item.completedDate : item.targetDate;
    const stamp=$('full-date');
    stamp.hidden=!date;
    if(date) {
      stamp.dateTime=date;
      const label=new Intl.DateTimeFormat('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
      stamp.textContent=(done?'Completed ':'Target ')+label;
    } else {
      stamp.removeAttribute('datetime');
      stamp.textContent='';
    }
    message('full-reflection',item.reflection);
    message('full-story',item.story);
    showPrints(item);
    const mine=isMine(item.id);
    $('open-mine').hidden=!mine;
    show('read',mine?'My 2027 goal':'2027 goal');
    $('read').scrollTop=0;
    turnOver(source);
  }
  async function closeSheet() {
    if(isBusy() || closing) return;
    closing=true;
    if(flip) {
      dialog.classList.add('turning-back');
      flip.animations.forEach(a=>{ a.playbackRate=-1.35; a.play(); });
      await Promise.allSettled(flip.animations.map(a=>a.finished));
      clearFlip();
    }
    dialog.close();
    dialog.classList.remove('turning-back');
    closing=false;
  }
  dialog.oncancel=e=>{e.preventDefault(); closeSheet();};
  dialog.onclose=()=>{clearFlip(); onClose();};
  $('close-sheet').onclick=closeSheet;
  dialog.addEventListener('click',e=>{if(e.target===dialog)closeSheet();});

  return {read, show, get closing() { return closing; }};
}
