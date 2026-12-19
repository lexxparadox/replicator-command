/* v1.31 command UI. Campaign state remains compatible with local saves. */
const SR=window.SoloRules;
const countValue=id=>SR.int($(id)?.value);
const toggle=(id,label,on=false)=>`<button type="button" class="toggle" id="${id}" aria-pressed="${on}">${escapeHtml(label)}</button>`;
const isOn=id=>$(id)?.getAttribute("aria-pressed")==="true";
const numberField=(id,label,n=0)=>`<label class="field">${escapeHtml(label)}<input id="${id}" type="number" min="0" step="1" value="${n}"></label>`;
const bindToggles=el=>el.querySelectorAll(".toggle").forEach(b=>b.onclick=()=>{b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true"));b.dispatchEvent(new Event("change",{bubbles:true}));});
function choiceify(container){
 container.querySelectorAll("select").forEach(s=>{
  if(s.dataset.choiceified||s.closest("[hidden]"))return;s.dataset.choiceified="1";
  const group=document.createElement("div");group.className="choice-grid";
  for(const o of s.options){const b=document.createElement("button");b.type="button";b.className="choice";b.textContent=o.textContent;b.setAttribute("aria-pressed",String(o.value===s.value));b.onclick=()=>{s.value=o.value;s.dispatchEvent(new Event("change",{bubbles:true}));for(const x of group.children)x.setAttribute("aria-pressed",String(x===b));};group.append(b);}
  s.hidden=true;s.after(group);s.addEventListener("change",()=>[...group.children].forEach((b,i)=>b.setAttribute("aria-pressed",String(s.options[i].value===s.value))));
 });
}
function setSelect(id,v){if($(id)){ $(id).value=String(v);$(id).dispatchEvent(new Event("change"));}}
function stepify(container){container.querySelectorAll('input[type="number"]').forEach(i=>{if(i.dataset.stepified)return;i.dataset.stepified="1";const d=document.createElement("div");d.className="stepper";i.before(d);for(const delta of [-1,1]){const b=document.createElement("button");b.type="button";b.textContent=delta<0?"−":"+";b.setAttribute("aria-label",delta<0?"Decrease":"Increase");b.onclick=()=>{i.value=Math.max(0,SR.int(i.value)+delta);i.dispatchEvent(new Event("input",{bubbles:true}));};if(delta===1)d.append(i);d.append(b);}});}
function refresh(){render();save();}
function adjust(key,delta){if(!game)return;SR.init(game);const map={hull:"hulls",cp:"cp",rp:"rp"},k=map[key];if(!k)return;if(k==="rp"&&delta<0&&game.pendingRP){game.pendingRP--;log("Manual correction: pending RP −1");refresh();return;}const old=game[k];const next=Math.max(0,Math.min(k==="rp"?15-game.pendingRP:Infinity,old+delta));game[k]=next;log("Manual correction: "+key.toUpperCase()+" "+(next-old));refresh();}
document.querySelectorAll("[data-adjust]").forEach(b=>b.onclick=()=>{const [k,d]=b.dataset.adjust.split(":");adjust(k,+d);});
const baseRender=render;
render=function(){if(!game)return;SR.init(game);baseRender();
 $("hullDisplay").textContent=game.hulls+2*SR.int(game.explorationShips)+(game.flagship?3:0);
 $("rpDisplay").textContent=game.rp+game.pendingRP;$("pendingRPDisplay").textContent=game.pendingRP?`${game.rp} active · +${game.pendingRP} next player turn`:"Active RP";
 $("techSummary").textContent=`Move ${game.moveTech} · SW ${game.minesSwept>=3?"2":"1"} · PD ${game.pdFightersKilled>=3?"A7":"A6"}`;
 $("logCount").textContent=String(logEntries.length);
 $("turnSubtitle").textContent="Three player turns → Economic Phase · "+(game.initiative==="human"?"Human":"Replicators")+" move first";
 $("researchProgress").textContent=`Special RP ${game.specialRP}/3 · Purchased RP ${game.rpPurchases}/5 · Mines swept ${game.minesSwept}/3 · Fighters destroyed by PD ${game.pdFightersKilled}/3`;
 $("activateResearch").disabled=!game.pendingRP&&!game.newEncounterHistory&&!game.pendingSweeps&&!game.pendingPD;
 renderBattleState();
 document.querySelectorAll(".checklist input[type=checkbox]").forEach(i=>{if(i.nextElementSibling?.classList.contains("toggle"))i.nextElementSibling.setAttribute("aria-pressed",String(i.checked));});
 // Complete missions without altering unrelated campaign totals.
 const ms=$("missionRegister");if(game.missions?.length){ms.querySelectorAll(".fleet-item").forEach((el,i)=>{const m=game.missions[i];if(m.status==="Assigned"){const b=document.createElement("button");b.className="secondary small";b.textContent="Complete";b.onclick=()=>{m.status="Completed";log("Mission completed: "+m.title);refresh();};el.append(b);}});}
};
const baseMove=renderMovementQuestions;
renderMovementQuestions=function(){baseMove();if(game){for(const [id,v] of Object.entries({mNpaRP:game.researchBoxes?.NPA?"yes":"no",mNpaSmallMap:game.mapSize==="small"?"yes":"no",rallyHomeExplored:game.homeExplored?"yes":"no",rallyFirstFleet:game.firstFleetFormed?"yes":"no",deepComplete:game.deepExplored?"yes":"no"})){if($(id))$(id).value=v;}}choiceify($("moveQuestions"));stepify($("moveQuestions"));};
$("moveMode").onchange=renderMovementQuestions;
const baseFormation=renderFormationQuestions;
renderFormationQuestions=function(){baseFormation();if(game){if($("ffHome"))$("ffHome").value=game.homeExplored?"yes":"no";if($("ffExists"))$("ffExists").value=game.firstFleetFormed?"yes":"no";}choiceify($("formationQuestions"));stepify($("formationQuestions"));};
$("formationTrigger").onchange=renderFormationQuestions;
const baseOpen=openTab;
openTab=function(name){baseOpen(name);if(name==="missions-panel")renderMissionQuick();if(name==="battle-guide")renderBattleGuide();if(name==="movement"){renderMovementQuestions();}if(name==="battle-setup")renderBattleState();};
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>openTab(b.dataset.go));
const oldStart=startGame;
$("startGame").onclick=()=>{oldStart();SR.init(game);game.schema=131;game.mapSize=$("setupMap").value;game.rpPurchases=game.difficulty==="hard"?1:game.difficulty==="impossible"?2:0;game.researchBoxes={};game.specialRP=0;refresh();renderMovementQuestions();renderFormationQuestions();};
const baseRestore=restore;
$("resumeGame").onclick=()=>{if(baseRestore()){if(!game.schema){game.schema=131;game.priorEncounters={raider:!!game.raidersEncountered,mine:!!game.minesEncountered,fighter:!!game.fightersEncountered};if(game.npaEncountered){game.researchBoxes.NPA=true;game.specialRP=Math.max(1,game.specialRP);}log("Migrated prior campaign. Verify Hull/RP/CP totals and mark old RP encounters to avoid duplicate research.");}if(game.schema===13){game.schema=131;log("Production-sheet revision: verify prior RP boxes against your original sheet; old totals retained.");}refresh();renderFormationQuestions();}};
choiceify($("setupScreen"));choiceify($("movement"));choiceify($("colonies"));choiceify($("formationQuestions"));
document.querySelectorAll(".checklist input[type=checkbox]").forEach(i=>{const l=i.parentElement,t=document.createElement("button");t.type="button";t.className="toggle";t.textContent=l.textContent.trim();t.setAttribute("aria-pressed",String(i.checked));i.hidden=true;l.replaceChildren(i,t);t.onclick=()=>{i.checked=!i.checked;i.dispatchEvent(new Event("change",{bubbles:true}));};});
/* Encounter ledger. Rows are cumulative, not additive repetitions. */
const techRows=SR.TECH_ROWS;
function researchHTML(prefix){
 const group=(id,label,groups)=>`<label class="field">${label}<select id="${prefix}${id}"><option value="-1">None / no new information</option>${groups.map((s,i)=>`<option value="${i}">${escapeHtml(s.label)}</option>`).join("")}</select></label>`;
 return group("ship","Highest ordinary enemy ship encountered",SR.SHIP_GROUPS)+group("advanced","Highest advanced enemy ship encountered (separate RP row)",SR.ADVANCED_GROUPS)+Object.entries(techRows).map(([k,vals])=>`<label class="field">${k}<select id="${prefix}${k.replace(" ","")}"><option value="0">None / no new information</option>${vals.map(v=>`<option value="${v}">${v}${k==="Fleet size"?"+":""}</option>`).join("")}</select></label>`).join("");
}
function selectedEncounter(prefix){
 const values={ship:Number($(prefix+"ship").value),advanced:Number($(prefix+"advanced").value)};
 for(const k of Object.keys(techRows))values[k]=Number($(prefix+k.replace(" ","")).value);
 return SR.encounterKeys(values);
}
function applyEncounter(prefix,pending=true){return SR.gain(game,selectedEncounter(prefix),{pending});}
$("researchControls").innerHTML=researchHTML("research")+ '<button id="recordEncounter" class="primary full">Record encounter</button><details class="more-info"><summary>Exploration and other changes</summary><div class="details-content row-actions"><button id="returnExplorer" class="secondary">Explorer returned → 2 Hulls</button><button id="lostExplorer" class="secondary">Explorer lost (−2 Hulls)</button><button id="lostFlagship" class="secondary">Flagship lost (−3 Hulls)</button></div></details>';
choiceify($("researchControls"));
$("recordEncounter").onclick=()=>{const r=applyEncounter("research");log("Encounter recorded: +"+r.amount+" RP pending ("+(r.newKeys.join(", ")||"no new boxes")+")");refresh();};
$("wreckFound").onclick=()=>{const r=SR.special(game,"Wreck",true);log("Space wreck recovered: +"+r.amount+" RP");refresh();};
$("npaBattle").onclick=()=>{const r=SR.special(game,"NPA",true);game.npaEncountered=true;log("NPA combat: +"+r.amount+" RP pending");refresh();};
$("alienCard").onclick=()=>{if(!game.alienCards){toast("Alien Technology cards are not enabled in setup.");return;}game.cp+=10;log("Alien tech card discarded: +10 CP");refresh();};
$("activateResearch").onclick=()=>{SR.activate(game);game.priorEncounters={...(game.priorEncounters||{}),...(game.newEncounterHistory||{})};game.newEncounterHistory=null;game.minesSwept+=SR.int(game.pendingSweeps);game.pdFightersKilled+=SR.int(game.pendingPD);game.pendingSweeps=game.pendingPD=0;log("Next player turn: earned RP and specialist improvements activated.");refresh();};
$("returnExplorer").onclick=()=>{if(!game.explorationShips||!game.deepExplored){toast("Only return an explorer after Deep Space is fully explored.");return;}game.explorationShips--;game.hulls+=2;log("Returned explorer converted to two ordinary Hulls.");refresh();};
$("lostExplorer").onclick=()=>{if(game.explorationShips>0){game.explorationShips--;game.allExplorersLost=game.explorationShips===0;log("Exploration ship lost.");refresh();}};
$("lostFlagship").onclick=()=>{if(game.flagship){game.flagship=false;log("Flagship destroyed; cannot be replaced.");refresh();}};
/* Battle setup and outcome */
$("existingRoster").innerHTML=SR.TYPES.map((t,i)=>numberField("existing"+i,t.name)).join("");
$("battleConditions").innerHTML=toggle("noncombatOnly","Only unescorted human non-combat ships")+toggle("loneEnemy","Lone Scout / DD / Transport")+toggle("raiderNear","Cloaked ship within 3 hexes")+toggle("raiderActual","Cloaked ship encountered here")+toggle("mineAnywhere","Mines on board")+toggle("fighterAnywhere","Fighters on board");
bindToggles($("battleConditions"));
$("battleNumbers").innerHTML=numberField("mineCount","Mines in this battle")+numberField("fighterCount","Fighters in this battle");
stepify($("battle-setup"));
function existingRoster(){return Object.fromEntries(SR.TYPES.map((t,i)=>[t.name,countValue("existing"+i)]).filter(x=>x[1]>0));}
function showFleet(roster){return Object.entries(roster).map(([k,n])=>{const t=SR.TYPES.find(t=>t.name===k);if(!t)return "";const v=SR.shipStats(t,game);return `<div class="ship-card"><span class="ship-icon">◆</span><div><strong>${n} × ${escapeHtml(k)}</strong><small>${v.attack} · Defense ${v.def} · Hull ${v.hull} · Tactics ${v.tac}${v.damage!==v.hull?" · "+v.damage+" hits to destroy":""}${v.salvo?" · Second Salvo":""}${k==="Scan"?" · Scanner 2 · C6 vs cloaked, E1 otherwise":k==="PD"?" · "+(game.pdFightersKilled>=3?"A7":"A6")+" vs Fighters, E1 otherwise":k==="SW"?" · Sweeper "+(game.minesSwept>=3?2:1):k==="Exploration"&&game.explorationTech?" · Exploration 1":k==="Flagship"&&game.explorationTech?" · Exploration 1":""}</small></div></div>`;}).join("");}
$("prepareFleet").onclick=()=>{
 if(game.activeBattle){toast("Finish or clear the current battle first.");return;}
 const hulls=countValue("newBattleHulls"),existing=existingRoster(),total=hulls+SR.hullSum(existing);
 if(total===0){toast("Enter at least one Replicator hull or ship.");return;}
 if(hulls+SR.hullSum(Object.fromEntries(Object.entries(existing).filter(([k])=>k!=="Flagship"&&k!=="Exploration")))>game.hulls||(existing.Flagship||0)>(game.flagship?1:0)||(existing.Exploration||0)>game.explorationShips){toast("Local force exceeds campaign totals. Correct the totals or entered ships.");return;}
 const mines=countValue("mineCount"),fighters=countValue("fighterCount"),prior=game.priorEncounters||{};
 const v=SR.conversion({hulls,total,rp:game.rp,noncombat:isOn("noncombatOnly"),lone:isOn("loneEnemy"),raiderNear:isOn("raiderNear")||isOn("raiderActual"),raiderPrior:!!prior.raider,minePrior:!!prior.mine,fighterPrior:!!prior.fighter,mines,minesBoard:isOn("mineAnywhere")||mines>0,fighters,fightersBoard:isOn("fighterAnywhere")||fighters>0,existingScan:existing.Scan,existingSW:existing.SW,existingPD:existing.PD,sweepImproved:game.minesSwept>=3},()=>rollDie(10,"Hull conversion"));
 const roster={...existing};for(const [k,n] of Object.entries(v.roster))roster[k]=(roster[k]||0)+n;
 game.activeBattle={roster,unrevealed:v.reason?hulls:0,reason:v.reason,rolls:v.rolls,unmet:v.unmet,mines,fighters,raider:isOn("raiderActual"),rp:game.rp};log("Prepared local fleet: "+Object.entries(roster).map(([k,n])=>n+" "+k).join(", ")+(v.reason?" · "+v.reason:""));refresh();
};
function renderBattleState(){
 const b=game?.activeBattle;const result=$("newBattleResult"),outcome=$("battleOutcome");$("prepareFleet").disabled=!!b;
 if(!b){result.innerHTML="";outcome.innerHTML="";return;}
 // preserve entered outcomes while unrelated UI is updated
 if(result.dataset.battle===JSON.stringify(b)&&outcome.innerHTML)return;
 result.dataset.battle=JSON.stringify(b);
 result.innerHTML=`<div class="result"><h3>${b.reason?escapeHtml(b.reason):"Replicator fleet"}</h3>${showFleet(b.roster)}${b.unrevealed?`<p>${b.unrevealed} unrevealed Hulls remain.</p>`:""}<p class="muted">${b.rolls.join(" · ")}</p>${b.unmet.map(x=>`<p class="caution">${escapeHtml(x)}</p>`).join("")}</div>`;
 outcome.innerHTML=`<h3>After physical battle</h3><p class="muted">Record only destroyed units, not damage or retreats. Select human technology observed in actual combat, including screened units. For NPA combat use the NPA toggle only (no NPA Tactics RP).</p><div class="roster-grid">${Object.entries(b.roster).map(([k,n],i)=>numberField("loss"+i,k+" lost (max "+n+")")).join("")}</div>${b.unrevealed?numberField("lostUnrevealed","Unrevealed Hulls lost (max "+b.unrevealed+")"):""}${b.mines?numberField("swept","Mines swept (max "+b.mines+")"):""}${b.fighters?numberField("pdKills","Fighters destroyed by PD (max "+b.fighters+")"):""}<div class="toggle-grid">${toggle("npaHere","Non-player Alien combat")}${toggle("mineWipe","All Replicators wiped out by mines before combat")}${toggle("cloakEvaded","Cloaked enemy avoided battle")}${toggle("coloniseAfter","Colonise planet after victory (−1 Hull)")}</div>${researchHTML("battleResearch")}<button id="finishBattle" class="primary full">Record battle outcome</button><button id="clearBattle" class="secondary full">Cancel prepared fleet</button>`;
 bindToggles(outcome);choiceify(outcome);stepify(outcome);
 $("clearBattle").onclick=async()=>{if(await appConfirm({title:"Discard battle setup?",message:"No losses or RP will be recorded. Only cancel if the fight did not occur.",confirmLabel:"Discard"})){game.activeBattle=null;refresh();}};
 $("finishBattle").onclick=()=>{
  const losses={};let ordinary=countValue("lostUnrevealed");if(ordinary>b.unrevealed){toast("Unrevealed losses exceed the force.");return;}
  for(const [i,[k,n]] of Object.entries(Object.entries(b.roster))){const x=countValue("loss"+i);if(x>n){toast("Losses exceed available "+k);return;}losses[k]=x;if(k!=="Flagship"&&k!=="Exploration")ordinary+=x*SR.TYPES.find(t=>t.name===k).hull;}
  const colonise=isOn("coloniseAfter");if(ordinary+(colonise?1:0)>game.hulls){toast("Losses/colonisation exceed campaign Hulls.");return;}
  if(colonise&&SR.hullSum(Object.fromEntries(Object.entries(b.roster).filter(([k])=>!["Flagship","Exploration"].includes(k)).map(([k,n])=>[k,n-(losses[k]||0)])))+b.unrevealed-countValue("lostUnrevealed")<1){toast("No ordinary Hull survives to colonise.");return;}
  if(countValue("swept")>b.mines||countValue("pdKills")>b.fighters){toast("Specialist results exceed the enemy force.");return;}
  game.hulls-=ordinary;game.explorationShips-=losses.Exploration||0;if(losses.Flagship)game.flagship=false;if(game.explorationShips===0&&game.explorationTech)game.allExplorersLost=true;
  game.newEncounterHistory=game.newEncounterHistory||{};if(b.raider&&!isOn("mineWipe"))game.newEncounterHistory.raider=true;if(b.mines)game.newEncounterHistory.mine=true;if(b.fighters&&!isOn("mineWipe")&&!isOn("cloakEvaded"))game.newEncounterHistory.fighter=true;game.raidersEncountered=game.raidersEncountered||!!game.newEncounterHistory.raider;game.minesEncountered=game.minesEncountered||!!game.newEncounterHistory.mine;game.fightersEncountered=game.fightersEncountered||!!game.newEncounterHistory.fighter;
  game.pendingSweeps=SR.int(game.pendingSweeps)+countValue("swept");game.pendingPD=SR.int(game.pendingPD)+countValue("pdKills");
  let rp=0;if(!isOn("mineWipe")&&!isOn("cloakEvaded")&&!b.reason?.startsWith("Unescorted")){rp+=applyEncounter("battleResearch").amount;if(b.raider||b.mines||b.fighters)rp+=SR.gain(game,SR.SHIP_GROUPS[0].keys,{pending:true}).amount;if(isOn("npaHere")){rp+=SR.special(game,"NPA",true).amount;game.npaEncountered=true;}}
  if(colonise)addReplicatorColony();
  game.activeBattle=null;log(`Battle outcome: −${ordinary+2*(losses.Exploration||0)+3*(losses.Flagship||0)} Hull spaces; +${rp} RP pending.`);refresh();toast("Battle recorded.");
 };
}
function renderMissionQuick(){
 const el=$("missionQuick");el.innerHTML=`<div class="callout"><b>Missions override normal movement.</b><p>Use distinct eligible ships; confirm reachability on the physical map.</p></div><div class="toggle-grid">${toggle("missionNpaAvailable","NPA planet reachable by an eligible ship",false)}${toggle("missionHuman","A separate attack would earn new human RP")}${toggle("missionColonise","Undefended, uncolonised planet")}${toggle("missionColoniseNow","Can colonise on this player turn")}${toggle("missionConquest","NPA planet attack possible by Econ 10 and before next economy")}${toggle("missionHumanOutside","More than one human combat ship outside home")}${toggle("missionWait","Waiting adds more ships before economy")}</div>${numberField("missionEligible","Nearby ships able to reach NPA before economy")}`;
 bindToggles(el);stepify(el);
}
$("missionReview").onclick=()=>{
 const entries=[];
 if(!game.researchBoxes.NPA&&game.specialRP<3&&isOn("missionNpaAvailable"))entries.push({code:"7.9.1R",title:"Gain NPA RP",ship:"Nearest eligible ship in Replicator space",target:"Nearest NPA planet",order:"Detach and attack. Self-Preservation applies until arrival."});
 if(isOn("missionHuman"))entries.push({code:"7.9.2R",title:"Gain Human RP",ship:"One eligible ship",target:"Human force yielding new RP",order:"Only if normal movement would not already attack the human. Split off from fleet if necessary."});
 if(isOn("missionColonise"))entries.push({code:"7.9.3R",title:"Colonise undefended planet",ship:"One eligible ordinary ship",target:"Undefended planet",order:isOn("missionColoniseNow")?"Colonise immediately; record on the colony register.":"Move toward planet, subject to Self-Preservation."});
 if(game.mapSize!=="small"&&game.turn<=10&&!isOn("missionHumanOutside")&&isOn("missionConquest")&&countValue("missionEligible")>=10)entries.push({code:"7.9.4R",title:"Conquer NPA planet",ship:"All eligible ships in home space or one hex beyond",target:"NPA planet",order:isOn("missionWait")?"Wait for the maximum force before the next Economic Phase.":"Place fleet marker on target. Only send ships that can reach before economy."});
 $("missionQuickResult").innerHTML=entries.length?`<div class="result"><h3>Mission orders</h3>${entries.map(e=>`<div class="ship-card"><span class="ship-icon">◆</span><div><b>${e.title}</b><small>${e.ship} → ${e.target}</small><p>${e.order}</p></div></div>`).join("")}<button id="saveMissions" class="primary full">Record eligible missions</button></div>`:"<div class='result'>No eligible missions. Continue normal movement.</div>";
 if($("saveMissions"))$("saveMissions").onclick=()=>{let n=0;for(const e of entries){if(!game.missions.some(m=>m.code===e.code&&m.status==="Assigned")){game.missions.push({...e,id:Date.now()+"-"+e.code,turn:game.turn,status:"Assigned"});n++;}}log(n+" new mission(s) recorded.");refresh();$("saveMissions").disabled=true;};
};
function renderBattleGuide(){
 const p=$("battleGuideContent");p.innerHTML=`<div class="diagram"><svg viewBox="0 0 320 110" role="img" aria-label="Illustrated generic ship token showing attack class, strength, defense, hull and tactics"><rect x="24" y="10" width="110" height="90" rx="8" fill="#24384b" stroke="#b6f36a"/><path d="M79 20 L94 55 79 48 64 55 Z" fill="#b6f36a"/><text x="34" y="79" fill="#edf3fb" font-size="18">D6</text><text x="79" y="79" fill="#edf3fb" font-size="18">2</text><text x="112" y="79" fill="#edf3fb" font-size="18">2</text><text x="110" y="29" fill="#edf3fb" font-size="11">0</text><g stroke="#9aabc1" fill="none"><path d="M48 83 L150 94"/><path d="M84 75 L150 66"/><path d="M118 75 L150 40"/><path d="M116 25 L150 16"/></g><g fill="#edf3fb" font-size="11"><text x="155" y="98">D = class, 6 = attack</text><text x="155" y="69">2 = defense</text><text x="155" y="43">2 = hull size</text><text x="155" y="19">0 = tactics</text></g></svg><p>Illustrative token, not an actual counter. The hull size measures construction cost; Type XIII/XV require four damage to destroy.</p></div>
 <h3>Combat sequence</h3><ol class="guide-order"><li>Reveal ships and applicable technology; convert all unrevealed Replicator hulls.</li><li>Determine cloaking / scan availability, sweep mines, then resolve unswept mines. If wiped out before battle, no encounter RP for ships or technology that would have fought.</li><li>Human may screen up to the difference in combat ships. Replicators never screen; SW and Scan can only be targeted when human has more ships.</li><li>Count unscreened combat units (not Mines): twice as many grants +1 attack. Recheck each firing round.</li><li>Fire A → B → C → D → E; higher tactics first within class; defender wins ties. In asteroids or nebulae all ordinary ships fire as E.</li><li>Attack plus applicable tech and bonus minus target defense and tech gives hit number; roll at or below it, natural 1 hits. Apply damage to one ship until destroyed.</li><li>After first firing round retreat instead of firing when eligible; Replicators retreat if human hulls ≥ 3× theirs (base = 6), flagship after 2 damage, explorers at earliest opportunity. Repair surviving ships when combat ends.</li></ol>
 <h3>Replicator target priorities</h3><p>PD targets Fighters first; Scan targets cloaked ships first. Then lowest hull size → lowest defense → highest attack → not fired yet.</p>
 <h3>Terrain & special modifiers</h3><p>Asteroids: ignore Attack technology, class E; Nebula: ignore Defense and Cloaking technology, class E. Hull-1 Replicator ships against Titans gain +1 attack, may receive Fleet Size Bonus, and hit on natural 1. Improved Gunnery: Type V +1 attack, tactics +1 after 4 active RP, Flagship/Type XIII/XV Second Salvo.</p>
 <h3>Current ship values · ${game.rp} active RP</h3>${showFleet(Object.fromEntries(SR.TYPES.filter(t=>t.rp===undefined||t.rp<=game.rp).map(t=>[t.name,1])))}<p class="muted">Sources: MRB chapters 5, 16–18, 29; MSB 7.11; original GMT Replicator Production Sheet (2018).</p>`;
}
function hexDiagram(){
 const points=(x,y)=>Array.from({length:6},(_,i)=>{const a=Math.PI/180*(60*i-30);return (x+24*Math.cos(a)).toFixed(1)+","+(y+24*Math.sin(a)).toFixed(1)}).join(" ");
 const nodes=[{x:55,y:93,t:"2 DD",c:"#82485b"},{x:97,y:93,t:"3 DD",c:"#82485b"},{x:76,y:129,t:"",c:"#263a53"},{x:118,y:129,t:"",c:"#263a53"},{x:34,y:129,t:"",c:"#263a53"},{x:55,y:165,t:"REP",c:"#536c42"},{x:97,y:165,t:"SAFE",c:"#314a37"},{x:139,y:165,t:"",c:"#263a53"},{x:76,y:201,t:"HOME",c:"#263a53"}];
 return `<div class="diagram"><svg viewBox="0 0 320 230" role="img" aria-label="Original schematic of the Replicator self-preservation example: three hulls face two and three destroyers"><defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="#b6f36a"/></marker></defs>${nodes.map(n=>`<polygon points="${points(n.x,n.y)}" fill="${n.c}" stroke="#8093a8"/><text x="${n.x}" y="${n.y+4}" text-anchor="middle" fill="#edf3fb" font-size="10">${n.t}</text>`).join("")}<path d="M50 144 L41 123 L50 111" stroke="#b6f36a" stroke-width="3" fill="none" marker-end="url(#arrow)"/><path d="M78 166 L92 166" stroke="#b6f36a" stroke-width="3" fill="none" marker-end="url(#arrow)"/><g fill="#edf3fb" font-size="11"><text x="166" y="73">3 Replicator Hulls</text><text x="166" y="91">2 DD: inferior — attack</text><text x="166" y="108">3 DD: equal</text><text x="166" y="125">Combined 5: superior</text><text x="166" y="154">If unable to attack,</text><text x="166" y="171">avoid combined range.</text><text x="166" y="188">Retreat if necessary.</text></g></svg><p>Movement example · MSB 7.8.4. This is a schematic; verify legal movement and combined enemy reach on your board.</p></div>`;
}
$("hexGuide").innerHTML=hexDiagram();
const moveOld=movementDecision;
// Keep board fields but progressively show the first applicable priorities.
const mq=$("moveQuestions");mq.addEventListener("change",()=>{if($("moveMode").value!=="fleet")return;const phase=["fleetP1","fleetP2","fleetP3","fleetNpa","fleetP5Targets"];let hit=false;for(const id of phase){const x=$(id);if(!x)continue;const parent=x.closest(".field");parent.hidden=hit;if(!hit&&x.value==="yes")hit=true;}});
const oldEconomy=runEconomy;
$("economyFab").onclick=async()=>{if(game.activeBattle){toast("Record the active battle before economy.");return;}if($("economyFab").disabled)return;$("economyFab").disabled=true;try{SR.activate(game);game.priorEncounters={...(game.priorEncounters||{}),...(game.newEncounterHistory||{})};game.newEncounterHistory=null;game.minesSwept+=SR.int(game.pendingSweeps);game.pdFightersKilled+=SR.int(game.pendingPD);game.pendingSweeps=game.pendingPD=0;await oldEconomy();}finally{$("economyFab").disabled=false;}};
renderFormationQuestions();renderMovementQuestions();
function chooseDepletion(candidates){return new Promise(resolve=>{const o=$("confirmOverlay");$("confirmTitle").textContent="Choose closest colony";$("confirmEyebrow").textContent="COLONY DEPLETION";$("confirmMessage").textContent="Full colonies first. Choose the closest eligible non-Homeworld colony on the board.";$("confirmDetails").classList.add("hidden");$("confirmAccept").classList.add("hidden");$("confirmCancel").textContent="Cancel";const choices=document.createElement("div");choices.className="choice-grid";for(const c of candidates){const b=document.createElement("button");b.type="button";b.className="choice";b.textContent=c.name+" · "+CE.colonyLabel(c);b.onclick=()=>done(c);choices.append(b);}$("confirmMessage").after(choices);o.classList.remove("hidden");const done=c=>{choices.remove();$("confirmAccept").classList.remove("hidden");$("confirmCancel").onclick=null;o.classList.add("hidden");resolve(c);};$("confirmCancel").onclick=()=>done(null);});}
$("recordMineral").onclick=()=>{const v=countValue("mineralCP");if(!v){toast("Enter the printed Mineral value.");return;}game.cp+=v;$("mineralCP").value=0;log("Mineral recovered: +"+v+" CP");refresh();};
stepify($("gameScreen"));
$("fleetCompare").innerHTML=numberField("compareRep","Replicator combat hulls (all reachable)")+numberField("compareHuman","Human combat hulls, excluding bases and mines")+numberField("compareBase","Human bases")+numberField("compareMine","Human mines")+ '<button id="compareButton" class="primary full">Compare forces</button><p id="compareResult"></p>';
stepify($("fleetCompare"));
$("compareButton").onclick=()=>{const r=countValue("compareRep"),h=countValue("compareHuman")+6*countValue("compareBase")+1.5*countValue("compareMine");$("compareResult").textContent=`${r} vs ${h} Hulls: ${!r&&!h?"No forces":r>=1.25*h?"Human inferior":h>=1.25*r?"Human superior":"Equal"}. Mines cannot move to attack; omit mines when assessing threats to the Replicator fleet.`;};
const baseColony=renderColonyOperations;
renderColonyOperations=function(){baseColony();if(!game)return;const rows=$("colonyRegister").querySelectorAll(".fleet-item");game.colonyRecords.forEach((c,i)=>{const el=rows[i];if(!el||c.destroyed||!c.planetPresent)return;const b=document.createElement("button");b.className="secondary small";b.textContent="Update";b.onclick=()=>{openColonyUpdate(c);};el.append(b);});};
function openColonyUpdate(c){const area=document.createElement("div");area.className="choice-grid";const o=$("confirmOverlay");$("confirmTitle").textContent=c.name;$("confirmEyebrow").textContent="COLONY STATE";$("confirmMessage").textContent="Record confirmed physical board state.";$("confirmDetails").classList.add("hidden");$("confirmAccept").classList.add("hidden");$("confirmCancel").textContent="Close";const done=()=>{area.remove();$("confirmAccept").classList.remove("hidden");$("confirmCancel").onclick=null;o.classList.add("hidden");refresh();};for(const [label,act] of [["Bombardment hit",()=>CE.stepHit(c)],["Anti-Replicator hit",()=>CE.stepHit(c,{antiRepTransport:true})],["Titan destroys planet",()=>CE.stepHit(c,{titan:true})],[c.blockaded?"Lift blockade":"Mark blockaded",()=>{c.blockaded=!c.blockaded;}],["Correct growth +1",()=>{if(c.stage!=="full")c.stage=({start:"1","1":"3","3":"full"})[c.stage]||c.stage;}]]){
const b=document.createElement("button");b.type="button";b.className="choice";b.textContent=label;b.onclick=()=>{act();if(c.homeworld&&c.destroyed){game.gameOver=true;game.gameResult="Human victory";}log(c.name+": "+label);done();};area.append(b);}$("confirmMessage").after(area);$("confirmCancel").onclick=done;o.classList.remove("hidden");}
const renderWithLedger=render;
render=function(){renderWithLedger();if(!game)return;
 $("scenarioLabel").textContent=(game.mapSize==="large"?"LARGE":game.mapSize==="small"?"SMALL":"STANDARD");
 $("alienCard").disabled=!game.alienCards;
 const rows=[["Ships",SR.SHIP_GROUPS.flatMap(g=>g.keys)],["Advanced ships",SR.ADVANCED_GROUPS.flatMap(g=>g.keys)],...Object.entries(techRows).map(([label,v])=>[label,v.map(n=>label+" "+n)])];
 const box=(key,label=key)=>`<button type="button" class="toggle ledger-box" data-rp-box="${escapeHtml(key)}" aria-pressed="${!!game.researchBoxes[key]}">${escapeHtml(label.replace(/^Ship |^Advanced /,""))}</button>`;
 const checked=rows.flatMap(r=>r[1]).filter(k=>game.researchBoxes[k]).length;
 const ledger=$("rpLedger"),wasOpen=ledger.querySelector("details")?.open;
 ledger.innerHTML=`<details class="more-info" ${wasOpen?"open":""}><summary>Production sheet · ${checked} of 22 encounter boxes marked</summary><div class="details-content"><p class="muted">Encounter rows match the 2018 sheet. Use these marked boxes to reconcile old saves; editing a box does not change the RP total. Use RP +/− to reconcile the total separately.</p>${game.researchNeedsReview?'<div class="callout">Older save: verify the marked boxes, especially Titan and advanced ships. Previous RP totals have been preserved.</div>':""}${rows.map(([label,keys])=>`<h4>${escapeHtml(label)}</h4><div class="toggle-grid">${keys.map(k=>box(k)).join("")}</div>`).join("")}<h4>Other research sources</h4><p>Purchased / difficulty boxes: ${game.rpPurchases}/5 · Advanced Research advantage: ${game.advantage==="research"?1:0} · Special: ${game.specialRP}/3</p><p>Specialist unlocks: PD, Scan and SW are already available in solo play. Upgrades: ${game.pdFightersKilled>=3?"PD A7":"PD A6"} and SW ${game.minesSwept>=3?2:1}.</p><button id="markPrevious" class="secondary">Mark selected encounter as previously earned</button>${game.researchNeedsReview?'<button id="confirmLedgerReview" class="secondary">Confirm ledger reconciled</button>':""}</div></details>`;
 ledger.querySelectorAll("[data-rp-box]").forEach(b=>b.onclick=()=>{const k=b.dataset.rpBox;if(game.researchBoxes[k])delete game.researchBoxes[k];else game.researchBoxes[k]=true;log("Manual ledger correction: "+k);refresh();});
 $("markPrevious").onclick=()=>{const r=game.rp,p=game.pendingRP;applyEncounter("research",false);game.rp=r;game.pendingRP=p;refresh();};
 if($("confirmLedgerReview"))$("confirmLedgerReview").onclick=()=>{game.researchNeedsReview=false;refresh();};
};


$("advanceResearch").onclick=()=>$("activateResearch").click();
const renderPending=render;
render=function(){renderPending();if(!game)return;const pending=!!(game.pendingRP||game.pendingSweeps||game.pendingPD||game.newEncounterHistory);$("pendingBar").classList.toggle("hidden",!pending);$("pendingText").textContent=game.pendingRP?game.pendingRP+" newly earned RP · available next player turn":"New encounter / specialist improvement · available next player turn";};
const oldReview=showReview;
showReview=function(){oldReview();if(!$("initiativeChoice")){const el=document.createElement("div");el.id="initiativeChoice";el.className="callout";el.innerHTML="<b>Initiative for the next round</b>"+toggle("humanInitiative","Human paid 15 CP",false);$("economyActions").before(el);bindToggles(el);}
$("advanceTurn").onclick=async()=>{game.initiative=isOn("humanInitiative")?"human":"replicators";await advanceTurn();if(!pending){$("initiativeChoice")?.remove();refresh();}};};

for(const [id,key] of [["raidersEncountered","raider"],["minesEncountered","mine"],["fightersEncountered","fighter"]]){const old=$(id).onchange;$(id).onchange=()=>{old();game.priorEncounters=game.priorEncounters||{};game.priorEncounters[key]=$(id).checked;refresh();};}

for(const panel of document.querySelectorAll(".section-panel")){const back=document.createElement("button");back.type="button";back.className="quiet small";back.textContent="← Command deck";back.onclick=()=>{panel.classList.remove("open");document.querySelector(".dashboard-panel").scrollIntoView({behavior:"smooth",block:"start"});};panel.prepend(back);}
