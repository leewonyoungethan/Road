import{Game}from'./game.js';import{Input}from'./input.js';import{Audio2}from'./audio.js';import{UI}from'./ui.js';
const q=new URLSearchParams(location.search),el=document.getElementById('gl'),hud=document.getElementById('hud');
const audio=new Audio2();let game,ui;
const input=new Input(hud,{key:(c,e)=>ui?.key(c,e),pad:b=>ui?.pad(b),unlock:()=>{if(game?.state==='hunt')game.pause(true)}});
const bootEl=document.getElementById('boot'),bar=bootEl.querySelector('i'),msg=bootEl.querySelector('p');
try{game=new Game(el,audio,input);ui=game.ui=new UI(game,hud);msg.textContent=game.t('loading');document.fonts?.load('40px Brush').catch(()=>{});
 await game.boot(k=>bar.style.width=k*100+'%');window.G=game;
 await game.menu();game.render(0,.016);ui.ready();let last=performance.now();const loop=n=>{const d=(n-last)/1000;last=n;try{game.frame(d)}catch(e){if(!window.__err){window.__err=e;console.error(e.stack||e)}}if(!window.STOP)requestAnimationFrame(loop)};window.LOOP=()=>{last=performance.now();requestAnimationFrame(loop)};if(!q.has('manual'))requestAnimationFrame(loop);window.READY=1;
 addEventListener('visibilitychange',()=>{if(document.hidden&&game.state==='hunt')game.pause(true)});

 // a tab left open picks up a new build by itself, but only from the menu
 const mine=document.querySelector('meta[name=build]')?.content;let chk=0;const fresh=async()=>{if(!mine||!location.protocol.startsWith('http')||game.state!=='menu'||Date.now()-chk<6e4)return;chk=Date.now();try{const t=await(await fetch('index.html',{cache:'no-store'})).text(),v=t.match(/name="build" content="(\w+)"/)?.[1];if(v&&v!==mine&&game.state==='menu'&&sessionStorage.mw_build!==v){sessionStorage.mw_build=v;location.reload()}}catch{}};fresh();setInterval(fresh,9e4);addEventListener('visibilitychange',()=>document.hidden||fresh());
}catch(e){console.error(e.stack||e);msg.textContent=(navigator.language||'').startsWith('ko')?'이 기기에서 3D 화면을 열 수 없습니다. 최신 크롬이나 엣지에서 하드웨어 가속을 켜고 다시 열어 주세요.':'Could not start 3D graphics. Please use a recent Chrome or Edge with hardware acceleration on.';bar.parentNode.style.display='none'}
