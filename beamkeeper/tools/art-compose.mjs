// Lays the wordmark over the staged scenes and writes every size Steamworks asks for.
import { readFileSync, writeFileSync } from 'fs';
const uri = (f, t = 'image/png') => `data:${t};base64,${readFileSync(f).toString('base64')}`;

// name, width, height, scene, scene position and zoom, wordmark [left%, top%, width%, align], file type
const SIZES = [
  ['header_capsule', 920, 430, 'wide', '50% 34%', 1.12, [5, 58, 62], 'png'],
  ['small_capsule', 462, 174, 'hero', '60% 30%', 1.15, [5, 26, 90], 'png', 'plain'],
  ['main_capsule', 1232, 706, 'wide', '50% 26%', 1.06, [5, 65, 54], 'png'],
  ['vertical_capsule', 748, 896, 'tall', '55% 24%', 1.15, [9, 69, 82], 'png'],
  ['library_capsule', 600, 900, 'tall', '55% 30%', 1, [8, 70, 84], 'png'],
  ['library_header', 920, 430, 'wide', '50% 34%', 1.12, [5, 58, 62], 'png'],
  ['library_hero', 3840, 1240, 'hero', '50% 50%', 1, null, 'png'],
  ['page_background', 1438, 810, 'wide', '50% 50%', 1, null, 'jpg', 'dim'],
  ['cover_16x9', 1920, 1080, 'wide', '50% 50%', 1, [5, 69, 50], 'jpg'],
];
const mark = (px, sub = true) => `<div class="m" style="font-size:${px}px"><b>BEAMKEEPER</b>${sub ? '<i></i>' : ''}</div>`;

