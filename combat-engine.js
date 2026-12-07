/* Replicator Command guided combat engine.
 * Rule basis: Space Empires Master Rule Book 1.3, §§5.1–5.9, 5.11, 29.4r–29.6r;
 * Master Scenario Book Vol. 1, §§7.11.2r–7.11.4r.
 * Browser global + CommonJS export so the same rules can be unit-tested in Node.
 */
(function(root){
  "use strict";
  const CLASSES = ["A","B","C","D","E"];
  const SPECIALS = new Set(["normal","fighter","raider","cloaked","boarding","base","shipyard","carrier","scan","pd","sweeper","flagship","scoutpd"]);
  const num = (v, fallback=0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  const clampTech = (v, hull) => Math.max(0, Math.min(num(v), num(hull)));

  function parseFleet(text, side){
    const ships=[];
    const lines=String(text||"").split(/\r?\n/).map(x=>x.trim()).filter(x=>x && !x.startsWith("#"));
    for(let lineNo=0;lineNo<lines.length;lineNo++){
      const p=lines[lineNo].split("|").map(x=>x.trim());
      if(p.length<9) throw new Error(`${side} line ${lineNo+1}: expected at least 9 pipe-separated fields.`);
      const [name,countRaw,classRaw,attackRaw,defenceRaw,hullRaw,atkTechRaw,defTechRaw,tacticsRaw,damageRaw,specialRaw,fighterAttackRaw]=p;
      const count=num(countRaw,NaN), attack=num(attackRaw,NaN), defence=num(defenceRaw,NaN), hull=num(hullRaw,NaN), atkTech=num(atkTechRaw,NaN), defTech=num(defTechRaw,NaN), tactics=num(tacticsRaw,NaN);
      const weaponClass=String(classRaw||"").toUpperCase();
      const special=String(specialRaw||"normal").toLowerCase();
      if(!name) throw new Error(`${side} line ${lineNo+1}: ship/group name is required.`);
      if(!Number.isInteger(count)||count<1||count>100) throw new Error(`${side} line ${lineNo+1}: count must be an integer from 1 to 100.`);
      if(!CLASSES.includes(weaponClass)) throw new Error(`${side} line ${lineNo+1}: weapon class must be A, B, C, D or E.`);
      if(![attack,defence,hull,atkTech,defTech,tactics].every(Number.isFinite)||attack<0||defence<0||hull<1||atkTech<0||defTech<0||tactics<0) throw new Error(`${side} line ${lineNo+1}: statistics must be non-negative and Hull Size must be at least 1.`);
      if(!SPECIALS.has(special)) throw new Error(`${side} line ${lineNo+1}: unknown special type '${special}'.`);
      const damageCapacity=damageRaw===""||damageRaw===undefined?hull:num(damageRaw,NaN);
      const attackVsFighters=fighterAttackRaw===""||fighterAttackRaw===undefined?NaN:num(fighterAttackRaw,NaN);
      if(!Number.isFinite(damageCapacity)||damageCapacity<1) throw new Error(`${side} line ${lineNo+1}: damage capacity must be at least 1.`);
      if(special==="scoutpd"&&(!Number.isFinite(attackVsFighters)||attackVsFighters<0)) throw new Error(`${side} line ${lineNo+1}: Scout PD units need an Attack vs Fighters value in the final field.`);
      for(let i=1;i<=count;i++){
        ships.push({id:`${side}-${lineNo}-${i}`,side,group:name,name:count===1?name:`${name} ${i}`,weaponClass,attack,attackVsFighters,defence,hullSize:hull,attackTech:atkTech,defenceTech:defTech,tactics,damageCapacity,special,damage:0,alive:true,fired:false,screened:false});
      }
    }
    return ships;
  }

  function createBattle({replicators,human,attacker="human",terrain="normal",screenedHuman=[],rp=0,pdImproved=false,noScreening=false}){
    if(!["human","replicators"].includes(attacker)) throw new Error("Attacker must be human or replicators.");
    if(!["normal","asteroids","nebula"].includes(terrain)) throw new Error("Terrain must be normal, asteroids or nebula.");
    const rep=parseFleet(replicators,"replicators"), hum=parseFleet(human,"human");
    if(!rep.length||!hum.length) throw new Error("Enter at least one combat-capable unit for each side.");
    return {ships:[...rep,...hum],attacker,defender:attacker==="human"?"replicators":"human",terrain,noScreening:!!noScreening,round:0,started:false,finished:false,screenedHuman:Array.isArray(screenedHuman)?screenedHuman:[],fleetBonusSide:null,fleetBonus:0,actions:[],currentAction:null,pdImproved:!!pdImproved,rp:num(rp),repHullAtStart:0,humanHullAtStart:0};
  }

  function alive(battle, side){return battle.ships.filter(s=>s.alive&&(!side||s.side===side));}
  function isCombatUnit(s){return s.alive;}
  function countShips(battle,side,excludeBases=false){return alive(battle,side).filter(s=>!excludeBases||!['base','shipyard'].includes(s.special)).length;}
  function hullPoints(battle,side){return alive(battle,side).reduce((n,s)=>n+(s.special==="base"&&side==="human"?6:s.hullSize),0);}
  function applyScreening(battle, names){
    const repCount=countShips(battle,"replicators"),humanCount=countShips(battle,"human");
    const selected=new Set((names||[]).map(x=>String(x).trim().toLowerCase()).filter(Boolean));
    if(battle.noScreening&&selected.size) throw new Error("Screening is not allowed against a Doomsday Machine or Space Amoeba.");
    const human=alive(battle,"human");
    const matches=human.filter(s=>selected.has(s.group.toLowerCase())||selected.has(s.name.toLowerCase()));
    const unique=new Set(matches.map(s=>s.group.toLowerCase()));
    if(matches.length>Math.max(0,humanCount-repCount)) throw new Error(`Human screening exceeds the allowed difference of ${Math.max(0,humanCount-repCount)} ship(s).`);
    battle.ships.forEach(s=>{s.screened=s.side==="human"&&matches.includes(s);});
    battle.screenedHuman=matches.map(s=>s.id);
    return {humanCount,repCount,screened:matches.map(s=>s.name),maximum:battle.noScreening?0:Math.max(0,humanCount-repCount)};
  }
  function startRound(battle, screenedNames=[]){
    if(battle.finished) throw new Error("This battle has already ended.");
    if(battle.started && battle.currentAction && !battle.currentAction.completed) throw new Error("Complete the current firing action before starting another round.");
    const screening=applyScreening(battle,screenedNames);
    battle.round+=1;battle.started=true;battle.currentAction=null;
    battle.ships.forEach(s=>{s.fired=false;});
    const rep=alive(battle,"replicators").filter(s=>!s.screened).length;
    const hum=alive(battle,"human").filter(s=>!s.screened).length;
    battle.fleetBonusSide=rep>=2*hum&&rep>0?"replicators":hum>=2*rep&&hum>0?"human":null;
    battle.fleetBonus=battle.fleetBonusSide?1:0;
    battle.repHullAtStart=hullPoints(battle,"replicators");
    battle.humanHullAtStart=hullPoints(battle,"human");
    return {round:battle.round,screening,repUnscreeened:rep,humanUnscreened:hum,fleetBonusSide:battle.fleetBonusSide,fleetBonus:battle.fleetBonus};
  }
  function effectiveClass(ship,battle,target){
    if(battle.terrain!=="normal" && ship.special!=="boarding") return "E";
    if(ship.side==="replicators"&&ship.special==="pd") return target?.special==="fighter"?"A":"E";
    if(ship.side==="replicators"&&ship.special==="scan") return ["raider","cloaked"].includes(target?.special)?"C":"E";
    if(ship.side==="human"&&ship.special==="cloaked") return "A";
    if(ship.side==="human"&&ship.special==="raider") return "D";
    if(ship.side==="human"&&ship.special==="scoutpd") return target?.special==="fighter"?"A":"E";
    return ship.weaponClass;
  }
  function attackProfile(ship,target,battle){
    let attack=ship.attack,attackTech=ship.attackTech,weaponClass=effectiveClass(ship,battle,target);
    if(ship.side==="replicators"){
      attackTech=0; // Replicator ships have no Attack technology unless a rule specifically says otherwise.
      if(ship.special==="pd") attack=target.special==="fighter"?(battle.pdImproved?7:6):1;
      if(ship.special==="scan") attack=["raider","cloaked"].includes(target.special)?6:1;
      if(ship.special==="flagship") {attack=Math.max(1,battle.rp);}
    }else if(ship.special==="cloaked"&&battle.terrain!=="nebula"&&battle.round===1){
      attack+=1; // §17.1.3: cloaked Raiders gain +1 Attack Strength in the first firing round.
    }else if(ship.special==="scoutpd"&&target.special==="fighter"){
      attack=ship.attackVsFighters; // §16.3.1–16.3.2: entered PD Attack Strength before Attack Tech.
    }
    let defenceTech=target.defenceTech;
    let targetDefence=target.defence;
    if(target.side==="replicators"&&target.special==="flagship") targetDefence=1+Math.floor(battle.rp/5);
    if(battle.terrain==="asteroids") attackTech=0;
    if(battle.terrain==="nebula") defenceTech=0;
    attackTech=clampTech(attackTech,ship.hullSize);
    defenceTech=clampTech(defenceTech,target.hullSize);
    const bonus=battle.fleetBonusSide===ship.side?battle.fleetBonus:0;
    const totalAttack=attack+attackTech+bonus;
    const totalDefence=targetDefence+defenceTech;
    return {weaponClass,attack,attackTech,defenceTech,fleetBonus:bonus,totalAttack,totalDefence,toHit:totalAttack-totalDefence};
  }
  function eligibleTargets(battle,ship){
    let targets=alive(battle,ship.side==="human"?"replicators":"human").filter(t=>!t.screened);
    if(ship.side==="human"){
      const h=countShips(battle,"human"),r=countShips(battle,"replicators");
      if(h<=r) targets=targets.filter(t=>!['scan','sweeper'].includes(t.special));
    }else{
      // §16.1.1: a Carrier is protected until all friendly Fighters are gone;
      // screening any Fighter removes that protection.
      const fighters=alive(battle,"human").filter(t=>t.special==="fighter");
      const fighterScreened=fighters.some(t=>t.screened);
      if(fighters.length&&!fighterScreened) targets=targets.filter(t=>t.special!=="carrier");
    }
    return targets;
  }
  function priorityTuple(target){return [target.hullSize,target.defence,-target.attack,target.fired?1:0];}
  function compareTuple(a,b){const x=priorityTuple(a),y=priorityTuple(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;}
  function chooseTarget(battle,ship,dieFn){
    let targets=eligibleTargets(battle,ship);
    if(!targets.length)return null;
    if(ship.side==="replicators"){
      const preferred=ship.special==="pd"?targets.filter(t=>t.special==="fighter"):ship.special==="scan"?targets.filter(t=>["raider","cloaked"].includes(t.special)):[];
      if(preferred.length)targets=preferred;
      else targets.sort(compareTuple);
      if(preferred.length)targets.sort(compareTuple);
    }
    if(ship.side==="human") return targets[0]; // The human player chooses the physical target; UI overrides this selection.
    targets.sort(compareTuple);
    const tied=targets.filter(t=>compareTuple(t,targets[0])===0);
    if(tied.length>1&&dieFn){
      const digits=Math.max(1,Math.ceil(Math.log10(tied.length))),range=10**digits,limit=Math.floor(range/tied.length)*tied.length;
      let value;
      do{value=0;for(let i=0;i<digits;i++)value=value*10+(dieFn(10,`Replicator target tie-break (${ship.name})`)-1);}while(value>=limit);
      return tied[value%tied.length];
    }
    return targets[0];
  }
  function firingOrder(battle){
    const ships=battle.ships.filter(s=>s.alive&&!s.fired);
    return ships.sort((a,b)=>{
      const ta=chooseTarget(battle,a),tb=chooseTarget(battle,b);
      const ca=effectiveClass(a,battle,ta),cb=effectiveClass(b,battle,tb);
      const c=CLASSES.indexOf(ca)-CLASSES.indexOf(cb);if(c)return c;
      if(a.tactics!==b.tactics)return b.tactics-a.tactics;
      if(a.side!==b.side)return a.side===battle.defender?-1:1;
      return a.id.localeCompare(b.id);
    });
  }
  function nextActor(battle){
    if(battle.finished)return {type:"finished"};
    if(!battle.started)return {type:"start-round"};
    if(!alive(battle,"human").length||!alive(battle,"replicators").length){finishBattle(battle);return {type:"finished"};}
    const queue=firingOrder(battle);
    if(!queue.length)return {type:"round-complete",round:battle.round};
    const ship=queue[0];
    if(ship.screened){
      if(ship.side==="human"&&battle.round>1&&! ["base","shipyard","fighter"].includes(ship.special))return {type:"screened-retreat",ship};
      ship.fired=true;return {type:"screened-skip",ship};
    }
    const targets=eligibleTargets(battle,ship);
    if(!targets.length){ship.fired=true;return {type:"no-target",ship};}
    if(ship.side==="replicators"){
      const humanHull=hullPoints(battle,"human"),repHull=hullPoints(battle,"replicators");
      const retreat= battle.round>1 && !["base","shipyard"].includes(ship.special) && (humanHull>=3*repHull || (ship.special==="flagship"&&ship.damage>=2));
      return {type:retreat?"replicator-retreat":"replicator-fire",ship,targets,humanHull,repHull};
    }
    return {type:"human-action",ship,targets};
  }
  function damageTarget(battle,target,hits=1){
    const group=alive(battle,target.side).filter(s=>s.group===target.group);
    let current=group.filter(s=>s.damage>0).sort((a,b)=>b.damage-a.damage)[0]||target;
    const destroyed=[];
    for(let i=0;i<hits;i++){
      if(!current||!current.alive)break;
      current.damage+=1;
      if(current.damage>=current.damageCapacity){current.alive=false;destroyed.push(current);current=group.filter(s=>s.alive).sort((a,b)=>b.damage-a.damage)[0]||null;}
    }
    return {destroyed,damaged:current};
  }
  function markAction(battle,ship,entry){ship.fired=true;const a={round:battle.round,shipId:ship.id,ship:ship.name,side:ship.side,...entry,completed:true};battle.actions.push(a);battle.currentAction=a;return a;}
  function resolveReplicatorFire(battle,ship,dieFn){
    const target=chooseTarget(battle,ship,dieFn);if(!target)return {type:"no-target",ship};
    const profile=attackProfile(ship,target,battle),roll=dieFn(10,`${ship.name} attacks ${target.name}`),hit=roll===1||roll<=profile.toHit;
    const result=hit?damageTarget(battle,target,1):{destroyed:[],damaged:target};
    const action=markAction(battle,ship,{target:target.name,targetId:target.id,roll,hit,toHit:profile.toHit,profile,destroyed:result.destroyed.map(s=>s.name)});
    if(!alive(battle,"human").length||!alive(battle,"replicators").length)finishBattle(battle);
    return {type:"replicator-fire-resolved",action,target,result,profile};
  }
  function resolveHumanFire(battle,ship,targetId,roll){
    const target=battle.ships.find(s=>s.id===targetId&&s.alive&&s.side==="replicators");
    if(!target)throw new Error("Select a surviving Replicator target.");
    if(!eligibleTargets(battle,ship).some(s=>s.id===target.id))throw new Error("That target is screened or protected by the Replicator Scan/Sweeper rule.");
    if(!Number.isInteger(roll)||roll<1||roll>10)throw new Error("Enter the physical 1d10 result (1–10).");
    const profile=attackProfile(ship,target,battle),hit=roll===1||roll<=profile.toHit;
    const result=hit?damageTarget(battle,target,1):{destroyed:[],damaged:target};
    const action=markAction(battle,ship,{target:target.name,targetId:target.id,roll,hit,toHit:profile.toHit,profile,destroyed:result.destroyed.map(s=>s.name)});
    if(!alive(battle,"human").length||!alive(battle,"replicators").length)finishBattle(battle);
    return {type:"human-fire-recorded",action,target,result,profile};
  }
  function skipFiring(battle,shipId){
    const ship=battle.ships.find(s=>s.id===shipId&&s.alive);
    if(!ship||ship.side!=="human") throw new Error("Only a surviving human unit can be skipped manually.");
    if(ship.fired) throw new Error("This unit has already completed its firing action this round.");
    return {type:"fire-skipped",action:markAction(battle,ship,{declinedFire:true,hit:false})};
  }
  function retreatShip(battle,shipId,legal){
    const ship=battle.ships.find(s=>s.id===shipId&&s.alive);
    if(!ship)throw new Error("Ship is no longer available to retreat.");
    if(battle.round<2)throw new Error("Ships cannot retreat before the first firing round is complete.");
    if(["base","shipyard"].includes(ship.special))throw new Error("Bases and Shipyards cannot retreat under 5.9.");
    if(ship.special==="fighter")throw new Error("Fighters cannot retreat independently; apply their carrier-retreat rules under 16.1.2 and 16.2.5.");
    if(!legal)throw new Error("No legal retreat route was confirmed. The ship must remain and fire.");
    ship.alive=false;
    const action=markAction(battle,ship,{retreated:true,hit:false});
    if(!alive(battle,"human").length||!alive(battle,"replicators").length)finishBattle(battle);
    return {type:"retreat-recorded",action};
  }
  function finishBattle(battle){
    if(battle.finished)return;
    battle.finished=true;
    battle.winner=alive(battle,"human").length?"human":alive(battle,"replicators").length?"replicators":"none";
    battle.ships.filter(s=>s.alive).forEach(s=>{s.damageAtEnd=s.damage;s.damage=0;}); // §5.6: surviving ships repair after combat.
    return battle.winner;
  }
  function roundSummary(battle){return {round:battle.round,aliveHuman:alive(battle,"human").length,aliveReplicators:alive(battle,"replicators").length,humanHull:hullPoints(battle,"human"),replicatorHull:hullPoints(battle,"replicators"),next:firingOrder(battle).map(s=>s.name)};}

  const api={parseFleet,createBattle,alive,countShips,hullPoints,applyScreening,startRound,effectiveClass,attackProfile,eligibleTargets,chooseTarget,firingOrder,nextActor,damageTarget,resolveReplicatorFire,resolveHumanFire,skipFiring,retreatShip,finishBattle,roundSummary};
  root.ReplicatorCombat=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
