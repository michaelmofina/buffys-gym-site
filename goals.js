import {request, makeNote, fitNotes, photoURL, message, createGoalReader} from './goal-notes.js?v=489f2ec7ee';
import {startRegistration, startAuthentication} from './goals-passkeys.js?v=a32f41a841';

const $ = id => document.getElementById(id);
const board = $('stickies'), dialog = $('sheet');
const tones = {lemon:'Yellow', pink:'Pink', blue:'Blue', mint:'Green', apricot:'Orange', lilac:'Purple'};
const hintKey = 'buffy-wall-mine-2027';
let ticket = '', tapAttempt = 0, mine = '', session, notes = [], busy = false, layer = 20;
const reader = createGoalReader({
  isMine: id => id === mine,
  isBusy: () => busy,
  onClose: () => { session = null; }
});
const {read, show} = reader;
async function enterFromTag(invite) {
  const attempt=++tapAttempt;
  ticket='';
  message('tag-message','Checking your gym tag…');
  try {
    const result=await request('tap',{invite});
    if (attempt!==tapAttempt) return;
    ticket=result.ticket;
    message('tag-message');
    if (!busy && !reader.closing) openComposer();
  } catch(error) {
    if (attempt===tapAttempt) message('tag-message',error.message);
  }
}
try {
  sessionStorage.removeItem('buffy-invite-2027');
  mine = localStorage.getItem(hintKey) || '';
} catch {}
// Scanning again can open an already active tab without reloading it.
window.addEventListener('hashchange',()=>{
  if(!location.hash.startsWith('#join='))return;
  const invitation=new URLSearchParams(location.hash.slice(1)).get('join');
  history.replaceState(null,'',location.pathname+location.search);
  if(invitation) enterFromTag(invitation);
});
function remember(id) {
  mine = id;
  try { if (id) localStorage.setItem(hintKey,id); else localStorage.removeItem(hintKey); } catch {}
}
const place = (el,x,y) => {
  el.style.setProperty('--dx',x+'px');
  el.style.setProperty('--dy',y+'px');
};
const clamp = (n,lo,hi) => Math.min(Math.max(n,lo),hi);
let active = null;
const moves = new Map();
function draggable(el, item) {
  let skipClick = false;
  const raise = () => { el.style.zIndex = ++layer; };
  const move = (x,y) => {
    const pad = Math.ceil(el.offsetWidth*.052);
    const dx = clamp(x,pad-el.offsetLeft,board.clientWidth-el.offsetLeft-el.offsetWidth-pad);
    const dy = clamp(y,-document.querySelector('.wall-intro').offsetHeight-el.offsetTop,board.clientHeight-el.offsetTop-el.offsetHeight);
    place(el,dx,dy);
    moves.set(item.id,[dx,dy,el.style.zIndex]);
  };
  function begin(x,y,touch) {
    if (active || busy) return;
    const [dx=0,dy=0] = moves.get(item.id) || [];
    active = {el, x,y,dx,dy,held:!touch};
    skipClick = false;
    if (touch) active.timer = setTimeout(()=>{
      if (active?.el === el) { active.held=true; raise(); el.classList.add('is-dragging'); }
    },190);
  }
  function drag(x,y,event) {
    if (active?.el !== el) return;
    const a = active, distance = Math.hypot(x-a.x,y-a.y);
    if (!a.held) {
      if (distance > 8 && Math.abs(y-a.y) >= Math.abs(x-a.x)) return end();
      if (distance > 8) { clearTimeout(a.timer); a.held = true; }
      else return;
    }
    if (event.cancelable) event.preventDefault();
    if (distance < 5 && !skipClick) return;
    if (!skipClick) { skipClick=true; raise(); el.classList.add('is-dragging'); }
    move(a.dx+x-a.x,a.dy+y-a.y);
  }
  function end() {
    if (active?.el !== el) return;
    clearTimeout(active.timer);
    el.classList.remove('is-dragging');
    active = null;
  }
  el.addEventListener('pointerdown',e=>{
    if (e.pointerType === 'touch' || e.button || !e.isPrimary) return;
    begin(e.clientX,e.clientY,false);
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{ if(e.pointerType!=='touch') drag(e.clientX,e.clientY,e); });
  for(const type of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(type,e=>{if(e.pointerType!=='touch')end();});
  // Let a normal vertical swipe scroll even when most of the screen is covered with paper.
  el.addEventListener('touchstart',e=>{
    if(e.touches.length!==1) return end();
    begin(e.touches[0].clientX,e.touches[0].clientY,true);
  },{passive:true});
  el.addEventListener('touchmove',e=>{
    if(e.touches.length!==1) return end();
    drag(e.touches[0].clientX,e.touches[0].clientY,e);
  },{passive:false});
  el.addEventListener('touchend',end);
  el.addEventListener('touchcancel',end);
  el.addEventListener('contextmenu',e=>{ if(active?.el===el) e.preventDefault(); });
  el.addEventListener('keydown',e=>{
    const step = {ArrowUp:[0,-16],ArrowDown:[0,16],ArrowRight:[16,0],ArrowLeft:[-16,0]}[e.key];
    if (!step) return;
    e.preventDefault();
    const [x=0,y=0] = moves.get(item.id) || [];
    raise(); move(x+step[0],y+step[1]);
  });
  el.addEventListener('click',e=>{
    if (skipClick && e.detail) { skipClick=false; return; }
    if(!busy) read(item,el);
  });
}
// Arrange the first handful like the loose perimeter of prints on the homepage.
// Positions are centres, relative to the width of the wall and the height of a note.
const scatter = [
  [.143, -.55, -13, 1.02, 5], [.852, -.46, 11, .98, 5],
  [.111, .42, 8, .97, 2], [.307, .55, -7, 1.03, 7],
  [.516, .76, 11, .96, 2], [.697, .42, -12, .98, 4], [.892, .59, 7, 1, 3],
  [.165, 1.52, -11, 1.04, 6], [.366, 1.61, 7, .94, 7],
  [.564, 1.72, -6, 1.03, 5], [.797, 1.56, 13, 1.04, 3],
  [.111, 2.48, 6, .94, 3], [.328, 2.62, -14, 1.02, 5],
  [.537, 2.85, 11, .96, 2], [.747, 2.57, -10, 1.02, 2],
];
function layout() {
  const list=Array.from(board.querySelectorAll('.sticky'));
  if(!list.length) { board.style.height='auto'; return; }
  const w=board.clientWidth, hero=document.querySelector('.wall-intro').offsetHeight;
  const wide=w>=950 && list.length>=6;
  const cols=wide ? 5 : w<540 ? 2 : w<785 ? 3 : 4;
  const unit=w/cols, size=unit*(wide?1.025:.965);
  const floor=Array(cols).fill(0);
  let seed=2027, bottom=0;
  const random=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  const shapes=list.map((el,i)=>{
    let x,y,turn,scale,z;
    if (wide && i<scatter.length) {
      [x,y,turn,scale,z]=scatter[i];
      x*=w;
      y*=i<2 ? Math.max(hero,size*.93) : size;
      if(i>1 && i<7) y=Math.max(y,size*.39);
    } else {
      // On narrow walls, stagger stacks independently and add to the shortest one.
      // Leave a little more free space on the outer edges for rotated paper.
      const count=Math.min(cols,list.length);
      const lane=i<count ? i : floor.indexOf(Math.min(...floor));
      const side=lane===0?1:lane===cols-1?-1:0;
      const first=floor[lane]===0;
      scale=.938+random()*.109;
      turn=(random()>.5 ? -1:1)*(4+random()*10);
      if(cols===2) {
        turn=[-9,7,5,-12,-6,11,10,-5,-12,6][i%10];
        scale=.963+random()*.06;
      }
      x=(lane+.5)*unit+(random()-.5)*size*.125+side*size*.013;
      if(count<cols) x+=(cols-count)*unit/2;
      y=first ? size*(.545+(lane%2===0?.32:0)+random()*.12)
        : floor[lane]+size*(scale*.5-.032+random()*.108);
      z=1+Math.floor(random()*6);
    }
    const s=Math.round(size*scale), angle=Math.abs(turn)*Math.PI/180;
    const radius=s*(Math.sin(angle)+Math.cos(angle))/2;
    const edge=radius-(document.documentElement.clientWidth-w)*.5+4;
    x=clamp(x,edge,w-edge);
    for(let j=0;j<cols;j++) {
      if(Math.abs(x-(j+.5)*unit)<.78*unit) floor[j]=Math.max(floor[j],y+s*.5);
    }
    bottom=Math.max(bottom,y+radius);
    return {el,x:Math.round(x-s/2),y:Math.round(y-s/2),s,turn,z};
  });
  board.style.height=Math.ceil(bottom+size*.07)+'px';
  for(const {el,x,y,s,turn,z} of shapes) {
    el.style.setProperty('--size',s+'px');
    el.style.setProperty('--turn',turn+'deg');
    el.style.setProperty('--stack',z);
    el.style.left=x+'px';
    el.style.top=y+'px';
    const saved=moves.get(el.dataset.id);
    if(saved) { place(el,saved[0],saved[1]); el.style.zIndex=saved[2]; }
    else place(el,0,0);
  }
  fitNotes(shapes);
}
function render(celebrate) {
  if (active) clearTimeout(active.timer);
  active = null;
  board.replaceChildren();
  if (!notes.length) {
    const blank = document.createElement('p');
    blank.className='sticky-empty';
    blank.textContent='Be the first to leave a goal!';
    board.append(blank);
  }
  const ordered = [...notes].sort((a,b)=>Number(b.id===mine)-Number(a.id===mine));
  for (const item of ordered) {
    const el=makeNote(item,{mine:item.id===mine,celebrate:celebrate===item.id});
    draggable(el,item);
    board.append(el);
  }
  layout();
  document.fonts.ready.then(layout);
}
function reset() {
  moves.clear();
  for(const el of board.children) { el.style.zIndex=''; place(el,0,0); }
}
let width=0;
new ResizeObserver(()=>{
  if(board.clientWidth===width)return;
  width=board.clientWidth;
  reset(); layout();
}).observe(board);
// Decode locally and send only a small re-encoded print, without camera location data.
async function makePrint(file) {
  if(!/^image\/(jpeg|png|webp|heic|heif|avif)$/.test(file.type))
    throw Error('Please choose a photo, such as a JPEG or PNG.');
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();
    img.src=url;
    await img.decode();
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d',{alpha:false});
    const edge=Math.max(img.naturalWidth,img.naturalHeight);
    for(let size=Math.min(1200,edge);size>=1;size=Math.floor(size*.75)) {
      canvas.width=Math.max(1,Math.round(img.naturalWidth*size/edge));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*size/edge));
      ctx.fillStyle='#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      for(const quality of [.86,.76,.66]) {
        const value=canvas.toDataURL('image/jpeg',quality);
        if(value.startsWith('data:image/jpeg;base64,') && value.length<=265000) return value;
      }
    }
  } catch {} finally { URL.revokeObjectURL(url); }
  throw Error('Couldn’t read that photo. Try saving it as a JPEG or PNG.');
}

