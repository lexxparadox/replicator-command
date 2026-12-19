/* Replicator Command colony and planetary bombardment engine.
 * Rules: Space Empires Master Rule Book v1.2 consolidated rules §§4.4, 5.10,
 * 29.2.2r–29.2.5r, 29.3.1r; Master Scenario Book Vol. 1 §§7.9.3r, 7.10r.
 * Pure functions, usable in browser and Node tests.
 */
(function(root){
 "use strict";
 const clone=x=>JSON.parse(JSON.stringify(x));
 const id=()=>`col-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
 const validOwners=new Set(["replicators","human"]);
 const stages={
  replicators:["start","1","3","full"],
  human:["start","1","3","5"],
  homeworld:["30","20","10","5"]
 };
 function createColony({name,owner="replicators",stage,homeworld=false,blockaded=false,formedTurn=0,distance=null,planetPresent=true,id:givenId}={}){
  if(!validOwners.has(owner))throw new Error("Colony owner must be replicators or human.");
  const isHome=!!homeworld;
  const actualStage=stage||(owner==="replicators"?"full":"5");
  const allowed=isHome&&owner==="human"?stages.homeworld:(owner==="replicators"?stages.replicators:stages.human);
  if(!allowed.includes(String(actualStage)))throw new Error(`Invalid colony stage '${actualStage}' for ${isHome?"a Homeworld":owner}.`);
  return {id:givenId||id(),name:String(name||`${owner==="replicators"?"Replicator":"Human"} Colony`).trim(),owner,stage:String(actualStage),homeworld:isHome,blockaded:!!blockaded,formedTurn:Number(formedTurn)||0,distance:distance===null||distance===""?null:Number(distance),planetPresent:!!planetPresent,destroyed:false};
 }
 function normalize(records,fullCount=1){
  if(Array.isArray(records)&&records.length){
   const out=records.map(c=>({...c,stage:String(c.stage),owner:c.owner||"replicators",homeworld:!!c.homeworld,planetPresent:c.planetPresent!==false}));
   if(!out.some(c=>c.owner==="replicators"&&c.homeworld))out.unshift(createColony({name:"Replicator Homeworld",owner:"replicators",stage:"full",homeworld:true,formedTurn:0}));
   return out;
  }
  const n=Math.max(1,Math.floor(Number(fullCount)||1)),out=[createColony({name:"Replicator Homeworld",owner:"replicators",stage:"full",homeworld:true,formedTurn:0})];
  for(let i=2;i<=n;i++)out.push(createColony({name:`Replicator Colony ${i}`,owner:"replicators",stage:"full",formedTurn:0}));
  return out;
 }
 function fullReplicatorCount(records){return (records||[]).filter(c=>c.owner==="replicators"&&c.planetPresent&&!c.destroyed&&c.stage==="full").length;}
 function syncFullCount(records,count){
  const out=clone(records||[]),target=Math.max(1,Math.floor(Number(count)||1));
  let current=fullReplicatorCount(out);
  while(current<target){out.push(createColony({name:`Replicator Colony ${out.length+1}`,owner:"replicators",stage:"full",formedTurn:0}));current++;}
  while(current>target){const idx=out.map((c,i)=>({c,i})).reverse().find(x=>x.c.owner==="replicators"&&!x.c.homeworld&&x.c.stage==="full")?.i;if(idx===undefined)break;out.splice(idx,1);current--;}
  return out;
 }
 function colonyLabel(c){
  if(!c.planetPresent)return "Planet destroyed";
  if(c.destroyed)return "Colony destroyed · planet remains";
  if(c.owner==="replicators")return c.homeworld?("Homeworld · "+({start:"Start","1":"1 Colony","3":"3 Colony",full:"Full"}[c.stage]||c.stage)):({start:"Start", "1":"1 Colony", "3":"3 Colony",full:"Full"}[c.stage]||c.stage);
  if(c.homeworld)return `${c.stage} CP Homeworld`;
  return ({start:"Colony Ship / Start", "1":"1 CP", "3":"3 CP", "5":"5 CP"}[c.stage]||`${c.stage} CP`);
 }
 function addColony(records,details){return [...(records||[]),createColony(details)];}
 function colonyById(records,colonyId){const c=(records||[]).find(x=>x.id===colonyId);if(!c)throw new Error("Select a valid Colony.");return c;}
 function growth(records,turn){
  const out=clone(records||[]),events=[];
  for(const c of out){
   if(c.owner!=="replicators"||!c.planetPresent||c.destroyed||c.stage==="full")continue;
   // A colony created during a Movement/Combat Phase grows at the end of that turn's Economic Phase.
   if(Number(c.formedTurn)>Number(turn))continue;
   const before=c.stage;
   c.stage=before==="start"?"1":before==="1"?"3":"full";
   c.lastGrowthTurn=Number(turn);
   events.push({id:c.id,name:c.name,from:before,to:c.stage});
  }
  return {colonies:out,events,fullCount:fullReplicatorCount(out)};
 }
 function depletionCandidates(records){
  const live=(records||[]).filter(c=>c.owner==="replicators"&&!c.homeworld&&c.planetPresent&&!c.destroyed);
  const full=live.filter(c=>c.stage==="full");
  return full.length?full:live;
 }
 function deplete(records,colonyId){
  const out=clone(records||[]),c=colonyById(out,colonyId);
  if(c.owner!=="replicators"||c.homeworld)throw new Error("The Replicator Homeworld cannot be depleted.");
  const eligible=depletionCandidates(out);
  if(!eligible.some(x=>x.id===colonyId))throw new Error("Only the closest Full Colony is depleted when any Full Colonies remain; otherwise choose the closest non-Homeworld Colony.");
  c.planetPresent=false;c.destroyed=true;c.stage="depleted";
  return {colonies:out,colony:c,fullCount:fullReplicatorCount(out)};
 }
 function stepHit(c,{titan=false,antiRepTransport=false}={}){
  if(!c.planetPresent||c.destroyed)return {status:"already-destroyed",colony:c};
  if(titan){c.planetPresent=false;c.destroyed=true;c.stage="destroyed";return {status:"planet-destroyed",colony:c};}
  if(c.owner==="replicators"){
   if(antiRepTransport&&c.stage==="start"){
    c.destroyed=true;c.stage="destroyed";
    // Anti-Replicator technology eliminates the Colony, not the planet. Only Titans destroy both.
    return {status:"replicator-colony-eliminated-planet-remains",colony:c};
   }
   const before=c.stage;
   if(before==="full")c.stage="3";
   else if(before==="3")c.stage="1";
   else if(before==="1")c.stage="start";
   else c.stage="start"; // ordinary bombardment cannot eliminate a Replicator Colony
   return {status:c.stage===before?"replicator-colony-remains-at-start":"reduced",from:before,to:c.stage,colony:c};
  }
  const before=c.stage;
  if(c.homeworld){c.stage=before==="30"?"20":before==="20"?"10":before==="10"?"5":"destroyed";}
  else c.stage=before==="5"?"3":before==="3"?"1":"destroyed";
  if(c.stage==="destroyed"){
   c.destroyed=true;
   // The planet remains available for re-colonisation after an ordinary Colony is destroyed.
   return {status:"colony-destroyed-planet-remains",from:before,to:c.stage,colony:c};
  }
  return {status:"reduced",from:before,to:c.stage,colony:c};
 }
 function resolveBombardment({records,colonyId,attacker,ships,terrain="normal",rolls=[],rollFn,antiRepTransport=false,titan=false}={}){
  if(!["replicators","human"].includes(attacker))throw new Error("Select Replicators or Human player as the bombardment attacker.");
  if(!["normal","asteroids","nebula"].includes(terrain))throw new Error("Unknown bombardment terrain.");
  const out=clone(records||[]),colony=colonyById(out,colonyId);
  if(!colony.planetPresent||colony.destroyed)throw new Error("That planet no longer has a Colony to bombard.");
  if(colony.owner===attacker)throw new Error("A player cannot bombard their own Colony.");
  const expanded=[];
  for(const s of (ships||[])){
   const count=Number(s.count??1),attack=Number(s.attack),tech=Number(s.attackTech||0),hull=Number(s.hullSize||1);
   if(!s.name||!Number.isInteger(count)||count<1||count>100||![attack,tech,hull].every(Number.isFinite)||attack<0||tech<0||hull<1)throw new Error("Check bombardment ship names, counts and statistics.");
   for(let i=1;i<=count;i++)expanded.push({name:count===1?s.name:`${s.name} ${i}`,attack,attackTech:attacker==="replicators"?0:tech,hullSize:hull,special:s.special||"normal"});
  }
  if(titan){
   if(colony.owner!=="replicators")throw new Error("The Replicator Titan rule applies to Replicator Colonies.");
   const effect=stepHit(colony,{titan:true});
   return {colonies:out,colony,actions:[{ship:"Titan",roll:null,toHit:null,attack:null,attackTech:null,hit:true,effect:effect.status,stageAfter:colony.stage,planetPresent:colony.planetPresent}],destroyed:true,planetRemains:false,colonizationAllowed:false,fullCount:fullReplicatorCount(out)};
  }
  if(!expanded.length)throw new Error("Enter at least one bombarding ship.");
  const actions=[];let rollIndex=0;
  for(const ship of expanded){
   if(!colony.planetPresent||colony.destroyed)break;
   if(attacker==="human"&&rollIndex>=rolls.length)throw new Error(`Enter a physical 1d10 result for each ship that fires. ${actions.length} ship(s) have fired; ${expanded.length-actions.length} remain available.`);
   const attackTech=terrain==="asteroids"?0:Math.min(ship.attackTech,ship.hullSize);
   const toHit=ship.attack+attackTech; // Colony Defence and Defence Tech are both zero; no Fleet Size Bonus.
   const roll=attacker==="replicators"?(rollFn?rollFn(10,`${ship.name} colony bombardment`):Math.floor(Math.random()*10)+1):Number(rolls[rollIndex++]);
   if(!Number.isInteger(roll)||roll<1||roll>10)throw new Error("Bombardment die results must be integers from 1 to 10.");
   const hit=roll===1||roll<=toHit;
   let effect=null;
   if(hit){
    const anti=attacker==="human"&&antiRepTransport&&ship.special==="antiRepTransport";
    effect=stepHit(colony,{titan,antiRepTransport:anti});
   }
   actions.push({ship:ship.name,roll,toHit,attack:ship.attack,attackTech,hit,effect:effect?.status||"miss",stageAfter:colony.stage,planetPresent:colony.planetPresent});
  }
  const planetRemains=colony.planetPresent&&colony.stage==="destroyed";
  const colonizationAllowed=planetRemains&&!colony.homeworld&&colony.owner==="human"&&attacker==="replicators";
  return {colonies:out,colony,actions,destroyed:!!colony.destroyed,planetRemains,colonizationAllowed,fullCount:fullReplicatorCount(out)};
 }
 function colonize(records,{name,turn,hullPoints=1,singleHullShips=0,reason="undefended"}={}){
  if(!String(name||"").trim())throw new Error("Enter the planet or system name.");
  if(!["undefended","bombarded"].includes(reason))throw new Error("Choose a valid colonization reason.");
  const hp=Number(hullPoints),singles=Number(singleHullShips);
  if(!Number.isInteger(hp)||hp<1)throw new Error("At least one available Hull Point is required.");
  if(!Number.isInteger(singles)||singles<0||singles>hp)throw new Error("Single-Hull ship count must be between zero and available Hull Points.");
  if(singles===0&&hp<2)throw new Error("No 1-Hull ship is available, and there is no larger ship to convert back into Hulls.");
  const existing=(records||[]).find(c=>c.name.toLowerCase()===String(name).trim().toLowerCase()&&c.planetPresent&&!c.destroyed);
  if(existing)throw new Error("That planet already has a living Colony.");
  const destroyedHomeworld=(records||[]).find(c=>c.name.toLowerCase()===String(name).trim().toLowerCase()&&c.owner==="human"&&c.homeworld&&c.planetPresent&&c.destroyed&&c.stage==="destroyed");
  if(destroyedHomeworld)throw new Error("The human Homeworld has been destroyed; the campaign is over and it cannot be recolonised.");
  const destroyedHuman=(records||[]).find(c=>c.name.toLowerCase()===String(name).trim().toLowerCase()&&c.owner==="human"&&c.planetPresent&&c.destroyed&&c.stage==="destroyed"&&!c.homeworld);
  const destroyedRep=(records||[]).find(c=>c.name.toLowerCase()===String(name).trim().toLowerCase()&&c.owner==="replicators"&&c.planetPresent&&c.destroyed&&c.stage==="destroyed"&&!c.homeworld);
  if(reason==="bombarded"&&!destroyedHuman)throw new Error("No destroyed non-Homeworld human Colony with that name is recorded; use the undefended-planet option if appropriate.");
  if(reason==="undefended"&&destroyedHuman)throw new Error("This planet was a destroyed human Colony; choose the bombarded-planet option.");
  const destroyed=reason==="bombarded"?destroyedHuman:destroyedRep;
  let colony;
  if(destroyed){
   colony={...destroyed,owner:"replicators",stage:"start",homeworld:false,blockaded:false,formedTurn:Number(turn)||1,destroyed:false,planetPresent:true,distance:destroyed.distance??null};
  }else colony=createColony({name,owner:"replicators",stage:"start",formedTurn:Number(turn)||1});
  const next=(records||[]).some(c=>c.id===colony.id)?(records||[]).map(c=>c.id===colony.id?colony:c):[...(records||[]),colony];
  const instructions=singles>0?[`Remove one available 1-Hull ship to form the Colony.`]:[`No 1-Hull ship is available. Convert a larger ship back into unrevealed Hulls, then expend exactly one Hull Point to form the Colony.`];
  instructions.push("Place a Replicator Colony marker on its Start side. It grows at the end of the Economic Phase following its formation.");
  return {colonies:next,colony,spentHullPoints:1,remainingHullPoints:hp-1,convertedLargerShip:singles===0,instructions,fullCount:fullReplicatorCount(next)};
 }
 const api={createColony,normalize,fullReplicatorCount,syncFullCount,colonyLabel,addColony,growth,depletionCandidates,deplete,stepHit,resolveBombardment,colonize};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 root.ReplicatorColonyEngine=api;
})(typeof globalThis!=="undefined"?globalThis:this);
