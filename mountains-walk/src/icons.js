// Menu art: rendered by tools/icons.mjs into assets/icons.
import{RELICS,BLADES,UPG}from'./data.js';
export const icon=(id,c='')=>`<img class="ic ${c}" src="assets/icons/${id}.webp" alt="" draggable="false">`;
export const preload=()=>{for(const i of new Set(['seed','flower','bud','rod','tassel',...RELICS.map(r=>r.id),...BLADES.map(b=>b.id),...UPG.map(u=>u.icon)]))new Image().src=`assets/icons/${i}.webp`};
