// Copies the web game from ../loop into www/ for the Android app.
// - swaps the Google Fonts link for the bundled title font (works offline)
// - drops the service worker and web manifest (not needed inside the app)
import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from "node:fs";
const src = new URL("../../loop/", import.meta.url), out = new URL("../www/", import.meta.url);
rmSync(out, {recursive: true, force: true});
mkdirSync(out, {recursive: true});
for (const f of ["icon.svg", "icon-192.png", "icon-512.png"]) cpSync(new URL(f, src), new URL(f, out));
cpSync(new URL("../fonts/", import.meta.url), new URL("fonts/", out), {recursive: true});
let html = readFileSync(new URL("index.html", src), "utf8");
const swap = (a, b) => { if (!html.includes(a)) throw new Error("build-www: not found: " + a.slice(0, 60)); html = html.replace(a, b); };
swap(/<link rel="preconnect" href="https:\/\/fonts.googleapis.com">\n<link href="https:\/\/fonts.googleapis.com[^>]*>/.exec(html)?.[0] ?? "<<missing font link>>",
  '<link rel="stylesheet" href="fonts/black-han-sans.css">');
swap('<link rel="manifest" href="manifest.webmanifest">\n', "");
html = html.replace(/if\("serviceWorker" in navigator[^\n]*\n/, "");
html = html.replace("<html lang=\"ko\">", "<html lang=\"ko\" class=\"app\">");
writeFileSync(new URL("index.html", out), html);
console.log("www ready");
