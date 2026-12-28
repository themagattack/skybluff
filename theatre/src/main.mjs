import OBR, {buildImage} from '@owlbear-rodeo/sdk';
import {createNativeLayer, LOCAL_CHANNEL, builtinAsset} from './native-layer.mjs';
import { KEY, CHANNEL, MODAL, defaults, parseState, reduce, canControl } from './state.mjs';

const $=(s,r=document)=>r.querySelector(s);
const app=$('#app');
const requestedView=new URLSearchParams(location.search).get('view');
const embedded=OBR.isAvailable;
const view=embedded?(requestedView||'panel'):'demo';
const DEMOKEY='skybluff-theatre-demo-v1';
let state=defaults(),actor={id:'demo-gm',name:'Demo GM',role:'GM'},party=[],selected='adventurer',controls=true,editing=false,status='',panelScroll=0,localHidden=false;
let demoCamera={x:0,y:0,zoom:1},demoTokens=[{id:'one',x:44,y:53,label:'A'},{id:'two',x:57,y:61,label:'B'},{id:'three',x:62,y:42,label:'C'}];
const escape=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function error(e){console.error(e);status='Could not complete the action. Try again.';const n=$('#status');if(n)n.textContent=status;}
function send(command){
 if(!embedded){const wasActive=state.active;state=reduce(state,command,actor);if(wasActive!==state.active)localHidden=false;try{localStorage.setItem(DEMOKEY,JSON.stringify(state));}catch{}render();return;}
 // The background iframe is the single room-state writer.
 return OBR.broadcast.sendMessage(CHANNEL,command,{destination:actor.role==='GM'?'LOCAL':'REMOTE'}).catch(error);
}
function command(type,value){return send({type,value});}
function update(patch){return send({type:'update',id:selected,patch});}
function onState(metadata){const previous=state.active;state=parseState(metadata);if(previous!==state.active)localHidden=false;render();}
async function background(){
 app.replaceChildren();
 // Remove a legacy v0.2 modal on every reload, even if roleplay is active.
 // This restores the host toolbar and map before displaying native artwork.
 await OBR.modal.close(MODAL).catch(()=>{});
 let currentActive=null,commandQueue=Promise.resolve();
 let me={id:await OBR.player.getId(),role:await OBR.player.getRole(),connectionId:await OBR.player.getConnectionId()};
 const renderer=createNativeLayer(OBR,buildImage,{base:new URL('./',location.href),onError:e=>{console.error(e);OBR.notification.show('Theatre: '+String(e.message||e).slice(0,120)).catch(()=>{});}});
 await renderer.init();
 function reconcile(meta){
  const next=parseState(meta);renderer.setState(next);
  if(next.active===currentActive)return;currentActive=next.active;
  OBR.action.setBadgeText(next.active?'ON':undefined).catch(console.error);
 }
 OBR.room.onMetadataChange(reconcile);
 OBR.broadcast.onMessage(LOCAL_CHANNEL,event=>{
  if(event.connectionId===me.connectionId&&typeof event.data?.hidden==='boolean')renderer.setHidden(event.data.hidden);
 });
 window.addEventListener('pagehide',()=>renderer.dispose());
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
   // Players can act only when the theatre is open; GM can prepare from the action panel.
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
function panelContents(){
 const p=state.cast.find(x=>x.id===selected);
 const manager=state.active||actor.role==='GM';
 return '<section class="panel"><div class="panel-head"><img src="icon.svg" alt=""><div><h1>Skybluff Theatre</h1><p>Live scene puppets · v0.3.1</p></div></div><div class="panel-state"><span class="dot '+(state.active?'live':'')+'"></span>'+(state.active?'Puppets visible · map interactive':'Battlemap mode')+'</div><div class="panel-buttons">'+(actor.role==='GM'?'<button class="primary" id="toggle">'+(state.active?'End roleplay for everyone':'Start roleplay for everyone')+'</button>':'')+(state.active?'<div class="button-grid"><button id="join">Show locally</button><button id="hideLocal">Hide locally</button></div>':actor.role==='PLAYER'?'<p class="muted">Your GM will open the theatre when it is time to roleplay.</p>':'<p class="muted">Prepare your cast, then start roleplay. Your existing map remains visible and playable.</p>')+'</div>'+
 (manager?'<div class="manager"><div class="control-head"><h2>Cast</h2><span>'+state.cast.filter(x=>x.visible).length+' ready</span></div><div class="cast-list">'+state.cast.map(castHTML).join('')+'</div><div class="details">'+formHTML(p)+'</div>'+
 (actor.role==='GM'?'<details class="add"><summary>Add puppet</summary><form id="addForm" class="edit-form"><label>Name<input name="name" required maxlength="40" placeholder="Character name"></label><label>Type<select name="kind"><option value="npc">NPC</option><option value="pc">Player character</option></select></label><label>Transparent image URL (HTTPS)<input name="image" type="url" maxlength="500" placeholder="Optional"></label><button class="primary" type="submit">Add to cast</button></form></details><div class="panel-footer"><button id="clear" class="quiet">Clear highlight</button><button id="reset" class="quiet">Reset cast</button></div>':'')+'<p class="hint">Use the position controls to move puppets. Click the map outside this panel to pan or move tokens.</p></div>':'')+'<p id="status" role="status">'+escape(status)+'</p></section>';
}
function panel(){
 document.body.className='panel-mode';
 const old=app.querySelector('.panel');if(old)panelScroll=old.scrollTop;
 app.innerHTML=panelContents();
 bindControls(state.cast.find(x=>x.id===selected));
 const next=app.querySelector('.panel');if(next)next.scrollTop=panelScroll;
 // Resizes the old manifest's short action panel after an extension update.
 OBR.action.setHeight(state.active||actor.role==='GM'?680:270).catch(()=>{});
}
const artBase=new URL('./',location.href);
function art(p,cls=''){const url=p.image||builtinAsset(p,artBase).url;return '<span class="art '+cls+'"><img alt="" src="'+escape(url)+'"></span>';}
function artRatio(p){const a=builtinAsset(p,artBase);return p.image?0.75:a.width/a.height;}
function puppetHTML(p){return '<div class="puppet passive '+(state.focus===p.id?'speaking ':'')+(state.focus&&state.focus!==p.id?'dimmed ':'')+'" data-puppet="'+escape(p.id)+'" style="--x:'+p.x+'%;--y:'+p.y+'%;--s:'+p.scale+';--ratio:'+artRatio(p)+';--f:'+(p.flip?-1:1)+'" aria-label="'+escape(p.name)+'">'+art(p)+'<span class="nameplate">'+escape(p.name)+'</span></div>';}
function castHTML(p){const mine=canControl(p,actor),free=p.type==='pc'&&!p.owner;return '<button class="cast-row '+(p.id===selected?'chosen':'')+'" data-select="'+escape(p.id)+'">'+art(p,'thumbnail')+'<span><strong>'+escape(p.name)+'</strong><small>'+(p.type==='npc'?'NPC':mine?'Your control':free?'Unclaimed':'Player-controlled')+'</small></span><i class="cast-dot '+(p.visible?'present':'')+'" title="'+(p.visible?'On stage':'Off stage')+'"></i></button>';}
function formHTML(p){
 if(!p)return '<p class="muted">Select a puppet to manage it.</p>';
 if(!canControl(p,actor)){
  return p.type==='pc'&&!p.owner?'<button class="primary wide" id="claim">Claim '+escape(p.name)+'</button>':'<p class="muted">This character is controlled by another player or the GM.</p>';
 }
 const gm=actor.role==='GM';
 const ownerOptions='<option value="">Unassigned</option>'+party.filter(q=>q.role==='PLAYER').map(q=>'<option value="'+escape(q.id)+'" '+(q.id===p.owner?'selected':'')+'>'+escape(q.name)+'</option>').join('')+(p.owner&&!party.some(q=>q.id===p.owner)?'<option value="'+escape(p.owner)+'" selected>Assigned (offline)</option>':'');
 return '<div class="detail-title"><strong>'+escape(p.name)+'</strong><span>'+ (p.visible?'On stage':'Off stage')+'</span></div><div class="button-grid"><button id="visibility" class="'+(p.visible?'':'primary')+'">'+(p.visible?'Hide':'Show')+'</button><button id="flip" aria-pressed="'+p.flip+'">Flip</button><button id="focus" '+(!p.visible?'disabled ':'')+'class="'+(state.focus===p.id?'primary':'')+'">'+(state.focus===p.id?'Clear focus':'Highlight')+'</button><button id="center">Center</button></div><div class="position"><div class="position-title">Screen position</div><div class="position-buttons"><button data-pos="18">Left</button><button data-pos="50">Middle</button><button data-pos="82">Right</button></div><label class="range">Horizontal <span id="xValue">'+Math.round(p.x)+'%</span><input id="posX" type="range" min="5" max="95" step="1" value="'+Math.round(p.x)+'"></label><label class="range">Height <span id="yValue">'+Math.round(p.y)+'%</span><input id="posY" type="range" min="0" max="45" step="1" value="'+Math.round(p.y)+'"></label></div><label class="range">Size <span id="sizeValue">'+Math.round(p.scale*100)+'%</span><input id="scale" type="range" min="55" max="135" value="'+Math.round(p.scale*100)+'" step="5"></label>'+ (gm?'<button id="edit" class="quiet wide">'+(editing?'Cancel editing':'Edit puppet')+'</button>'+(editing?'<form id="editForm" class="edit-form"><label>Name<input name="name" maxlength="40" required value="'+escape(p.name)+'"></label><label>Transparent image URL (HTTPS)<input name="image" type="url" maxlength="500" placeholder="Optional" value="'+escape(p.image)+'"></label>'+(p.type==='pc'?'<label>Assigned player<select name="owner">'+ownerOptions+'</select></label>':'')+'<button class="primary" type="submit">Save changes</button><button type="button" id="remove" class="danger">Remove puppet</button></form>':''):(p.type==='pc'?'<button class="quiet wide" id="release">Release character</button>':''));
}
function overlayHTML(){
 return '<div class="live-layer" aria-label="Roleplaying puppets">'+(state.active&&!localHidden?state.cast.filter(x=>x.visible).map(puppetHTML).join(''):'')+'</div>';
}
function stage(){
 // Legacy stage URLs are deliberately blank. Never recreate the blocking overlay.
 document.body.className='live-overlay';app.replaceChildren();OBR.modal.close(MODAL).catch(()=>{});
}
function demo(){
 document.body.className='demo-mode';
 const old=app.querySelector('.demo-panel');if(old)panelScroll=old.scrollTop;
 app.innerHTML='<div class="demo"><div id="demoMap" class="demo-map" aria-label="Simulated battlemap: drag to pan, drag a token to move it"><div id="world" class="demo-world"><div class="demo-grid"></div>'+demoTokens.map(t=>'<button class="demo-token" data-token="'+t.id+'" style="left:'+t.x+'%;top:'+t.y+'%" aria-label="Map token '+t.label+'">'+t.label+'</button>').join('')+'</div></div>'+overlayHTML()+'<header class="demo-toolbar"><div><strong>Skybluff Theatre</strong><small>Interactive map preview</small></div><div class="demo-actions"><select id="demoRole" aria-label="Preview role"><option value="GM" '+(actor.role==='GM'?'selected':'')+'>GM demo</option><option value="PLAYER" '+(actor.role==='PLAYER'?'selected':'')+'>Player demo</option></select><button id="controls">'+(controls?'Hide controls':'Show controls')+'</button><button id="resetView">Reset map view</button></div></header>'+(controls?'<aside class="demo-panel">'+panelContents()+'</aside>':'')+'<div class="demo-hint">Drag the map to pan · Drag tokens to move · Scroll to zoom<br>Preview only — inside Owlbear this layer is your real scene.</div></div>';
 bindControls(state.cast.find(x=>x.id===selected));
 $('#controls').addEventListener('click',()=>{controls=!controls;render();});
 $('#demoRole').addEventListener('change',e=>{actor={id:e.target.value==='GM'?'demo-gm':'demo-player',role:e.target.value,name:'Demo player'};editing=false;render();});
 const map=$('#demoMap'),world=$('#world');
 function paint(){world.style.transform='translate('+demoCamera.x+'px,'+demoCamera.y+'px) scale('+demoCamera.zoom+')';}
 paint();let gesture=null;
 map.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;const token=e.target.closest('[data-token]');const model=token?demoTokens.find(t=>t.id===token.dataset.token):null;
  gesture={pointer:e.pointerId,x:e.clientX,y:e.clientY,model,originX:model?model.x:demoCamera.x,originY:model?model.y:demoCamera.y};
  map.setPointerCapture?.(e.pointerId);e.preventDefault();
 });
 map.addEventListener('pointermove',e=>{
  if(!gesture||gesture.pointer!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(gesture.model){const rect=world.getBoundingClientRect();gesture.model.x=Math.max(2,Math.min(98,gesture.originX+dx/rect.width*100));gesture.model.y=Math.max(2,Math.min(98,gesture.originY+dy/rect.height*100));const node=map.querySelector('[data-token="'+gesture.model.id+'"]');node.style.left=gesture.model.x+'%';node.style.top=gesture.model.y+'%';}
  else {demoCamera.x=gesture.originX+dx;demoCamera.y=gesture.originY+dy;paint();}
 });
 map.addEventListener('pointerup',()=>gesture=null);map.addEventListener('pointercancel',()=>gesture=null);
 map.addEventListener('wheel',e=>{e.preventDefault();demoCamera.zoom=Math.max(.65,Math.min(2.5,demoCamera.zoom*Math.exp(-e.deltaY*.001)));paint();},{passive:false});
 $('#resetView').addEventListener('click',()=>{demoCamera={x:0,y:0,zoom:1};paint();});
 const next=$('.demo-panel');if(next)next.scrollTop=panelScroll;
}
function bindControls(p){
 $('#toggle')?.addEventListener('click',()=>command('active',!state.active));
 $('#join')?.addEventListener('click',()=>{if(embedded)OBR.broadcast.sendMessage(LOCAL_CHANNEL,{hidden:false},{destination:'LOCAL'}).catch(error);else{localHidden=false;render();}});
 $('#hideLocal')?.addEventListener('click',()=>{if(embedded)OBR.broadcast.sendMessage(LOCAL_CHANNEL,{hidden:true},{destination:'LOCAL'}).catch(error);else{localHidden=true;render();}});
 document.querySelectorAll('[data-select]').forEach(n=>n.addEventListener('click',()=>{selected=n.dataset.select;editing=false;render();}));
 $('#visibility')?.addEventListener('click',()=>update({visible:!p.visible}));
 $('#flip')?.addEventListener('click',()=>update({flip:!p.flip}));
 $('#focus')?.addEventListener('click',()=>send({type:'focus',id:selected}));
 $('#center')?.addEventListener('click',()=>update({x:50,y:5}));
 document.querySelectorAll('[data-pos]').forEach(n=>n.addEventListener('click',()=>update({x:Number(n.dataset.pos),y:5})));
 function range(id,label,field,css,multiplier=1,unit='%'){
  const n=$('#'+id);if(!n)return;
  n.addEventListener('input',e=>{const value=Number(e.target.value);$('#'+label).textContent=value+'%';const sprite=document.querySelector('[data-puppet="'+CSS.escape(selected)+'"]');if(sprite)sprite.style.setProperty(css,value*multiplier+unit);});
  n.addEventListener('change',e=>update({[field]:Number(e.target.value)*multiplier}));
 }
 range('posX','xValue','x','--x');range('posY','yValue','y','--y');range('scale','sizeValue','scale','--s',.01,'');
 $('#claim')?.addEventListener('click',()=>send({type:'claim',id:selected}));
 $('#release')?.addEventListener('click',()=>send({type:'release',id:selected}));
 $('#clear')?.addEventListener('click',()=>send({type:'clearFocus'}));
 $('#reset')?.addEventListener('click',()=>{if(confirm('Reset the cast and remove custom puppets?')){selected='adventurer';editing=false;send({type:'reset'});}});
 $('#edit')?.addEventListener('click',()=>{editing=!editing;render();});
 $('#editForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);editing=false;await update({name:f.get('name'),image:f.get('image')});if(p.type==='pc'&&f.get('owner')!==p.owner)send({type:'assign',id:selected,value:f.get('owner')});});
 $('#remove')?.addEventListener('click',()=>{if(confirm('Remove '+p.name+' from the cast?')){const id=selected;selected=state.cast.find(x=>x.id!==id)?.id;editing=false;send({type:'remove',id});}});
 $('#addForm')?.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);const id=crypto.randomUUID?.()||'p-'+Date.now();selected=id;editing=false;send({type:'add',id,kind:f.get('kind'),name:f.get('name'),image:f.get('image')});});
}
function render(){
 if(view==='background')return;
 if(view==='panel')panel();else if(view==='stage')stage();else demo();
}
async function initialize(){
 if(view==='background'){await background();return;}
 if(view==='stage'){stage();return;}
 actor={id:await OBR.player.getId(),role:await OBR.player.getRole(),name:await OBR.player.getName()};
 party=await OBR.party.getPlayers();
 OBR.room.onMetadataChange(onState);
 OBR.party.onChange(p=>{party=p;if(!editing)render();});
 state=parseState(await OBR.room.getMetadata());render();
}
if(embedded){OBR.onReady(()=>initialize().catch(error));setTimeout(()=>{if(!OBR.isReady)app.innerHTML='<div class="loading">Waiting for Owlbear Rodeo… Reopen this extension if it does not connect.</div>';},8000);}
else {try{const stored=JSON.parse(localStorage.getItem(DEMOKEY));state=stored?.v===1?stored:defaults();}catch{}if(!localStorage.getItem(DEMOKEY))state.active=true;party=[{id:'demo-player',role:'PLAYER',name:'Demo player'}];window.addEventListener('storage',e=>{if(e.key===DEMOKEY){state=e.newValue?JSON.parse(e.newValue):defaults();render();}});render();}
