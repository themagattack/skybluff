export const KEY='dk.skybluff.theatre/state';
export const CHANNEL='dk.skybluff.theatre/command';
export const MODAL='dk.skybluff.theatre/stage';
export const BACKDROPS={tavern:'The Tipsy Squire',night:'The Tipsy Squire · Night',map:'Current battlemap'};
const base=(id,name,type,sprite,x,visible=true)=>({id,name,type,sprite,image:'',owner:'',x,y:5,scale:1,flip:false,visible});
export function defaults(){return {v:1,active:false,revision:0,backdrop:'tavern',focus:'',cast:[base('flazzle','Flazzle','npc',0,72),base('adventurer','Adventurer','pc',1,32),base('suska','Suska','npc',2,52,false)]};}
export function parseState(meta){const s=meta?.[KEY];return s?.v===1&&Array.isArray(s.cast)?s:defaults();}
export function canControl(p,actor){return !!p&&(actor.role==='GM'||(p.type==='pc'&&p.owner===actor.id));}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function safeImage(v){try{const u=new URL(String(v));return u.protocol==='https:'&&u.href.length<=500?u.href:'';}catch{return '';}}
export function reduce(state,cmd,actor){
 if(!cmd||typeof cmd!=='object'||!actor?.id)return state;
 const gm=actor.role==='GM';
 const s=structuredClone(state);const p=s.cast.find(p=>p.id===cmd.id);let changed=true;
 switch(cmd.type){
 case 'active': if(!gm||typeof cmd.value!=='boolean')return state;s.active=cmd.value;break;
 case 'backdrop':if(!gm||!Object.hasOwn(BACKDROPS,cmd.value))return state;s.backdrop=cmd.value;break;
 case 'claim':if(!p||p.type!=='pc'||p.owner&&p.owner!==actor.id)return state;p.owner=actor.id;break;
 case 'release':if(!p||p.type!=='pc'||!canControl(p,actor))return state;p.owner='';break;
 case 'assign':if(!gm||!p||p.type!=='pc'||typeof cmd.value!=='string'||cmd.value.length>150)return state;p.owner=cmd.value;break;
 case 'update':{
  if(!canControl(p,actor)||!cmd.patch||typeof cmd.patch!=='object')return state;
  const a=cmd.patch;
  if(typeof a.visible==='boolean')p.visible=a.visible;
  if(typeof a.flip==='boolean')p.flip=a.flip;
  if(Number.isFinite(a.x))p.x=clamp(a.x,5,95);
  if(Number.isFinite(a.y))p.y=clamp(a.y,0,45);
  if(Number.isFinite(a.scale))p.scale=clamp(a.scale,.55,1.35);
  if(gm&&typeof a.name==='string'&&a.name.trim())p.name=a.name.trim().slice(0,40);
  if(gm&&typeof a.image==='string'&&(a.image===''||safeImage(a.image)))p.image=safeImage(a.image);
  if(!p.visible&&s.focus===p.id)s.focus='';break;
 }
 case 'focus':if(!canControl(p,actor)||!p.visible)return state;s.focus=s.focus===p.id?'':p.id;break;
 case 'clearFocus':if(!gm)return state;s.focus='';break;
 case 'add':{
  if(!gm||s.cast.length>=15||!['pc','npc'].includes(cmd.kind)||typeof cmd.name!=='string'||!cmd.name.trim()||typeof cmd.id!=='string'||!/^[a-zA-Z0-9-]{1,60}$/.test(cmd.id)||s.cast.some(p=>p.id===cmd.id))return state;
  const q=base(cmd.id,cmd.name.trim().slice(0,40),cmd.kind,1,50,false);q.image=safeImage(cmd.image);s.cast.push(q);break;
 }
 case 'remove':if(!gm||!p)return state;s.cast=s.cast.filter(q=>q.id!==p.id);if(s.focus===p.id)s.focus='';break;
 case 'reset':if(!gm)return state;Object.assign(s,defaults(),{active:s.active,revision:s.revision});break;
 default:changed=false;
 }
 if(!changed)return state;s.revision=(state.revision||0)+1;return s;
}
