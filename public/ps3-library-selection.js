// Selection rules shared by all library controls and the final batch guard.
export const BATCH_MAX=24;
export const BATTLE_CATEGORY='Battle Maps';
export const BATTLE_SIZES=['Large','Small'];
const CATEGORY_ORDER=['Tutorial Worlds','Battle Maps','Tumble Maps','Glide Maps','Mini Game Lobbies'];
export const categoryName=world=>world.category||'Other Worlds';
export function orderedLibrary(worlds){
 const rank=w=>{const i=CATEGORY_ORDER.indexOf(categoryName(w));return i===-1?CATEGORY_ORDER.length:i;};
 // Stable grouping retains the existing chronological/tutorial and map order
 // within a category, including newly discovered R2 entries.
 return [...worlds].sort((a,b)=>rank(a)-rank(b)||categoryName(a).localeCompare(categoryName(b)));
}
export function filteredLibrary(worlds,category,query,battleSize){
 const q=String(query||'').toLowerCase();
 return orderedLibrary(worlds).filter(w=>(!category||categoryName(w)===category)&&
  (w.category!==BATTLE_CATEGORY||!w.size||w.size===battleSize)&&
  (w.name+' '+(w.description||'')).toLowerCase().includes(q));
}
export function selectWorld(selected,world,eligible=true,battleSize='Large'){
 if(!eligible||selected.has(world.id)||selected.size>=BATCH_MAX)return false;
 if(world.category===BATTLE_CATEGORY&&world.size&&world.size!==battleSize)return false;
 selected.set(world.id,world);return true;
}
export function switchBattleSize(selected,worlds,size,eligible=()=>true){
 if(!BATTLE_SIZES.includes(size))return {changed:false,removed:0};
 const next=new Map();let changed=false,removed=0;
 for(const w of selected.values()){
  if(w.category!==BATTLE_CATEGORY||!w.size||w.size===size){next.set(w.id,w);continue;}
  changed=true;
  const replacement=worlds.find(x=>x.category===BATTLE_CATEGORY&&x.battleMapId===w.battleMapId&&x.size===size&&eligible(x));
  if(replacement)next.set(replacement.id,replacement);else removed++;
 }
 if(changed){selected.clear();for(const [id,w] of next)selected.set(id,w);}
 return {changed,removed};
}
export function validBatch(worlds,battleSize){
 return worlds.length>=1&&worlds.length<=BATCH_MAX&&new Set(worlds.map(w=>w.id)).size===worlds.length&&worlds.every(w=>w.category!==BATTLE_CATEGORY||!w.size||w.size===battleSize);
}
