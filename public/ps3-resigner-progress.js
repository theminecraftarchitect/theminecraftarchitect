// Facts adapted from the Minecraft Wiki's DidYouKnow/facts module.
// https://minecraft.wiki/w/Module:DidYouKnow/facts
// Kept locally so trivia does not send save-processing visitors to a third-party
// service or depend on the Wiki being accessible during a conversion.
export const FACTS=Object.freeze([
 'The earliest name for Minecraft was Cave Game.',
 'The original grass and stone textures came from an unfinished project called RubyDung.',
 'C418 uses a Steve-style player skin with a jukebox for a head.',
 'Artists have left credits and signatures in unused regions of some Minecraft textures.',
 'Music disc 11 lasts 71.111 seconds and produces a comparator signal strength of 11.',
 'A spectrogram of the fourteenth cave ambience sound reveals the face of a creeper.',
 'On Legacy Console Edition, picking up and replacing a damaged anvil restored its durability.',
 'Early Java versions allowed players to use fire as an ingredient for chainmail armor.',
 'A mistake while modeling a pig inspired the creeper’s appearance.',
 'Much of the Crimson Forest’s atmospheric audio was recorded with balloons.',
 'Ghast voices were made by modifying recordings of C418’s sleepy cat.',
 'In Java Edition, the title screen has a one-in-10,000 chance of spelling the game “Minceraft.”',
 'Before Minecraft had a dedicated bug tracker, players reported issues on the wiki.',
 'The End biome originally went by the name Sky.',
 'A naturally generated End portal has a one-in-a-trillion chance of arriving fully activated.',
 'Some hidden rooms in woodland mansions contain a whole diamond block.',
 'The opening three songs on Minecraft – Volume Alpha flow into one another.',
 'Leather armor can be dyed in more than 12 million different ways.',
 'The game has 2 to the power of 64 possible world seeds.',
 'Rabbits can be bred using dandelions instead of carrots.',
 'Villagers were silent for nearly two years before their voices arrived in Java Edition 1.6.1.',
 'Minecraft received cake after winning the 2010 Indie of the Year awards.',
 'The first iron sword artwork was reused from Notch’s unfinished Legend of the Chambered game.',
 'The Nether’s original biome name was Hell.',
 'In early versions of Java Edition, the sun and moon traveled from north to south.',
 'Minecart sounds are grouped under the Friendly Creatures audio category.',
 'Beetroot doubles as an ingredient for making red dye.',
 'A block of cobblestone takes a little longer to break than ordinary stone.',
 'The tall obsidian pillars in the End extend below the island to Y=0.',
 'Many in-game paintings are pixel-art versions of work by Kristoffer Zetterstrand.',
 'The first Minecraft version took just six days to create.',
 'Fishing takes longer when the bobber has no clear view of the sky.',
 'The Nexus and The Slip were both proposed names for the Nether.',
 'In an early Java version, endermen dropped diamonds.',
 'Zombies once dropped feathers, before rotten flesh existed.',
 'An early Alpha version let players generate Nether portals by pressing F4.',
 'Crying obsidian was originally intended to set spawn points; beds took over that role.',
 'Leather is the only horse armor material with a crafting recipe.',
 'An ender chest’s contents belong to the player’s data rather than to the individual chest.',
 'Buried treasure chests generate facing east.',
 'Early water and lava could spread without a distance limit.',
 'Endermen had green eyes before their official introduction.',
 'During Classic, the block now known as wool was called cloth.',
 'TNT could be ignited simply by punching it before Java Beta 1.7.',
 'The piston was inspired by a mod created by Hippoplatimus.',
 'In the 2014 April Fools event, player skins temporarily resembled villagers.'
]);

export const FACT_INTERVAL_MS=10000;

// Shuffle each pass; avoid showing the same fact at the boundary between passes.
export function createFactCycle(facts=FACTS,rng=Math.random){
 let remaining=[],last;
 return ()=>{
  if(!remaining.length){
   remaining=[...facts];
   for(let i=remaining.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[remaining[i],remaining[j]]=[remaining[j],remaining[i]];}
   if(remaining.length>1&&remaining[remaining.length-1]===last){
    [remaining[0],remaining[remaining.length-1]]=[remaining[remaining.length-1],remaining[0]];
   }
  }
  return last=remaining.pop();
 };
}

export function waitState(start,duration,now){
 const elapsed=Math.max(0,Math.min(duration,now-start));
 return {elapsed,remainingSeconds:Math.ceil((duration-elapsed)/1000),done:elapsed>=duration};
}

// A completed-world count is exact. The second track is indeterminate for
// unavailable server-side progress and determinate only for real client waits.
export function createProgressDisplay($,{now=()=>performance.now(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),setTimer=setInterval,clearTimer=clearInterval,nextFact=createFactCycle()}={}){
 let factTimer=null;
 const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
 function update(completed,total){
  const bar=$('batchProgress');
  bar.max=total;bar.value=completed;
  text('batchProgressLabel',`${completed} of ${total} ${total===1?'world':'worlds'} completed`);
  text('batchPercent',Math.round(100*completed/total)+'%');
 }
 function activity(label){
  const bar=$('stageProgress');
  $('stageProgressWrap').hidden=false;
  bar.removeAttribute('value');
  bar.max=1;
  text('stageProgressLabel',label);
 }
 async function wait(duration,label,statusForRemaining){
  const bar=$('stageProgress'),start=now();
  $('stageProgressWrap').hidden=false;
  bar.max=duration;bar.value=0;
  for(;;){
   const state=waitState(start,duration,now());bar.value=state.elapsed;
   const remaining=state.remainingSeconds;
   text('stageProgressLabel',remaining?`${label} · ${remaining}s remaining`:`${label} · complete`);
   if(statusForRemaining&&remaining)text('status',statusForRemaining(remaining));
   if(state.done)break;
   await sleep(Math.min(150,duration-state.elapsed));
  }
 }
 function stop(){
  if(factTimer!==null){clearTimer(factTimer);factTimer=null;}
  $('stageProgressWrap').hidden=true;$('didYouKnow').hidden=true;
 }
 function start(completed,total){
  stop();$('progressPanel').hidden=false;update(completed,total);
  const showFact=()=>text('didYouKnowText',nextFact()||'');
  showFact();$('didYouKnow').hidden=false;
  factTimer=setTimer(showFact,FACT_INTERVAL_MS);
 }
 function reset(){stop();$('progressPanel').hidden=true;}
 return {start,update,activity,wait,stop,reset};
}
