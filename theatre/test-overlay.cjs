const {JSDOM}=require('jsdom');const esbuild=require('esbuild');const fs=require('fs');const assert=require('node:assert/strict');
(async()=>{
 const {defaults,KEY}=await import('./src/state.mjs');
 const {builtinAsset}=await import('./src/native-layer.mjs');
 const base='https://themagattack.github.io/skybluff/theatre/';
 for(const [sprite,file,width,height] of [[0,'flazzle.webp',806,1200],[1,'sprite-1.webp',512,1024],[2,'suska.webp',1007,1200]]){const a=builtinAsset({sprite},base);assert.equal(a.url,base+'puppets/'+file);assert.equal(a.width,width);assert.equal(a.height,height);assert.ok(fs.existsSync('puppets/'+file));}
 const bundle=(await esbuild.build({entryPoints:['src/main.mjs'],bundle:true,write:false,plugins:[{name:'mock-owlbear',setup(b){b.onResolve({filter:/^@owlbear-rodeo\/sdk$/},()=>({path:'sdk',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export default window.mockOBR; export const buildImage=window.mockBuilder;',loader:'js'}));}}]})).outputFiles[0].text;
 const metadata={[KEY]:{...defaults(),active:true}};
 const html=fs.readFileSync('index.html','utf8');const opens=[];const closes=[];let counter=0;
 function buildImage(asset,grid){let obj={id:'mock-'+(++counter),type:'IMAGE',image:asset,grid};let builder=new Proxy({},{get(_,method){if(method==='build')return()=>obj;return value=>{obj[method]=value;return builder;};}});return builder;}
 async function setup(view){
  const dom=new JSDOM(html,{url:'https://themagattack.github.io/skybluff/theatre/?view='+view,runScripts:'outside-only'});
  const w=dom.window;w.structuredClone=structuredClone;if(!w.CSS)w.CSS={escape:s=>s};const callbacks=[];const items=new Map();const channels={};let cameraX=0;
  w.mockBuilder=buildImage;
  w.mockOBR={isAvailable:true,isReady:true,onReady:fn=>fn(),player:{getId:async()=> 'gm',getRole:async()=> 'GM',getName:async()=> 'GM',getConnectionId:async()=> 'gm1'},party:{getPlayers:async()=>[],onChange:()=>{}},room:{getMetadata:async()=>metadata,onMetadataChange:f=>callbacks.push(f),setMetadata:async()=>{}},broadcast:{onMessage:(c,f)=>channels[c]=f,sendMessage:async()=>{}},modal:{open:async opts=>opens.push(opts),close:async id=>closes.push(id)},action:{setBadgeText:async()=>{},setHeight:async()=>{}},notification:{show:async()=>{}},viewport:{getWidth:async()=>1200,getHeight:async()=>800,inverseTransformPoint:async p=>({x:p.x+cameraX,y:p.y})},scene:{isReady:async()=>true,onReadyChange:()=>()=>{},grid:{getDpi:async()=>150},local:{getItems:async f=>[...items.values()].filter(f),addItems:async arr=>arr.forEach(i=>items.set(i.id,i)),deleteItems:async ids=>ids.forEach(id=>items.delete(id)),updateItems:async(arr,update)=>{const a=structuredClone(arr);update(a);a.forEach(i=>items.set(i.id,i));}}}};
  w.eval(bundle);await new Promise(r=>setTimeout(r,50));return {dom,w,callbacks,items,channels,setCamera:x=>cameraX=x};
 }
 const bg=await setup('background');assert.equal(opens.length,0);assert.equal(closes.length,1);assert.equal(bg.items.size,2);
 for(const i of bg.items.values()){assert.equal(i.locked,true);assert.equal(i.disableHit,true);assert.equal(i.layer,'POINTER');assert.match(i.image.url,/puppets\/(flazzle|sprite-1)\.webp$/);}
 assert.ok([...bg.items.values()].some(i=>i.name==='Flazzle'&&i.image.url.endsWith('/flazzle.webp')));
 const id=[...bg.items.keys()][0],oldX=bg.items.get(id).position.x;bg.setCamera(180);await new Promise(r=>setTimeout(r,140));assert.equal(bg.items.get(id).position.x,oldX+180);
 bg.channels['dk.skybluff.theatre/local-visibility']({connectionId:'gm1',data:{hidden:true}});await new Promise(r=>setTimeout(r,30));assert.equal(bg.items.size,0);
 bg.channels['dk.skybluff.theatre/local-visibility']({connectionId:'gm1',data:{hidden:false}});await new Promise(r=>setTimeout(r,30));assert.equal(bg.items.size,2);
 bg.callbacks[0]({[KEY]:{...defaults(),active:false}});await new Promise(r=>setTimeout(r,30));assert.equal(bg.items.size,0);
 const oldStage=await setup('stage');assert.equal(oldStage.w.document.querySelectorAll('.puppet').length,0);assert.equal(closes.length,2);
 const panel=await setup('panel');assert.ok(panel.w.document.querySelector('#posX'));assert.ok(panel.w.document.querySelector('#toggle'));assert.equal(panel.w.document.querySelectorAll('.puppet').length,0);
 for(const x of [bg,oldStage,panel]){x.w.dispatchEvent(new x.w.Event('pagehide'));x.dom.window.close();}console.log('PASS: native temporary puppets, pointer hit disabled, camera tracking, show/hide, legacy modal cleanup, action panel intact');
})().catch(e=>{console.error(e);process.exit(1)});