function storyEditor(id) {
  const container=$(id);
  container.append($('story-fields').content.cloneNode(true));
  const input=container.querySelector('input[type=file]'), story=container.querySelector('textarea');
  const strip=container.querySelector('.selected-photos'), status=container.querySelector('.photo-status');
  let photos=[], processing=false, version=0;
  function feedback(text='') {
    status.hidden=!text;
    status.textContent=text;
  }
  function draw() {
    strip.replaceChildren();
    photos.forEach((value,i)=>{
      const print=document.createElement('div'), image=new Image(), remove=document.createElement('button');
      image.alt='Selected photo '+(i+1);
      image.src=photoURL(value);
      remove.type='button';
      remove.setAttribute('aria-label','Remove photo '+(i+1));
      remove.textContent='×';
      remove.onclick=()=>{ photos.splice(i,1); feedback(); draw(); input.focus(); };
      print.append(image,remove);
      strip.append(print);
    });
    input.disabled=processing || photos.length===3;
    container.querySelector('small').textContent=photos.length ? photos.length+' of 3 photos' : 'Up to 3 photos';
  }
  input.onchange=async()=>{
    const files=[...input.files];
    input.value='';
    if(!files.length || processing || busy) return;
    if(files.length+photos.length>3) return feedback('You can attach up to three photos. Please select fewer.');
    const batch=++version;
    processing=input.disabled=true;
    feedback('Preparing photos…');
    try {
      for(const file of files) {
        const value=await makePrint(file);
        if(batch!==version) return;
        photos.push(value);
      }
      feedback();
    } catch (err) { if(batch===version) feedback(err.message); }
    finally { if(batch===version) { processing=false; draw(); } }
  };
  return {
    set(item={}) {
      version++;
      processing=false;
      story.value=item.story||'';
      photos=[...(item.photos||[])];
      feedback(); draw();
    },
    get value() {
      if(processing) throw Error('Please wait for the photos to finish.');
      return {story:story.value,photos:[...photos]};
    }
  };
}
const composeBack=storyEditor('compose-back'), editBack=storyEditor('edit-back');

