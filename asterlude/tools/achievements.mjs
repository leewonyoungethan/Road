// node tools/achievements.mjs → store/achievements.csv, ready to copy into Steamworks
import { writeFileSync } from 'node:fs'; import { ACH } from '../js/ui/save.js';
const q = s => `"${s.replace(/"/g, '""')}"`; writeFileSync(new URL('../store/achievements.csv', import.meta.url), '\ufeffAPI name,Korean name,Korean description,English name,English description\n' + ACH.map(a => ['ACH_' + a.id.toUpperCase(), a.name[0], a.desc[0], a.name[1], a.desc[1]].map(q).join(',')).join('\n') + '\n');