export async function compose(b, at) {
  const fonts = readFileSync(at('src/ui/fonts.css'), 'utf8');
  const css = `${fonts} *{margin:0;box-sizing:border-box} body{overflow:hidden;background:transparent}
    .f{position:relative;overflow:hidden;background:#040a12}.s{position:absolute;inset:0;background-repeat:no-repeat;background-size:cover}
    .sky{position:absolute;inset:0;background:radial-gradient(60% 46% at 66% 12%,rgba(74,120,150,.5),transparent 70%),linear-gradient(180deg,rgba(38,70,98,.55),transparent 34%);mix-blend-mode:screen}
    .v{position:absolute;inset:0;background:linear-gradient(0deg,rgba(2,7,14,.88),transparent 46%)}
    .m{font-family:Cinzel;font-weight:700;letter-spacing:.045em;line-height:1;color:#fff3d6;white-space:nowrap;display:inline-block}
    .m b{display:block;font-weight:700;background:linear-gradient(180deg,#fffaf0 20%,#ffd890 62%,#e79a45);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 .03em .02em #000c) drop-shadow(0 0 .22em rgba(255,176,84,.6))}
    .m i{display:block;height:.045em;margin-top:.14em;background:linear-gradient(90deg,#ff4a3c,#ffb040,#5cff93,#45c4ff,#b07bff,transparent);box-shadow:0 0 .2em rgba(255,210,150,.5)}`;
  const p = await b.newPage({ viewport: { width: 1920, height: 1240 } });
  const scenes = Object.fromEntries(['wide', 'tall', 'hero'].map((n) => [n, uri(at(`release/art/${n}.png`))]));
  // width of the wordmark per pixel of font size, so it can be fitted exactly
  await p.setContent(`<style>${css}</style>${mark(100)}`); await p.evaluate(() => document.fonts.ready);
  const unit = (await p.locator('.m').boundingBox()).width / 100;
  for (const [name, w, h, scene, pos, zoom, logo, type, style] of SIZES) {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<style>${css}</style><div class="f" style="width:${w}px;height:${h}px"><div class="s" style="background-image:url(${scenes[scene]});background-position:${pos};transform:scale(${zoom})"></div><div class="sky"></div>
      ${logo ? '<div class="v"></div>' : ''}${style === 'plain' ? '<div class="v" style="background:rgba(3,9,18,.45)"></div>' : style === 'dim' ? '<div class="v" style="background:rgba(4,10,18,.55)"></div>' : ''}
      ${logo ? `<div style="position:absolute;left:${logo[0]}%;top:${logo[1]}%">${mark((w * logo[2]) / 100 / unit)}</div>` : ''}</div>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    await p.screenshot({ path: at(`steam/art/${name}_${w}x${h}.${type}`), type: type === 'jpg' ? 'jpeg' : 'png', ...(type === 'jpg' ? { quality: 88 } : {}) });
  }
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.setContent(`<style>${css}</style><div style="width:1280px;height:720px;display:grid;place-items:center">${mark(1180 / unit)}</div>`); await p.waitForTimeout(150);
  await p.screenshot({ path: at('steam/art/library_logo_1280x720.png'), omitBackground: true });

  // Icon: a lighthouse throwing one beam, drawn flat so it survives 16 pixels.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16385a"/><stop offset="1" stop-color="#050d18"/></linearGradient>
    <linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff6da"/><stop offset=".5" stop-color="#ffcf78"/><stop offset="1" stop-color="#ffb04a" stop-opacity=".1"/></linearGradient><clipPath id="c"><rect width="256" height="256" rx="52"/></clipPath></defs><g clip-path="url(#c)">
    <rect width="256" height="256" rx="52" fill="url(#s)"/><path d="M92 74 256 14V134L92 90Z" fill="url(#b)"/><path d="M0 74 72 76V88L0 104Z" fill="#ffcf78" opacity=".3"/>
    <path d="M58 104H106L120 222H44Z" fill="#fff1dc"/><path d="M55.6 124H108.4L111.7 152H52.3ZM48.8 181H115.2L118.5 209H45.5Z" fill="#e2472f"/>
    <rect x="48" y="96" width="68" height="11" rx="4" fill="#d9a441"/><rect x="62" y="66" width="40" height="31" fill="#fff8e2"/><path d="M54 68 82 38 110 68Z" fill="#e2472f"/>
    <path d="M0 214Q32 200 64 214T128 214T192 214T256 214V256H0Z" fill="#1c6f86"/></g></svg>`;
  writeFileSync(at('steam/icon.svg'), svg);
  const shot = async (px) => { await p.setViewportSize({ width: px, height: px }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${px}px;height:${px}px}body{background:transparent}</style>${svg}`); return p.screenshot({ omitBackground: true }); };
  const big = await shot(512); writeFileSync(at('steam/icon.png'), big);
  await p.setViewportSize({ width: 184, height: 184 }); await p.setContent(`<style>*{margin:0}svg{display:block;width:184px}body{background:#050d18}</style>${svg}`); await p.screenshot({ path: at('steam/art/community_icon_184x184.jpg'), type: 'jpeg', quality: 92 });
  // Windows .ico and macOS .icns are both just containers of PNGs.
  const sizes = [16, 24, 32, 48, 64, 128, 256], pngs = []; for (const s of sizes) pngs.push(await shot(s));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let off = head.length;
  sizes.forEach((s, i) => { const o = 6 + i * 16; head[o] = head[o + 1] = s % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(pngs[i].length, o + 8); head.writeUInt32LE(off, o + 12); off += pngs[i].length; });
  writeFileSync(at('steam/icon.ico'), Buffer.concat([head, ...pngs]));
  const chunk = (t, d) => { const h = Buffer.alloc(8); h.write(t, 0, 'ascii'); h.writeUInt32BE(d.length + 8, 4); return Buffer.concat([h, d]); };
  const body = Buffer.concat([chunk('ic07', pngs[5]), chunk('ic08', pngs[6]), chunk('ic09', big)]), ih = Buffer.alloc(8); ih.write('icns', 0, 'ascii'); ih.writeUInt32BE(body.length + 8, 4);
  writeFileSync(at('steam/icon.icns'), Buffer.concat([ih, body])); await p.close();
}
