/* Pure campaign bookkeeping and solo conversion rules. No DOM dependencies. */
(function(root){
"use strict";
const int=v=>Math.max(0,Math.floor(Number(v)||0));
const TYPES=[
 {name:"Type 0",rp:0,hull:1,attack:"E2",def:0,tac:0},
 {name:"Type II",rp:2,hull:1,attack:"E4",def:1,tac:0},
 {name:"Type IV",rp:4,hull:1,attack:"E5",def:1,tac:0},
 {name:"Type V",rp:5,hull:2,attack:"D6",def:2,tac:0},
 {name:"Type VII",rp:7,hull:2,attack:"C6",def:2,tac:1},
 {name:"Type IX",rp:9,hull:1,attack:"D6",def:1,tac:1},
 {name:"Type XI",rp:11,hull:2,attack:"B8",def:3,tac:1},
 {name:"Type XIII",rp:13,hull:3,damage:4,attack:"A10",def:4,tac:1},
 {name:"Type XV",rp:15,hull:3,damage:4,attack:"A11",def:5,tac:1},
 {name:"Scan",hull:2,attack:"C6 / E1",def:0,tac:0},
 {name:"SW",hull:1,attack:"E1",def:0,tac:0},
 {name:"PD",hull:1,attack:"A6 / E1",def:0,tac:0},
 {name:"Exploration",hull:2,attack:"E1",def:0,tac:0},
 {name:"Flagship",hull:3,attack:"B1+",def:1,tac:1}
];
// Original 2018 GMT Replicator Production Sheet, "Things Encountered".
 // The two Titan boxes are separate points in the same ordinary ship row.
const SHIP_GROUPS=[
 {label:"Scout / Fighter / Raider / Mine",keys:["Ship SC / Fighter / Raider / Mine"]},
 {label:"Destroyer / Base / Flagship",keys:["Ship DD / Base / Flagship"]},
 {label:"CA (Cruiser)",keys:["Ship CA"]},
 {label:"BC (Battlecruiser)",keys:["Ship BC"]},
 {label:"BB (Battleship)",keys:["Ship BB"]},
 {label:"DN (Dreadnought)",keys:["Ship DN"]},
 {label:"TN (Titan) · 2 boxes",keys:["Ship Titan 1","Ship Titan 2"]}
];
const ADVANCED_GROUPS=["DDX","BV","RX"].map(x=>({label:x,keys:["Advanced "+x]}));
const TECH_ROWS={Attack:[1,2,3],Defense:[1,2,3],Tactics:[2,3],"Fleet size":[5,10,15]};
function encounterKeys({ship=-1,advanced=-1,Attack=0,Defense=0,Tactics=0,"Fleet size":fleetSize=0}={}){
 const keys=[];
 for(const [groups,idx] of [[SHIP_GROUPS,ship],[ADVANCED_GROUPS,advanced]]){
  if(Number.isInteger(idx)&&idx>=0&&idx<groups.length)for(const row of groups.slice(0,idx+1))keys.push(...row.keys);
 }
 for(const [k,v] of Object.entries({Attack,Defense,Tactics,"Fleet size":fleetSize}))for(const n of TECH_ROWS[k])if(n<=Number(v))keys.push(k+" "+n);
 return keys;
}
function migrateResearch(g){
 const b=g.researchBoxes||{};
 // Preserve existing totals. An old advanced encounter may have incorrectly
 // marked the ordinary row; only the player can reconcile prior encounters.
 const legacy={"Ship SC / Fighter / Raider / Mine / MB":"Ship SC / Fighter / Raider / Mine","Ship Titan":"Ship Titan 1","Ship DDX":"Advanced DDX","Ship BV":"Advanced BV","Ship RX":"Advanced RX"};
 let migrated=false;
 for(const [old,key] of Object.entries(legacy))if(Object.prototype.hasOwnProperty.call(b,old)){if(b[old])b[key]=true;delete b[old];migrated=true;}
 const wrecks=Object.keys(b).filter(k=>/^Wreck \d+$/.test(k)&&b[k]);for(const k of wrecks)delete b[k];for(let i=1;i<=wrecks.length;i++)b["Wreck "+i]=true;
 if(migrated)g.researchNeedsReview=true;
 return migrated;
}
function init(g){
 g.researchBoxes=g.researchBoxes||{};migrateResearch(g);g.rp=Math.min(15,int(g.rp));g.pendingRP=Math.min(15-g.rp,int(g.pendingRP));
 g.rpPurchases=int(g.rpPurchases??(g.difficulty==="hard"?1:g.difficulty==="impossible"?2:0));
 g.specialRP=Math.min(3,int(g.specialRP));g.minesSwept=int(g.minesSwept);g.pdFightersKilled=int(g.pdFightersKilled);
 g.hulls=int(g.hulls);g.cp=int(g.cp);g.activeBattle=g.activeBattle||null;
 return g;
}
function gain(g,keys,{pending=false}={}){
 init(g);let newKeys=[];
 for(const k of new Set(keys)){if(!g.researchBoxes[k]){g.researchBoxes[k]=true;newKeys.push(k);}}
 const amount=Math.min(newKeys.length,15-g.rp-g.pendingRP);
 if(pending)g.pendingRP+=Math.max(0,amount);else g.rp+=Math.max(0,amount);
 return {amount:Math.max(0,amount),newKeys};
}
function special(g,kind,pending=false){
 init(g);
 if(kind==="NPA"&&g.researchBoxes.NPA)return {amount:0,newKeys:[]};
 if(g.specialRP>=3){if(kind==="NPA")g.researchBoxes.NPA=true;return {amount:0,newKeys:[]};}
 const k=kind==="NPA"?"NPA":"Wreck "+(Math.max(0,...Object.keys(g.researchBoxes).filter(k=>/^Wreck \d+$/.test(k)).map(k=>Number(k.split(" ")[1])))+1);
 g.specialRP++;return gain(g,[k],{pending});
}
function activate(g){init(g);g.rp=Math.min(15,g.rp+g.pendingRP);g.pendingRP=0;}
function shipStats(type,g){
 let s={...type,damage:type.damage||type.hull};
 if(s.name==="Flagship"){s.attack="B"+Math.max(1,g.rp);s.def=1+Math.floor(g.rp/5);}
 if(s.name==="PD"&&g.pdFightersKilled>=3)s.attack="A7 / E1";
 if(g.advantage==="gunnery"){if(s.name==="Type V")s.attack="D7";if(g.rp>=4)s.tac++;if(["Flagship","Type XIII","Type XV"].includes(s.name))s.salvo=true;}
 return s;
}
function conversion(i,die){
 let left=int(i.hulls), roster={}, rolls=[], unmet=[];
 const allocate=(name,need,existing=0)=>{const t=TYPES.find(x=>x.name===name),req=Math.max(0,need-int(existing)),n=Math.min(req,Math.floor(left/t.hull));if(n)roster[name]=n;left-=n*t.hull;if(n<req)unmet.push(name+": "+(req-n)+" requested but unavailable");};
 const roll=label=>{const r=die();if(!Number.isInteger(r)||r<1||r>10)throw Error("Invalid die");rolls.push(label+" "+r);return r;};
 if(i.noncombat)return {roster,rolls,unmet,reason:"Unescorted non-combat units removed; no conversion."};
 if(i.lone&&int(i.total)>=5&&roll("Lone ship")>=6)return {roster,rolls,unmet,reason:"Lone human ship eliminated before conversion."};
 if(left){const r=roll("Scan");allocate("Scan",!i.raiderNear?0:i.raiderPrior?(r===1?0:r===10?2:1):r>=9?1:0,i.existingScan);}
 if(left){const r=roll("SW"),n=int(i.mines),prior=i.minePrior;let count=0;
 if(n)count=prior?(r===1?0:r===2?Math.ceil(n/2):n):(r<=5?0:r<=8?1:Math.ceil(n/2));
 else if(i.minesBoard)count=r>=(prior?5:10)?1:0;
 if(n&&count>1||n&&prior&&r>=2||n&&!prior&&r>=9)count=Math.ceil(count/(i.sweepImproved?2:1));
 allocate("SW",count,i.existingSW);}
 if(left){const r=roll("PD"),n=int(i.fighters),prior=i.fighterPrior;let count=0;
 if(n)count=prior?(r===1?1:r<=5?Math.ceil(n/2):n):(r<=7?0:r<=9?1:Math.ceil(n/2));
 else if(i.fightersBoard)count=r>=(prior?9:10)?1:0;
 allocate("PD",count,i.existingPD);}
 while(left){const t=TYPES.filter(t=>t.rp!==undefined&&t.rp<=i.rp&&t.hull<=left).at(-1);roster[t.name]=(roster[t.name]||0)+1;left-=t.hull;}
 return {roster,rolls,unmet,reason:null};
}
function hullSum(roster){return Object.entries(roster).reduce((n,[name,count])=>n+(TYPES.find(t=>t.name===name)?.hull||0)*int(count),0);}
// MRB 4.1 and 9.1: movement allowance for each of the three player turns.
function movementAllowance(level){
 const table=[[1,1,1],[1,1,2],[1,2,2],[2,2,2],[2,2,3],[2,3,3],[3,3,3]];
 if(!Number.isInteger(level)||level<1||level>7)return null;
 return table[level-1].slice();
}
const api={movementAllowance,TYPES,SHIP_GROUPS,ADVANCED_GROUPS,TECH_ROWS,encounterKeys,migrateResearch,init,gain,special,activate,shipStats,conversion,hullSum,int};
if(typeof module!=="undefined")module.exports=api;else root.SoloRules=api;
})(typeof window!=="undefined"?window:globalThis);
