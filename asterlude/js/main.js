import { App } from './ui/app.js';
const fail = m => { document.body.insertAdjacentHTML('beforeend', `<div class="fatal"><h1>ASTERLUDE</h1><p>이 기기에서 그래픽(WebGL2)을 시작하지 못했어요. 그래픽 드라이버를 업데이트하거나 브라우저의 하드웨어 가속을 켜 주세요.</p><p>Could not start graphics (WebGL2). Please update your graphics driver or enable hardware acceleration.</p><small>${String(m).slice(0, 200).replace(/[<&]/g, '')}</small></div>`); };
try { window.app = new App(); window.app.boot(); } catch (e) { console.error(e); fail(e.message); }
