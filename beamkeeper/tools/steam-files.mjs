// Writes the achievement sheet and its icons for Steamworks. node tools/steam-files.mjs
import { createRequire } from 'module';
import { mkdirSync, writeFileSync } from 'fs';
import { ACHIEVEMENTS } from '../src/sim/data.js';
import { icon } from '../src/ui/icons.js';
const { chromium } = createRequire(process.env.PW_FROM || '/opt/x.js')('playwright'), at = (p) => new URL('../' + p, import.meta.url).pathname;
const ICON = { first_dawn: 'star', kraken: 'hook', leviathan: 'wave', eye: 'eye', ship1: 'anchor', ship50: 'flag', level3: 'star', segs40: 'snow', chain8: 'turn', dps5k: 'flame', dps50k: 'star', flawless: 'shield', rich: 'coin', relic12: 'jar', noflare: 'moon', three: 'drop', kills1k: 'bird', kills20k: 'bird', endless20: 'moon', endless30: 'moon', tide5: 'wave', tide10: 'wave', allkeepers: 'heart', fulllog: 'compass' };
mkdirSync(at('steam/achievements'), { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 256, height: 256 } });
const rows = ['| API name | English | Description | 한국어 | 설명 |', '|---|---|---|---|---|'];
for (const [id, a] of Object.entries(ACHIEVEMENTS)) {
  rows.push(`| \`${id}\` | ${a.name[1]} | ${a.desc[1]} | ${a.name[0]} | ${a.desc[0]} |`);
  for (const on of [1, 0]) {
    await p.setContent(`<style>*{margin:0}body{width:256px;height:256px;display:grid;place-items:center;background:${on ? 'radial-gradient(circle at 50% 40%,#2c557a,#071422)' : 'radial-gradient(circle at 50% 40%,#2a2d30,#101214)'};color:${on ? '#ffcf78' : '#6d7276'}}svg{width:150px;height:150px;${on ? 'filter:drop-shadow(0 0 14px #ffb04a99)' : ''}}</style>${icon(ICON[id]) || icon('star')}`);
    await p.screenshot({ path: at(`steam/achievements/${id}${on ? '' : '_locked'}.jpg`), type: 'jpeg', quality: 90 });
  }
}
await b.close();
writeFileSync(at('steam/ACHIEVEMENTS.md'), `# Achievements (${Object.keys(ACHIEVEMENTS).length})\n\nEnter each row in Steamworks → Stats & Achievements. The API name must match exactly.\nIcons: \`achievements/<api name>.jpg\` and \`<api name>_locked.jpg\`.\n\n${rows.join('\n')}\n`);