for(const [colour,label] of Object.entries(tones)) {
  const option=document.createElement('label');
  const input=document.createElement('input');
  Object.assign(input,{type:'radio',value:colour,name:'colour',checked:colour==='lemon'});
  input.setAttribute('aria-label',label);
  input.dataset.colour=colour;
  input.onchange=()=>document.querySelector('.new-sticky').dataset.colour=colour;
  option.append(input);
  document.querySelector('.swatches').append(option);
}
function openComposer() {
  show('compose','Add my goal');
  $('goal').focus({preventScroll:true});
}
function showDateField() {
  const done=$('edit').elements.status.value==='achieved';
  $('target-field').hidden=done;
  $('completed-field').hidden=!done;
  $('edit').elements.targetDate.disabled=done;
  $('edit').elements.completedDate.disabled=!done;
}
$('edit').querySelector('.outcomes').addEventListener('change',showDateField);
async function renewIfNeeded() {
  if (session && session.expires > Date.now()) return;
  const goalId = session?.goal.id;
  const auth = await unlock();
  if (auth.goal.id !== goalId) throw Error('Choose the passkey for this goal to save your update.');
  session = auth;
}
async function unlock() {
  const optionsJSON=await request('find',{});
  const response=await startAuthentication({optionsJSON});
  const auth=await request('unlock',{response,challenge:optionsJSON.challenge});
  return {...auth,expires:Date.now()+270000};
}
async function action(work) {
  if(busy || reader.closing)return;
  busy=true;
  const fromWall=!dialog.open;
  if(fromWall) $('find').setAttribute('aria-busy','true');
  message('login-message');
  message('sheet-message');
  message('wall-message');
  const buttons=[...document.querySelectorAll('.wall-intro button, .goal-sheet button')];
  buttons.forEach(button=>button.disabled=true);
  try { await work(); }
  catch(error) {
    if (session && error.status===403) session.expires=0;
    const cancelled=['NotAllowedError','AbortError','ERROR_CEREMONY_ABORTED','ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY'].includes(error.name) || error.name==='WebAuthnError';
    message(dialog.open?'sheet-message':'login-message',cancelled?'Passkey check cancelled. Try again with the device or password manager where you save passkeys.':error.message);
  } finally {
    buttons.forEach(button=>button.disabled=false);
    if(fromWall) $('find').removeAttribute('aria-busy');
    busy=false;
  }
}
function requirePasskeys() {
  if (!window.PublicKeyCredential || !window.isSecureContext)
    throw Error('Open this page in Safari or Chrome on a device that supports passkeys.');
}
function upsert(item,celebrate=false) {
  notes = [item,...notes.filter(other=>other.id!==item.id)];
  remember(item.id);
  dialog.close();
  reset();
  render(celebrate?item.id:undefined);
  const el=board.querySelector('.sticky');
  el.focus({preventScroll:true});
  if(el.getBoundingClientRect().top<72) el.scrollIntoView({block:'center'});
}
$('compose').onsubmit=e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.currentTarget));
  action(async()=>{
    requirePasskeys();
    const {photos}=composeBack.value;
    const optionsJSON=await request('register',{...data,ticket});
    const response=await startRegistration({optionsJSON});
    const item=await request('publish',{response,challenge:optionsJSON.challenge,photos});
    ticket='';
    $('compose').reset();
    composeBack.set();
    $('extras').open=false;
    document.querySelector('.new-sticky').dataset.colour='lemon';
    upsert(item);
    message('wall-message','Your goal is on the wall. Use your passkey to update it anytime.');
  });
};
function find() {
  action(async()=>{
    requirePasskeys();
    session=await unlock();
    const item=session.goal;
    remember(item.id);
    notes=[item,...notes.filter(other=>other.id!==item.id)];
    render();
    $('my-goal').textContent=item.goal;
    $('edit').elements.status.value=item.status;
    $('edit').elements.targetDate.value=item.targetDate||'';
    $('edit').elements.completedDate.value=item.completedDate||'';
    showDateField();
    $('reflection').value=item.reflection;
    editBack.set(item);
    show('edit','My 2027 goal');
  });
}
$('find').onclick=e=>{ e.preventDefault(); find(); };
$('open-mine').onclick=find;
$('edit').onsubmit=e=>{
  e.preventDefault();
  const fields=Object.fromEntries(new FormData(e.currentTarget));
  const {status}=fields, reflection=$('reflection').value;
  action(async()=>{
    const extras=editBack.value;
    await renewIfNeeded();
    const item=await request('update',{token:session.token,id:session.goal.id,...fields,reflection,...extras});
    const achieved=status==='achieved' && session.goal.status!=='achieved';
    upsert(item,achieved);
    message('wall-message',achieved?'You did it! Your goal is checked off.':'Your update is on the wall.');
  });
};
$('remove').onclick=()=>show('confirm-delete','Remove this goal?');
$('delete-no').onclick=()=>show('edit','My 2027 goal');
$('delete-yes').onclick=()=>action(async()=>{
  await renewIfNeeded();
  const id=session.goal.id;
  await request('remove',{token:session.token,id});
  notes=notes.filter(item=>item.id!==id);
  remember('');
  dialog.close();
  render();
  message('wall-message','Your goal has been removed.');
});
async function load() {
  board.setAttribute('aria-busy','true');
  $('retry').hidden=true;
  message('wall-message');
  try {
    notes=await request('goals');
    render();
    // Older links to individual notes still work. Removed notes fall back to the full wall.
    const id = new URLSearchParams(location.hash.slice(1)).get('goal');
    if (id && !tapAttempt) {
      history.replaceState(null,'',location.pathname+location.search);
      const item = notes.find(note => note.id === id);
      const source = [...board.children].find(el => el.dataset.id === id);
      if (item && source && !dialog.open) {
        source.scrollIntoView({block:'center',behavior:'instant'});
        source.focus({preventScroll:true});
        read(item,source);
      }
    }
  } catch(error) {
    message('wall-message',error.message);
    $('retry').hidden=false;
  } finally {
    board.setAttribute('aria-busy','false');
  }
}
$('retry').onclick=load;
load();
if(window.gymInvitation) enterFromTag(window.gymInvitation);
delete window.gymInvitation;
