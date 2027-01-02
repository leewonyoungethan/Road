// Stamps index.html with a content version, so browsers never mix a new build with cached old files.
// Run before every release: node tools/stamp.mjs
import fs from'fs';import path from'path';import{createHash}from'crypto';
const R=new URL('..',import.meta.url).pathname,walk=d=>fs.readdirSync(R+d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]).sort();
const css=fs.readFileSync(R+'style.css','utf8').replace(/url\((fonts\/\w+\.woff2)(\?v=\w+)?\)/g,'url($1)');let html=fs.readFileSync(R+'index.html','utf8');
const h=createHash('sha256').update(css).update(html.replace(/\?v=\w+/g,'').replace(/<script type="importmap">.*?<\/script>/,'').replace(/name="build" content="\w*"/,''));const src=walk('src');
for(const f of[...src,...walk('assets'),...walk('fonts'),...walk('vendor')])h.update(f).update(fs.readFileSync(R+f));const v=h.digest('hex').slice(0,10);
fs.writeFileSync(R+'style.css',css.replace(/url\((fonts\/\w+\.woff2)\)/g,`url($1?v=${v})`));
const im={three:'./vendor/three.module.min.js'};for(const f of src)im['./'+f]=`./${f}?v=${v}`;
html=html.replace(/<script type="importmap">.*?<\/script>/,`<script type="importmap">${JSON.stringify({imports:im})}</script>`).replace(/\.\/style\.css(\?v=\w+)?/,`./style.css?v=${v}`).replace(/src="\.\/src\/main\.js(\?v=\w+)?"/,`src="./src/main.js?v=${v}"`);
html=/name="build"/.test(html)?html.replace(/name="build" content="\w*"/,`name="build" content="${v}"`):html.replace('<meta name="viewport"',`<meta name="build" content="${v}">\n<meta name="viewport"`);fs.writeFileSync(R+'index.html',html);console.log(v);
