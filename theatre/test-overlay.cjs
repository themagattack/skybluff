const {JSDOM}=require('jsdom');const esbuild=require('esbuild');const fs=require('fs');const assert=require('node:assert/strict');
(async()=>{
 const {defaults,KEY}=await import('./src/state.mjs');
 const bundle=(await esbuild.build({entryPoints:['src/main.mjs'],bundle:true,write:false,plugins:[{name:'mock-owlbear',setup(b){b.onResolve({filter:/^@owlbear-rodeo\/sdk$/},()=>({path:'sdk',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export default window.mockOBR;',loader:'js'}));}}]})).outputFiles[0].text;
 const metadata={[KEY]:{...defaults(),active:true}};
 const html=fs.readFileSync('index.html','utf8');const opens=[];const closes=[];
 async function setup(view){
  const dom=new JSDOM(html,{url:'https://themagattack.github.io/skybluff/theatre/?view='+view,runScripts:'outside-only'});
  const w=dom.window;w.structuredClone=structuredClone;if(!w.CSS)w.CSS={escape:s=>s};const callbacks=[];
  w.mockOBR={isAvailable:true,isReady:true,onReady:fn=>fn(),player:{getId:async()=> 'gm',getRole:async()=> 'GM',getName:async()=> 'GM',getConnectionId:async()=> 'gm1'},party:{getPlayers:async()=>[],onChange:()=>{}},room:{getMetadata:async()=>metadata,onMetadataChange:f=>callbacks.push(f),setMetadata:async()=>{}},broadcast:{onMessage:()=>{},sendMessage:async()=>{}},modal:{open:async opts=>opens.push(opts),close:async id=>closes.push(id)},action:{setBadgeText:async()=>{},setHeight:async()=>{}}};
  w.eval(bundle);await new Promise(r=>setTimeout(r,25));return {dom,w,callbacks};
 }
 const bg=await setup('background');assert.equal(opens.length,1);assert.equal(opens[0].fullScreen,true);assert.equal(opens[0].disablePointerEvents,true);assert.equal(opens[0].hideBackdrop,true);assert.equal(opens[0].hidePaper,true);
 bg.callbacks[0]({[KEY]:{...defaults(),active:false}});await new Promise(r=>setTimeout(r,10));assert.equal(closes.length,1);
 const live=await setup('stage');assert.equal(live.w.document.body.className,'live-overlay');assert.equal(live.w.document.querySelectorAll('.puppet').length,2);assert.equal(live.w.document.querySelectorAll('button,input,select,.scrim,.topbar,.control-panel').length,0);
 const panel=await setup('panel');assert.ok(panel.w.document.querySelector('#posX'));assert.ok(panel.w.document.querySelector('#toggle'));assert.equal(panel.w.document.querySelectorAll('.puppet').length,0);
 for(const x of [bg,live,panel])x.dom.window.close();console.log('PASS: embedded SDK modal is transparent/passive; panel and overlay separated');
})().catch(e=>{console.error(e);process.exit(1)});
