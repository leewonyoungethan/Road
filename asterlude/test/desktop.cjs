// Drives the packaged game: save, quit, relaunch, Continue, and recovery from a broken save. usage: node test/desktop.cjs <path to executable>   (ERASES the saves of this machine; for CI and containers)
const {_electron}=require('playwright'),fs=require('fs');const X=process.argv[2],D=process.env.HOME+'/.config/Asterlude/saves/';
const open=()=>_electron.launch({executablePath:X,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'],env:{...process.env,NODE_OPTIONS:''}});
(async()=>{for(const f of fs.existsSync(D)?fs.readdirSync(D):[])fs.unlinkSync(D+f);
let a=await open(),p=await a.firstWindow();await p.waitForTimeout(3000);const st=()=>p.evaluate(()=>({btn:[...document.querySelectorAll('#center [data-act]')].map(e=>e.dataset.act),act:window.run?.S.act,dust:window.run?.S.dust,lang:app.set.lang}));
await p.evaluate(()=>{app.setting('lang','ko');app.start({seed:'DESK'});run.S.dust=37;run.S.act=3;app.save();app.saveMeta()});await p.waitForTimeout(500);await a.close();console.log('files',fs.readdirSync(D));
a=await open();p=await a.firstWindow();await p.waitForTimeout(3000);console.log('relaunch',JSON.stringify(await st()));await p.click('[data-act=continue]');await p.waitForTimeout(800);console.log('continued',JSON.stringify(await st()));await a.close();
fs.writeFileSync(D+'run.json','{"broken');a=await open();p=await a.firstWindow();await p.waitForTimeout(3000);console.log('after corruption',JSON.stringify(await st()));await a.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)})
