const {JSDOM}=require('jsdom');const fs=require('fs');const assert=require('node:assert/strict');
const dom=new JSDOM(fs.readFileSync('index.html','utf8'),{url:'https://themagattack.github.io/skybluff/theatre/',runScripts:'outside-only'});
const w=dom.window;w.structuredClone=structuredClone;if(!w.CSS)w.CSS={escape:s=>s};else if(!w.CSS.escape)w.CSS.escape=s=>s;
const css=w.document.createElement('style');css.textContent=fs.readFileSync('style.css','utf8');w.document.head.append(css);
w.eval(fs.readFileSync('bundle.js','utf8'));
const q=s=>w.document.querySelector(s),count=s=>w.document.querySelectorAll(s).length,click=s=>q(s).click(),change=(s,v)=>{q(s).value=v;q(s).dispatchEvent(new w.Event('change',{bubbles:true}));};
assert.equal(count('.puppet'),2);
assert.equal(w.getComputedStyle(q('.live-layer')).pointerEvents,'none');
assert.equal(w.getComputedStyle(q('.puppet')).pointerEvents,'none');
assert.equal(count('.live-layer button'),0);
click('[data-select="suska"]');click('#visibility');assert.equal(count('.puppet'),3);
click('#focus');assert.equal(count('[data-puppet="suska"].speaking'),1);
click('[data-pos="82"]');assert.equal(q('[data-puppet="suska"]').style.getPropertyValue('--x'),'82%');
change('#posY','20');assert.equal(q('[data-puppet="suska"]').style.getPropertyValue('--y'),'20%');
change('#demoRole','PLAYER');click('[data-select="adventurer"]');click('#claim');
assert.equal(count('#flip'),1);click('#flip');assert.equal(q('[data-puppet="adventurer"]').style.getPropertyValue('--f'),'-1');
click('[data-select="flazzle"]');assert.equal(count('#visibility'),0);
change('#demoRole','GM');
click('#hideLocal');assert.equal(count('.puppet'),0);click('#join');assert.equal(count('.puppet'),3);
click('#toggle');assert.equal(count('.puppet'),0);click('#toggle');assert.equal(count('.puppet'),3);
click('#controls');assert.equal(count('.demo-panel'),0);click('#controls');assert.equal(count('.demo-panel'),1);
// Simulated scene movement must not change puppet coordinates.
const x=q('[data-puppet="adventurer"]').style.getPropertyValue('--x');
function pointer(node,type,cx,cy){const e=new w.MouseEvent(type,{bubbles:true,clientX:cx,clientY:cy,button:0});Object.defineProperty(e,'pointerId',{value:1});node.dispatchEvent(e);}
pointer(q('#demoMap'),'pointerdown',10,10);pointer(q('#demoMap'),'pointermove',80,70);pointer(q('#demoMap'),'pointerup',80,70);
assert.match(q('#world').style.transform,/translate\(70px, *60px\)/);assert.equal(q('[data-puppet="adventurer"]').style.getPropertyValue('--x'),x);
q('#world').getBoundingClientRect=()=>({width:1000,height:800});
const token=q('[data-token="one"]');const previous=token.style.left;pointer(token,'pointerdown',10,10);pointer(q('#demoMap'),'pointermove',110,90);pointer(q('#demoMap'),'pointerup',110,90);assert.notEqual(token.style.left,previous);assert.equal(q('[data-puppet="adventurer"]').style.getPropertyValue('--x'),x);
console.log('PASS: passive layer, panel controls, simulated pan and token drag, player permissions');dom.window.close();
