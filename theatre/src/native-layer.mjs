/** Native, temporary scene artwork. No fullscreen iframe or modal is opened. */
export const MARK='dk.skybluff.theatre/native-puppet';
export const LOCAL_CHANNEL='dk.skybluff.theatre/local-visibility';
const finite=n=>Number.isFinite(n);
export function placement(p,asset,view){
 const pxPerWorldX=view.worldPerPixelX,pxPerWorldY=view.worldPerPixelY;
 const displayHeight=Math.min(view.height*.49*p.scale,view.width*.30*asset.height/asset.width);
 const screenX=view.width*p.x/100,screenY=view.height*(1-p.y/100)-displayHeight/2;
 const worldHeight=displayHeight*pxPerWorldY;
 const s=worldHeight/asset.height;
 return {position:{x:view.origin.x+screenX*pxPerWorldX,y:view.origin.y+screenY*pxPerWorldY},scale:{x:p.flip?-s:s,y:s}};
}
const BUILTIN_ART=[
 {file:'flazzle.webp',width:806,height:1200},
 {file:'sprite-1.webp',width:512,height:1024},
 {file:'suska.webp',width:1007,height:1200}
];
export function builtinAsset(p,base){
 const info=BUILTIN_ART[p.sprite]||BUILTIN_ART[1];
 return {url:new URL('puppets/'+info.file,base).href,width:info.width,height:info.height,mime:'image/webp'};
}
function mimeFor(url){const path=new URL(url).pathname.toLowerCase();return path.endsWith('.webp')?'image/webp':path.endsWith('.jpg')||path.endsWith('.jpeg')?'image/jpeg':path.endsWith('.gif')?'image/gif':'image/png';}
export async function resolveAsset(p,base){
 if(!p.image)return builtinAsset(p,base);
 // Owlbear's own image renderer needs a CORS-enabled URL and real pixel dimensions.
 return new Promise((resolve,reject)=>{
  let img=new Image();img.crossOrigin='anonymous';let timeout=setTimeout(()=>{img.onload=img.onerror=null;reject(new Error('Image did not load'));},6000);
  img.onload=()=>{clearTimeout(timeout);resolve({url:p.image,width:img.naturalWidth,height:img.naturalHeight,mime:mimeFor(p.image)});};
  img.onerror=()=>{clearTimeout(timeout);reject(new Error('Image URL must support cross-origin access'));};img.src=p.image;
 });
}
export function buildPuppet(buildImage,p,asset,view,focus){
 const geom=placement(p,asset,view),highlight=focus===p.id;
 return buildImage(asset,{dpi:view.dpi,offset:{x:asset.width/2,y:asset.height/2}})
  .name(p.name).metadata({[MARK]:p.id}).layer('POINTER').locked(true).disableHit(true).disableAutoZIndex(true)
  .zIndex(10000+(highlight?10:0)).position(geom.position).scale(geom.scale)
  .textItemType('LABEL').plainText(p.name).fontSize(28).fontWeight(highlight?700:500)
  .textFillColor(highlight?'#f5cb83':'#ffffff').textStrokeColor('#1b1721').textStrokeWidth(3).build();
}
const almost=(a,b)=>Math.abs(a-b)<.00001;
const sameGeom=(a,b)=>almost(a.position.x,b.position.x)&&almost(a.position.y,b.position.y)&&almost(a.scale.x,b.scale.x)&&almost(a.scale.y,b.scale.y);
export function createNativeLayer(obr,buildImage,{base,assetLoader=resolveAsset,interval=85,onError=console.error}){
 let state=null,hidden=false,ready=false,needsCleanup=true,disposed=false,running=false,dirty=false,timer=null,generation=0,dpi=150;
 const entries=new Map(),assets=new Map(),warned=new Set();
 const emitError=e=>{const message=String(e?.message||e);if(!warned.has(message)){warned.add(message);onError(e);}};
 function asset(p){
  const key=p.image||'sprite:'+p.sprite;
  if(!assets.has(key)){
   const pending=Promise.resolve().then(()=>assetLoader(p,base)).catch(e=>{emitError(new Error(p.name+': '+e.message+'; using sample sprite.'));return builtinAsset(p,base);});
   assets.set(key,pending);
  }
  return assets.get(key);
 }
 async function viewInfo(){
  // Sample the inverse camera transform; no need to change the user's camera.
  const [width,height,origin,diagonal]=await Promise.all([obr.viewport.getWidth(),obr.viewport.getHeight(),obr.viewport.inverseTransformPoint({x:0,y:0}),obr.viewport.inverseTransformPoint({x:1000,y:1000})]);
  const worldPerPixelX=(diagonal.x-origin.x)/1000,worldPerPixelY=(diagonal.y-origin.y)/1000;
  if(!finite(width)||!finite(height)||width<20||height<20||!finite(worldPerPixelX)||!finite(worldPerPixelY)||worldPerPixelX<=0||worldPerPixelY<=0)return null;
  return {width,height,origin,worldPerPixelX,worldPerPixelY,dpi};
 }
 async function sync(){
  const gen=generation;
  if(disposed||!ready)return;
  if(needsCleanup){
   // Clean only temporary items created by this extension, never room tokens/maps.
   const old=await obr.scene.local.getItems(i=>typeof i.metadata?.[MARK]==='string');
   if(gen!==generation)return;
   if(old.length)await obr.scene.local.deleteItems(old.map(i=>i.id));
   if(gen!==generation)return;
   entries.clear();dpi=Number(await obr.scene.grid.getDpi())||150;
   if(gen!==generation)return;needsCleanup=false;
  }
  const cast=state?.active&&!hidden?state.cast.filter(p=>p.visible):[];
  const ids=new Set(cast.map(p=>p.id));
  const remove=[...entries].filter(([id])=>!ids.has(id));
  if(remove.length){await obr.scene.local.deleteItems(remove.map(([,e])=>e.item.id));if(gen!==generation)return;for(const [id] of remove)entries.delete(id);}
  if(!cast.length||gen!==generation)return;
  const results=await Promise.all(cast.map(async p=>({p,asset:await asset(p)})));
  if(gen!==generation||!state?.active||hidden)return;
  const view=await viewInfo();
  if(!view||gen!==generation||!state?.active||hidden)return;
  const replaces=[],adds=[],updates=[];
  for(const {p,asset} of results){
   if(!state.cast.some(q=>q.id===p.id&&q.visible))continue;
   const geom=placement(p,asset,view);
   const signature=JSON.stringify([asset.url,p.name,state.focus===p.id,dpi]);
   const entry=entries.get(p.id);
   if(!entry||entry.signature!==signature){
    if(entry)replaces.push({key:p.id,id:entry.item.id});
    adds.push({key:p.id,signature,item:buildPuppet(buildImage,p,asset,view,state.focus)});
   }else if(!sameGeom(entry.item,geom))updates.push({entry,geom});
  }
  if(replaces.length){await obr.scene.local.deleteItems(replaces.map(e=>e.id));if(gen!==generation)return;for(const e of replaces)entries.delete(e.key);}
  if(adds.length){await obr.scene.local.addItems(adds.map(e=>e.item));if(gen!==generation)return;for(const e of adds)entries.set(e.key,e);}
  if(updates.length){
   const byId=new Map(updates.map(q=>[q.entry.item.id,q.geom]));
   await obr.scene.local.updateItems(updates.map(q=>q.entry.item),drafts=>{for(const d of drafts){const g=byId.get(d.id);d.position=g.position;d.scale=g.scale;}});
   if(gen!==generation)return;
   for(const {entry,geom} of updates)entry.item={...entry.item,...geom};
  }
 }
 function wake(){
  if(disposed)return;clearTimeout(timer);
  if(running){dirty=true;return;}running=true;dirty=false;
  sync().catch(emitError).finally(()=>{
   running=false;
   if(disposed)return;
   if(dirty)wake();
   else if(ready&&state?.active&&!hidden)timer=setTimeout(wake,interval);
  });
 }
 function setReady(next){ready=next;generation++;entries.clear();needsCleanup=true;wake();}
 const unsubscribe=obr.scene.onReadyChange(setReady);
 return {
  async init(){setReady(await obr.scene.isReady());},
  setState(next){if(state?.active!==next.active)hidden=false;state=next;wake();},
  setHidden(next){hidden=next;wake();},
  dispose(){disposed=true;clearTimeout(timer);unsubscribe?.();},
 };
}
