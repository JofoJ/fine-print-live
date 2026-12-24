// How long each class takes to clear four monsters, and to be downed by four that cannot be,
// with the bot at the keys: node scripts/balance.mjs [class,class|all] [level,level] [seeds] [gear,gear]
// The bot dodges well and plans badly, so read it as one class against another.

const R=new URL('../src/game/', import.meta.url).href;
const {createSim}=await import(R+'sim.js');
const {CLASSES}=await import(R+'content/index.js');
const {STEP}=await import(R+'../core/clock.js').catch(()=>({STEP:1/60}));
const {sheetAtLevel,allocateStats,usesForLevel}=await import(R+'sheet.js');
const {signedSheet}=await import(R+'careers.js');
const {changeSheet}=await import(R+'contestants.js');
const [which='all',lv='9,15',seeds='3',gear='']=process.argv.slice(2);
const all=Object.values(CLASSES).filter(c=>c.live).map(c=>c.id);
const list=which==='all'?all:which.split(',');
const plain=process.env.PLAIN;
function make(cls,level,seed,mode){
  const sim=createSim({seed:'b'+seed,fixture:true,sandbox:false,ai:true,monsters:4,contestant:{name:'B',race:'human',look:{body:1,color:1},cls,level,gear:gear?gear.split(','):[]}});
  const me=sim.game.contestants[0]; const {body}=me;
  const c=CLASSES[cls]; const total=me.sheet.statPoints ?? 0;
  const [a,b=a]=Object.entries(c.stats).sort((x,y)=>y[1]-x[1]).map(x=>x[0]); let pts={};
  const third=Math.floor(total/3); pts[a]=third+(total-3*third); pts[b]=(pts[b]??0)+third; pts.grit=(pts.grit??0)+third;
  let sheet=me.sheet; if(total) sheet=allocateStats(sheet,pts);
  const skills={...sheet.skills}; for(const id of Object.keys(skills)) skills[id]=Math.max(skills[id]??0,usesForLevel(Math.ceil(level/3)));
  sheet={...sheet,skills};
  changeSheet(body.ctx,me,sheet);
  body.hp=body.maxHp; body.mp=body.maxMp; body.stamina=body.maxStamina;
  const f= mode==='alive'?1000: plain?1: level<=9?5:9;
  for(const e of sim.enemies?.enemies.values() ?? sim.floor.enemies.enemies.values()){ e.maxHp=Math.round(e.maxHp*f*(0.8+0.057*seed)); e.hp=e.maxHp; if(mode==='alive') e.damage*=level<=9?2.5:3.5; /* As deeper ones hit, so that they matter more than a slow heal. */ }
  return {sim,me,body};
}
const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
export function run(cls,level,seed,mode){
  const {sim,me,body}=make(cls,level,seed,mode); const casts={}; sim.game.events.on('skillCast',({skillId})=>casts[skillId]=(casts[skillId]??0)+1);
  const ens=()=>[...(sim.enemies??sim.floor.enemies).enemies.values()].filter(e=>e.alive);
  let t=0; const cap=mode==='alive'?240:90;
  while(t<cap){ sim.game.step(); t+=1/60;
    if(mode==='kill'){ if(body.hp<body.maxHp*.35&&body.alive) body.hp=body.maxHp*.35; if(!ens().length) break; if(!body.alive){t=cap;break;} }
    else { if(!body.alive) break; }
  }
  return {t,casts,loadout:me.sheet.loadout};
}
for(const level of lv.split(',').map(Number)){
  const rows=[];
  for(const cls of list){ const o={cls};
    for(const mode of ['kill','alive']){ if(plain&&mode==='alive') continue; const ts=[]; let casts; for(let s=0;s<+seeds;s++){ const r=run(cls,level,s,mode); ts.push(r.t); if(mode==='kill'&&!s) o.casts=r; } o[mode]=ts.reduce((a,b)=>a+b)/ts.length; }
    rows.push(o); }
  const mk=med(rows.map(r=>r.kill)), ma=med(rows.map(r=>r.alive??0));
  console.log(`-- level ${level}: middle kill ${mk.toFixed(1)} alive ${ma.toFixed(1)}`);
  rows.sort((a,b)=>a.kill-b.kill);
  for(const r of rows) console.log(r.cls.padEnd(17),r.kill.toFixed(1).padStart(5),(100*r.kill/mk).toFixed(0).padStart(4)+'%',(r.alive??0).toFixed(1).padStart(6),(100*(r.alive??0)/ma).toFixed(0).padStart(4)+'%', r.casts.loadout.map(id=>id?`${id}:${r.casts.casts[id]??0}`:'-').join(' '));
}
