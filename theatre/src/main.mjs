import OBR from '@owlbear-rodeo/sdk';
import { KEY, CHANNEL, MODAL, BACKDROPS, defaults, parseState, reduce, canControl } from './state.mjs';

const $=(s,r=document)=>r.querySelector(s);
const app=$('#app');
const requestedView=new URLSearchParams(location.search).get('view');
const embedded=OBR.isAvailable;
const view=embedded?(requestedView||'panel'):'demo';
const stageUrl=new URL('?view=stage',location.href);stageUrl.searchParams.delete('obrref');
const modalOptions={id:MODAL,url:stageUrl.href,fullScreen:true,hideBackdrop:true,hidePaper:true};
const DEMOKEY='skybluff-theatre-demo-v1';
let state=defaults(),actor={id:'demo-gm',name:'Demo GM',role:'GM'},party=[],selected='adventurer',controls=true,editing=false,status='',drag=null;
const escape=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function error(e){console.error(e);status='Could not complete the action. Try again.';const n=$('#status');if(n)n.textContent=status;}
function openStage(){return OBR.modal.open(modalOptions);}
function send(command){
 if(!embedded){state=reduce(state,command,actor);try{localStorage.setItem(DEMOKEY,JSON.stringify(state));}catch{}render();return;}
 // The background iframe is the single room-state writer.
 return OBR.broadcast.sendMessage(CHANNEL,command,{destination:actor.role==='GM'?'LOCAL':'REMOTE'}).catch(error);
}
function command(type,value){return send({type,value});}
function update(patch){return send({type:'update',id:selected,patch});}
function onState(metadata){state=parseState(metadata);render();}
function closeLocal(){if(embedded)OBR.modal.close(MODAL).catch(error);else {controls=!controls;render();}}
async function background(){
 app.replaceChildren();
 let currentActive=null,modalQueue=Promise.resolve(),commandQueue=Promise.resolve();
 let me={id:await OBR.player.getId(),role:await OBR.player.getRole(),connectionId:await OBR.player.getConnectionId()};
 function reconcile(meta){
  const next=parseState(meta).active;
  if(next===currentActive)return;currentActive=next;
  modalQueue=modalQueue.catch(console.error).then(async()=>{
   if(next){await openStage();await OBR.action.setBadgeText('ON');}
   else {await OBR.modal.close(MODAL).catch(()=>{});await OBR.action.setBadgeText(undefined);}
  }).catch(console.error);
 }
 OBR.room.onMetadataChange(reconcile);
 OBR.broadcast.onMessage(CHANNEL,event=>{
  commandQueue=commandQueue.catch(console.error).then(async()=>{
   if(await OBR.player.getRole()!=='GM')return;
   let auth;
   if(event.connectionId===me.connectionId)auth=me;
   else {
    const others=await OBR.party.getPlayers();
    auth=others.find(p=>p.connectionId===event.connectionId);
    if(!auth||auth.role!=='PLAYER')return;
   }
   const before=parseState(await OBR.room.getMetadata());
   // Players can act only when the theatre is open; GM can prepare from the overlay.
   if(auth.role==='PLAYER'&&!before.active)return;
   if(event.data?.type==='assign'&&event.data.value){
    const people=await OBR.party.getPlayers();
    if(!people.some(p=>p.id===event.data.value&&p.role==='PLAYER'))return;
   }
   const next=reduce(before,event.data,auth);
   if(next!==before)await OBR.room.setMetadata({[KEY]:next});
  }).catch(console.error);
 });
 reconcile(await OBR.room.getMetadata());
}
function panel(){
 document.body.className='panel-mode';
 app.innerHTML='<section class="panel"><div class="panel-head"><img src="icon.svg" alt=""><div><h1>Skybluff Theatre</h1><p>Roleplay overlay</p></div></div><div class="panel-state"><span class="dot '+(state.active?'live':'')+'"></span>'+(state.active?'On stage':'Battlemap mode')+'</div><div class="panel-buttons">'+(actor.role==='GM'?'<button class="primary" id="toggle">'+(state.active?'End roleplay for everyone':'Start roleplay for everyone')+'</button>':'')+(state.active?'<button id="join">Open theatre</button>':actor.role==='PLAYER'?'<p class="muted">Your GM will open the theatre when it is time to roleplay.</p>':'<p class="muted">Opens a fullscreen overlay for the room. Your battlemap stays unchanged.</p>')+'</div><p id="status" role="status">'+escape(status)+'</p></section>';
 $('#toggle')?.addEventListener('click',()=>command('active',!state.active));
 $('#join')?.addEventListener('click',()=>openStage().catch(error));
}
function art(p,cls=''){return p.image?'<span class="art '+cls+'"><img alt="" src="'+escape(p.image)+'"></span>':'<span class="art sprite sprite-'+p.sprite+' '+cls+'"></span>';}
function puppetHTML(p){return '<button type="button" class="puppet '+(state.focus===p.id?'speaking ':'')+(state.focus&&state.focus!==p.id?'dimmed ':'')+(p.id===selected?'selected ':'')+(canControl(p,actor)?'draggable':'')+'" data-puppet="'+escape(p.id)+'" style="--x:'+p.x+'%;--y:'+p.y+'%;--s:'+p.scale+';--f:'+(p.flip?-1:1)+'" aria-label="'+escape(p.name)+(canControl(p,actor)?', drag to move':'')+'">'+art(p)+'<span class="nameplate">'+escape(p.name)+'</span></button>';}
function castHTML(p){const mine=canControl(p,actor),free=p.type==='pc'&&!p.owner;return '<button class="cast-row '+(p.id===selected?'chosen':'')+'" data-select="'+escape(p.id)+'">'+art(p,'thumbnail')+'<span><strong>'+escape(p.name)+'</strong><small>'+(p.type==='npc'?'NPC':mine?'Your control':free?'Unclaimed':'Player-controlled')+'</small></span><i class="cast-dot '+(p.visible?'present':'')+'" title="'+(p.visible?'On stage':'Off stage')+'"></i></button>';}
function formHTML(p){
 if(!p)return '<p class="muted">Select a puppet to manage it.</p>';
 if(!canControl(p,actor)){
  return p.type==='pc'&&!p.owner?'<button class="primary wide" id="claim">Claim '+escape(p.name)+'</button>':'<p class="muted">This character is controlled by another player or the GM.</p>';
 }
 const gm=actor.role==='GM';
 const ownerOptions='<option value="">Unassigned</option>'+party.filter(q=>q.role==='PLAYER').map(q=>'<option value="'+escape(q.id)+'" '+(q.id===p.owner?'selected':'')+'>'+escape(q.name)+'</option>').join('')+(p.owner&&!party.some(q=>q.id===p.owner)?'<option value="'+escape(p.owner)+'" selected>Assigned (offline)</option>':'');
 return '<div class="detail-title"><strong>'+escape(p.name)+'</strong><span>'+ (p.visible?'On stage':'Off stage')+'</span></div><div class="button-grid"><button id="visibility" class="'+(p.visible?'':'primary')+'">'+(p.visible?'Hide':'Show')+'</button><button id="flip" aria-pressed="'+p.flip+'">Flip</button><button id="focus" '+(!p.visible?'disabled ':'')+'class="'+(state.focus===p.id?'primary':'')+'">'+(state.focus===p.id?'Clear focus':'Highlight')+'</button><button id="center">Center</button></div><label class="range">Size <span id="sizeValue">'+Math.round(p.scale*100)+'%</span><input id="scale" type="range" min="55" max="135" value="'+Math.round(p.scale*100)+'" step="5"></label>'+ (gm?'<button id="edit" class="quiet wide">'+(editing?'Cancel editing':'Edit puppet')+'</button>'+(editing?'<form id="editForm" class="edit-form"><label>Name<input name="name" maxlength="40" required value="'+escape(p.name)+'"></label><label>Transparent image URL (HTTPS)<input name="image" type="url" maxlength="500" placeholder="Optional" value="'+escape(p.image)+'"></label>'+(p.type==='pc'?'<label>Assigned player<select name="owner">'+ownerOptions+'</select></label>':'')+'<button class="primary" type="submit">Save changes</button><button type="button" id="remove" class="danger">Remove puppet</button></form>':''):(p.type==='pc'?'<button class="quiet wide" id="release">Release character</button>':''));
}
function stage(){
 document.body.className='stage-mode '+(state.active?'active':'inactive');
 const p=state.cast.find(x=>x.id===selected);
 app.innerHTML='<div class="theatre bg-'+(state.active?escape(state.backdrop):'map')+'"><div class="scrim"></div>'+(state.active?'<div class="puppets" id="puppets">'+state.cast.filter(x=>x.visible).map(puppetHTML).join('')+'</div>':'<div class="inactive-message"><img src="icon.svg" alt=""><h1>Roleplay mode is off</h1><p>Return to the stage to begin another scene.</p><button id="start" class="primary">Start roleplay mode</button></div>')+
 '<header class="topbar"><div class="heading"><img src="icon.svg" alt=""><div><h1>Skybluff Theatre</h1><p>'+escape(state.active?BACKDROPS[state.backdrop]:'Battlemap mode')+'</p></div></div><div class="top-actions">'+(view==='demo'?'<select id="demoRole" aria-label="Preview role"><option value="GM" '+(actor.role==='GM'?'selected':'')+'>GM demo</option><option value="PLAYER" '+(actor.role==='PLAYER'?'selected':'')+'>Player demo</option></select>':'')+(state.active?'<button id="controls" aria-pressed="'+controls+'">'+(controls?'Hide controls':'Show controls')+'</button>':'')+(actor.role==='GM'&&state.active?'<button id="end" class="primary">End roleplay</button>':'')+(embedded?'<button id="close" title="Return to map on this device">Close overlay</button>':'')+'</div></header>'+
 (controls&&state.active?'<aside class="control-panel"><div class="control-head"><h2>Cast</h2><span>'+state.cast.filter(x=>x.visible).length+' on stage</span></div>'+
 (actor.role==='GM'?'<label class="scene-select">Background<select id="backdrop">'+Object.entries(BACKDROPS).map(([v,t])=>'<option value="'+v+'" '+(state.backdrop===v?'selected':'')+'>'+escape(t)+'</option>').join('')+'</select></label>':'')+
 '<div class="cast-list">'+state.cast.map(castHTML).join('')+'</div><div class="details">'+formHTML(p)+'</div>'+
 (actor.role==='GM'?'<details class="add"><summary>Add puppet</summary><form id="addForm" class="edit-form"><label>Name<input name="name" required maxlength="40" placeholder="Character name"></label><label>Type<select name="kind"><option value="npc">NPC</option><option value="pc">Player character</option></select></label><label>Transparent image URL (HTTPS)<input name="image" type="url" maxlength="500" placeholder="Optional"></label><button class="primary" type="submit">Add to cast</button></form></details><div class="panel-footer"><button id="clear" class="quiet">Clear highlight</button><button id="reset" class="quiet">Reset cast</button></div>':'')+
 '<p class="hint">Drag a puppet you control to reposition it.</p><p id="status" role="status">'+escape(status)+'</p></aside>':'')+
 '<footer class="stage-footer">'+(view==='demo'?'Standalone preview · Not connected to Owlbear Rodeo':'Synchronized room overlay')+'</footer></div>';
 bindStage(p);
}
function bindStage(p){
 $('#start')?.addEventListener('click',()=>{if(actor.role==='GM')command('active',true);else{actor={id:'demo-gm',role:'GM',name:'Demo GM'};command('active',true);}});
 $('#end')?.addEventListener('click',()=>command('active',false));
 $('#close')?.addEventListener('click',closeLocal);
 $('#controls')?.addEventListener('click',()=>{controls=!controls;render();});
 $('#demoRole')?.addEventListener('change',e=>{actor={id:e.target.value==='GM'?'demo-gm':'demo-player',role:e.target.value,name:'Demo player'};editing=false;render();});
 $('#backdrop')?.addEventListener('change',e=>command('backdrop',e.target.value));
 document.querySelectorAll('[data-select]').forEach(n=>n.addEventListener('click',()=>{selected=n.dataset.select;editing=false;render();}));
 $('#visibility')?.addEventListener('click',()=>update({visible:!p.visible}));
 $('#flip')?.addEventListener('click',()=>update({flip:!p.flip}));
 $('#focus')?.addEventListener('click',()=>send({type:'focus',id:selected}));
 $('#center')?.addEventListener('click',()=>update({x:50,y:5}));
 $('#scale')?.addEventListener('input',e=>{const n=$('#sizeValue');if(n)n.textContent=e.target.value+'%';const sprite=document.querySelector('[data-puppet="'+CSS.escape(selected)+'"]');if(sprite)sprite.style.setProperty('--s',+e.target.value/100);});
 $('#scale')?.addEventListener('change',e=>update({scale:+e.target.value/100}));
 $('#claim')?.addEventListener('click',()=>send({type:'claim',id:selected}));
 $('#release')?.addEventListener('click',()=>send({type:'release',id:selected}));
 $('#clear')?.addEventListener('click',()=>send({type:'clearFocus'}));
 $('#reset')?.addEventListener('click',()=>{if(confirm('Reset the cast and remove custom puppets?')){selected='adventurer';editing=false;send({type:'reset'});}});
 $('#edit')?.addEventListener('click',()=>{editing=!editing;render();});
 $('#editForm')?.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);editing=false;update({name:f.get('name'),image:f.get('image')});if(p.type==='pc'&&f.get('owner')!==p.owner)send({type:'assign',id:selected,value:f.get('owner')});});
 $('#remove')?.addEventListener('click',()=>{if(confirm('Remove '+p.name+' from the cast?')){const id=selected;selected=state.cast.find(x=>x.id!==id)?.id;editing=false;send({type:'remove',id});}});
 $('#addForm')?.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);const id=crypto.randomUUID?.()||'p-'+Date.now();selected=id;editing=false;send({type:'add',id,kind:f.get('kind'),name:f.get('name'),image:f.get('image')});});
 document.querySelectorAll('[data-puppet]').forEach(n=>{
   const char=state.cast.find(x=>x.id===n.dataset.puppet);
   if(!canControl(char,actor)){n.addEventListener('click',()=>{selected=char.id;editing=false;render();});return;}
   n.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;e.preventDefault();n.setPointerCapture(e.pointerId);
    drag={id:char.id,node:n,startX:e.clientX,startY:e.clientY,x:char.x,y:char.y,moved:false};n.classList.add('dragging');
   });
   n.addEventListener('pointermove',e=>{
    if(!drag||drag.node!==n)return;let dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;drag.moved=drag.moved||Math.abs(dx)+Math.abs(dy)>4;
    if(drag.moved){n.style.setProperty('--x',Math.max(5,Math.min(95,drag.x+dx/innerWidth*100))+'%');n.style.setProperty('--y',Math.max(0,Math.min(45,drag.y-dy/innerHeight*100))+'%');}
   });
   n.addEventListener('pointerup',e=>{
    if(!drag||drag.node!==n)return;const d=drag;drag=null;n.classList.remove('dragging');selected=char.id;editing=false;
    if(d.moved)send({type:'update',id:char.id,patch:{x:d.x+(e.clientX-d.startX)/innerWidth*100,y:d.y-(e.clientY-d.startY)/innerHeight*100}});else render();
   });
   n.addEventListener('pointercancel',()=>{drag=null;render();});
   n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selected=char.id;editing=false;render();}});
 });
}
function render(){
 if(view==='background')return;
 if(drag)return;
 if(view==='panel')panel();else stage();
}
async function initialize(){
 if(view==='background'){await background();return;}
 actor={id:await OBR.player.getId(),role:await OBR.player.getRole(),name:await OBR.player.getName()};
 party=await OBR.party.getPlayers();
 OBR.room.onMetadataChange(onState);
 OBR.party.onChange(p=>{party=p;if(!editing)render();});
 state=parseState(await OBR.room.getMetadata());render();
}
if(embedded){OBR.onReady(()=>initialize().catch(error));setTimeout(()=>{if(!OBR.isReady)app.innerHTML='<div class="loading">Waiting for Owlbear Rodeo… Reopen this extension if it does not connect.</div>';},8000);}
else {try{const stored=JSON.parse(localStorage.getItem(DEMOKEY));state=stored?.v===1?stored:defaults();}catch{}if(!localStorage.getItem(DEMOKEY))state.active=true;party=[{id:'demo-player',role:'PLAYER',name:'Demo player'}];window.addEventListener('storage',e=>{if(e.key===DEMOKEY){state=e.newValue?JSON.parse(e.newValue):defaults();render();}});render();}
