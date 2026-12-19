const $=id=>document.getElementById(id), KEY="replicator-command-v2";
let game=null, logEntries=[], diceLog=[], pending=null, lastMissionAssignments=[];
const CE=window.ReplicatorColonyEngine;
const difficultyText={
 easy:"Easy: the human player starts with two additional Colony Ships. Replicator starting forces are unchanged.",
 normal:"Normal: no starting adjustments.",
 hard:"Hard: Replicators start with +2 Hull Points and +1 free RP.",
 impossible:"Impossible: Replicators start with +3 Hull Points and +2 free RPs."
};
function rollDie(sides=10,purpose="Unspecified roll"){
 const result=Math.floor(Math.random()*sides)+1;
 const entry={id:diceLog.length+1,turn:game?.turn??null,phase:document.querySelector(".section-panel.open")?.id||"economic",purpose,sides,result,rolledAt:new Date().toISOString()};
 diceLog.push(entry);save();renderDiceLog();const count=$("logCount");if(count)count.textContent=String(logEntries.length+diceLog.length);return result;
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function save(){
 if(!game)return;
 try{
  const payload=JSON.stringify({game,logEntries,diceLog,savedAt:new Date().toISOString()});
  localStorage.setItem(KEY,payload);
  const status=$("saveStatus");if(status)status.textContent="Saved on this device";
  return true;
 }catch(e){console.error("Campaign save failed",e);const status=$("saveStatus");if(status)status.textContent="Save failed — check browser storage";return false;}
}
function log(text){logEntries.unshift({turn:game.turn,text,when:new Date().toLocaleTimeString()});save();const el=$("eventLog");if(el)el.innerHTML=logEntries.map(e=>`<div class="fleet-item"><div><b>Round ${e.turn}</b><small>${escapeHtml(e.text)}</small></div><small>${escapeHtml(e.when||"")}</small></div>`).join("");const count=$("logCount");if(count)count.textContent=String(logEntries.length+diceLog.length)}

function appConfirm({title="Confirm action",eyebrow="CAMPAIGN CONFIRMATION",message="",details="",confirmLabel="Confirm",cancelLabel="Cancel",danger=false}={}){
 return new Promise(resolve=>{
  const overlay=$("confirmOverlay"),titleEl=$("confirmTitle"),eyebrowEl=$("confirmEyebrow"),messageEl=$("confirmMessage"),detailsEl=$("confirmDetails"),ok=$("confirmAccept"),cancel=$("confirmCancel");
  titleEl.textContent=title;eyebrowEl.textContent=eyebrow;messageEl.textContent=message;detailsEl.textContent=details;detailsEl.classList.toggle("hidden",!details);
  ok.textContent=confirmLabel;cancel.textContent=cancelLabel;ok.classList.toggle("danger",danger);ok.classList.toggle("primary",!danger);overlay.classList.remove("hidden");
  const finish=value=>{overlay.classList.add("hidden");ok.removeEventListener("click",yes);cancel.removeEventListener("click",no);overlay.removeEventListener("click",outside);document.removeEventListener("keydown",escape);resolve(value)};
  const yes=()=>finish(true),no=()=>finish(false),outside=e=>{if(e.target===overlay)no()},escape=e=>{if(e.key==="Escape")no()};
  ok.addEventListener("click",yes);cancel.addEventListener("click",no);overlay.addEventListener("click",outside);document.addEventListener("keydown",escape);cancel.focus();
 });
}
function toast(t){$("toast").textContent=t;$("toast").classList.remove("hidden");setTimeout(()=>$("toast").classList.add("hidden"),2200)}
$("setupDifficulty").onchange=()=>{$("difficultyDescription").textContent=difficultyText[$("setupDifficulty").value]};
function startGame(){
 const d=$("setupDifficulty").value,adv=$("setupAdvantage").value;
 const startingColonies=1; // Replicators begin with their Homeworld only.
 const bonus=d==="hard"?{hulls:2,rp:1}:d==="impossible"?{hulls:3,rp:2}:{hulls:0,rp:0};
 game={turn:1,cp:adv==="capitol"?10:0,hulls:6+bonus.hulls,rp:bonus.rp+(adv==="research"?1:0),mapSize:$("setupMap").value,alienCards:$("setupAlien").value==="yes",initiative:$("setupInitiative").value,pendingRP:0,gameOver:false,gameResult:null,colonyRecords:CE.normalize(null,startingColonies),lastBombardment:null,bombardmentHistory:[],nearestRepColonyId:null,pdFightersKilled:0,pdImprovedFromTurn:null,combatBattle:null,moveTech:adv==="fast"?3:2,colonies:startingColonies,difficulty:d,advantage:adv,flagship:$("setupFlagship").value==="yes",homeExplored:$("setupHomeState").value==="explored",deepExplored:false,mineralsRemain:true,explorationTech:false,explorationShips:0,allExplorersLost:false,npaEncountered:false,raidersEncountered:false,minesEncountered:false,fightersEncountered:false,fleets:[],missions:[],firstFleetFormed:false,economicDoneTurn:0,pendingFleet:false,notes:[]};
 logEntries=[];diceLog=[];if(game.homeExplored){game.pendingFleet=true;game.notes.push("Home System marked fully explored at setup. First Fleet formation is due at the start of the Fleet movement procedure.");}
 $("setupScreen").classList.add("hidden");$("gameScreen").classList.remove("hidden");$("economyFab").classList.remove("hidden");renderMovementQuestions();render();renderDiceLog();$("logCount").textContent="0";if(typeof renderGuidedCombat==="function")renderGuidedCombat();save();
 log("Campaign started. Difficulty: "+d.toUpperCase()+". Replicator starting Hull Points: "+game.hulls+"; free RPs: "+game.rp+". Starting CP: "+game.cp+".");
}
$("startGame").onclick=startGame;
function render(){
 if(!game)return;
 $("gameTitle").textContent=game.gameOver?(game.gameResult||"GAME OVER").toUpperCase():"ROUND "+game.turn;$("difficultyLabel").textContent=game.difficulty.toUpperCase();
 $("cpDisplay").textContent=game.cp;$("hullDisplay").textContent=game.hulls;$("fleetDisplay").textContent=game.fleets.length;$("fleetHeadingCount").textContent=game.fleets.length;$("rpDisplay").textContent=game.rp;if($("pendingRPDisplay"))$("pendingRPDisplay").textContent=Number(game.pendingRP)>0?`+${game.pendingRP} next player turn`:"";
 $("homeExplored").checked=game.homeExplored;$("deepExplored").checked=game.deepExplored;$("mineralsRemain").checked=game.mineralsRemain;$("allExplorersLost").checked=game.allExplorersLost;
 $("npaEncountered").checked=game.npaEncountered;$("raidersEncountered").checked=game.raidersEncountered;$("minesEncountered").checked=game.minesEncountered;$("fightersEncountered").checked=game.fightersEncountered;
  renderColonyOperations();
 $("explorationSummary").textContent=(game.homeExplored?"Home System explored":"Home System not fully explored")+" · "+game.explorationShips+" Exploration ship(s) · "+(game.deepExplored?"Deep Space explored":"Deep Space not fully explored");
 $("techSummary").textContent="Move "+game.moveTech+" · "+(game.explorationTech?"Exploration acquired":"Exploration not acquired");
 $("fleetFormationNotice").classList.toggle("hidden",!(game.homeExplored&&!game.firstFleetFormed));
 $("fleetFormationNotice").innerHTML="<b>First Fleet formation due.</b><p>The Home System is fully explored. Follow 7.7.2R and place the first Fleet marker in the area specified by the rule, then record it here.</p>";
 $("fleetList").innerHTML=game.fleets.length?game.fleets.map(f=>`<div class="fleet-item"><div><b>${escapeHtml(f.name)}</b><small>${escapeHtml(f.trigger)} · ${escapeHtml(f.mission||"Mission not assigned")}</small></div><button class="quiet small" data-delete-fleet="${f.id}">Remove</button></div>`).join(""):'<p class="muted">No Fleets recorded. A group of ships is not a Fleet until a Fleet marker is placed under the rules.</p>';
 const missionList=$("missionRegister");if(missionList)missionList.innerHTML=(game.missions||[]).length?game.missions.map(m=>`<div class="fleet-item"><div><b>${escapeHtml(m.title)}</b><small>${escapeHtml(m.ship||"Assigned ship")} · ${escapeHtml(m.target||"Target not specified")} · Round ${m.turn}</small></div><span class="pill">${escapeHtml(m.status||"Assigned")}</span></div>`).join(""):'<p class="muted">No special Missions assigned.</p>';
 document.querySelectorAll("[data-delete-fleet]").forEach(b=>b.onclick=()=>{const removed=game.fleets.find(f=>f.id===b.dataset.deleteFleet);game.fleets=game.fleets.filter(f=>f.id!==b.dataset.deleteFleet);render();log((removed?.name||"Fleet")+" removed from the register.");save()});
 if($("eventLog"))$("eventLog").innerHTML=logEntries.slice(0,8).map(e=>`<div class="fleet-item"><div><b>Round ${e.turn}</b><small>${escapeHtml(e.text)}</small></div><small>${escapeHtml(e.when||"")}</small></div>`).join("")||"<p class=muted>No events recorded yet.</p>";
 $("turnStatus").textContent=game.economicDoneTurn===game.turn?"ECONOMY PROCESSED":"IN PROGRESS";
 $("logCount").textContent=String(logEntries.length+diceLog.length);
}
function renderDiceLog(){
 const el=$("diceLog");if(!el)return;
 el.innerHTML=diceLog.length?diceLog.slice().reverse().map(d=>`<div class="dice-entry"><div><b>Round ${d.turn??"—"} · 1d${d.sides}</b><small>${escapeHtml(d.purpose)}</small><small>${escapeHtml(new Date(d.rolledAt).toLocaleString())}</small></div><strong>${d.result}</strong></div>`).join(""):'<p class="muted">No dice have been rolled.</p>';
}
function exportDiceLog(){
 if(!diceLog.length){toast("There are no dice rolls to export.");return;}
 const rows=[["ID","Turn","Phase","Purpose","Die","Result","Timestamp"],...diceLog.map(d=>[d.id,d.turn,d.phase,d.purpose,`1d${d.sides}`,d.result,d.rolledAt])];
 const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="replicator-dice-roll-log.csv";a.click();URL.revokeObjectURL(url);
}
$("exportDiceLog").onclick=exportDiceLog;

["homeExplored","deepExplored","mineralsRemain","allExplorersLost","npaEncountered","raidersEncountered","minesEncountered","fightersEncountered"].forEach(id=>$(id).onchange=()=>{game[id]=$(id).checked; if(id==="homeExplored"&&game.homeExplored){game.pendingFleet=true;if(!game.firstFleetFormed)toast("First Fleet formation is now due. Check the Fleet Formation Controller.");}render();save()});
$("recordMineral").onclick=()=>{const n=prompt("CP value of the Mineral discovered? Enter its printed value:");if(n===null)return;const v=Number(n);if(!Number.isFinite(v)||v<=0){toast("Enter a positive Mineral value.");return}game.cp+=v;log("Mineral recovered: +"+v+" CP. CP balance is now "+game.cp+".");render()};
$("addFleet").onclick=()=>{const trigger=prompt("Why was this Fleet formed? (e.g. First Fleet after Home System exploration)");if(!trigger)return;const mission=prompt("Fleet mission (optional):")||"No specific mission recorded";const id=String(Date.now());game.fleets.push({id,name:"Fleet "+(game.fleets.length+1),trigger,mission,type:game.firstFleetFormed?"additional":"first"});if(!game.firstFleetFormed)game.firstFleetFormed=true;game.pendingFleet=false;log("Recorded "+game.fleets[game.fleets.length-1].name+": "+trigger+". Physical Fleet marker placement confirmed by player.");render()};
function openTab(name){document.querySelectorAll(".section-panel").forEach(x=>x.classList.remove("open"));$(name).classList.add("open");$(name).scrollIntoView({behavior:"smooth",block:"start"})}

function switchView(name){
 document.querySelectorAll(".app-view").forEach(v=>{v.classList.toggle("active",v.id===name);v.classList.toggle("hidden",v.id!==name)});
 document.querySelectorAll(".view-tab").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
 if(name==="logsView"){renderDiceLog();const el=$("eventLog");if(el)el.innerHTML=logEntries.map(e=>`<div class="fleet-item"><div><b>Round ${e.turn}</b><small>${escapeHtml(e.text)}</small></div><small>${escapeHtml(e.when||"")}</small></div>`).join("")||"<p class=muted>No events recorded yet.</p>";}
}
document.querySelectorAll(".view-tab").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));

document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>openTab(b.dataset.go));

async function completeColonyDepletion(){
 const candidates=CE.depletionCandidates(game.colonyRecords||[]);
 if(!candidates.length){toast("No eligible Replicator Colony is available for depletion.");return true;}
 const selected=await chooseDepletion(candidates);
 if(!selected)return false;
 if(!await appConfirm({title:"Deplete Colony",eyebrow:"ECONOMIC PHASE · RULE 29.3.1R",message:`Remove ${selected.name} from the Colony Register?`,details:"This also represents removing the Colony and planet from the physical board. This action cannot be automatically undone.",confirmLabel:"Deplete Colony",danger:true}))return false;
 const result=CE.deplete(game.colonyRecords,selected.id);
 game.colonyRecords=result.colonies;syncColonyCount();
 log("Colony depletion completed: "+selected.name+" removed under rule 29.3.1R.");
 render();save();
 return true;
}
async function runEconomy(){
 if(game.gameOver){toast(game.gameResult||"This campaign has ended.");return}
 if(game.economicDoneTurn===game.turn){showProcessed();return}
 if(game.turn>=(game.advantage==="green"?13:10)&&!(await completeColonyDepletion()))return;SoloRules.activate(game);
 const events=[];let hullProduced=0,explorersCreated=0;let coloniesAtStart=game.colonies;
 // 7.4r first Economic Phase after Home System completion.
 const homeTrigger=game.homeExplored&&!game.explorationTech;
 if(homeTrigger){
  game.explorationTech=true;explorersCreated=3;game.explorationShips+=3;
  const coloniesUsed=Math.min(3,game.colonies);
  hullProduced=Math.max(0,game.colonies-coloniesUsed);
  events.push({title:"Home System exploration completed",body:"Receive Exploration technology at no cost and create three Exploration ships. Place one at each of the three Full Colonies closest to unexplored Deep Space.",detail:"3 Exploration ships created. Full Replicator Colonies recorded: "+game.colonies+". Place one ship at each of the three qualifying Full Colonies; if fewer than three exist, resolve the placement using the physical board and rules. "+hullProduced+" Hull(s) produced by other colonies."});
 }else if(game.deepExplored&&game.explorationShips>0){
  hullProduced=game.colonies;
  events.push({title:"Return exploration ships",body:"Move to the nearest Replicator Colony; record each conversion only upon arrival.",detail:"Each returned explorer becomes 2 ordinary Hulls."});
 }else if(game.explorationShips===0&&!game.deepExplored&&game.explorationTech){
  game.explorationShips=1;game.allExplorersLost=false;
  hullProduced=Math.max(0,game.colonies-1);
  events.push({title:"Replace eliminated Exploration ships",body:"Create one Exploration ship at the Full Replicator Colony closest to unexplored Deep Space instead of the Hull that Colony would normally produce.",detail:"1 Exploration ship created; "+hullProduced+" Hull(s) produced by other colonies."});
 }else{
  hullProduced=game.colonies;
  events.push({title:"Hull production",body:"Each Full Replicator Colony produces one Hull, including the Homeworld.",detail:hullProduced+" Hull Point(s) added."});
 }
 const homeFull=game.colonyRecords.some(c=>c.homeworld&&c.stage==="full"&&!c.destroyed);const extraHome=homeFull?((game.rp>=12?1:0)+(game.advantage==="capitol"&&game.turn%2===1?1:0)):0; hullProduced+=extraHome;game.hulls+=hullProduced;if(extraHome)events.push({title:"Homeworld bonus",body:"Additional Homeworld production from research or Empire Advantage.",detail:extraHome+" extra Hull(s)."});
 if(homeTrigger)events[0].detail += " Hull production adjusted because colonies used to place Exploration ships do not also produce a Hull.";
 // 7.12.1r development purchase
 let purchase=null,die=null;
 const phase=game.turn,cpBefore=game.cp;if([8,16].includes(phase)&&game.moveTech<7){game.moveTech++;events.push({title:"Free Move technology",body:"Master Rule Book 29.2.1r",detail:"Move "+game.moveTech});}
 if(phase<=3){
  if(game.cp>=8){game.cp-=8;game.hulls+=1;purchase="One extra Hull at the Homeworld (8 CP).";events.push({title:"Economic phase "+phase+" purchase",body:"During Economic Phases 1–3, buy one extra Hull at the Homeworld if sufficient CP is available.",detail:"Purchased 1 Hull for 8 CP."})}
  else events.push({title:"Economic phase "+phase+" purchase",body:"The standard purchase is one extra Hull at the Homeworld for 8 CP.",detail:"Skipped: only "+game.cp+" CP available; insufficient CP."});
 }else{
  let branchDone=false;
  if(game.advantage==="fast"&&game.moveTech<=5&&game.cp>=15){
   game.cp-=15;game.moveTech++;purchase="Next Move technology level ("+(game.moveTech)+") for 15 CP.";branchDone=true;
   events.push({title:"Fast Replicators advantage",body:"Move technology is 5 or lower: buy the next Move technology level.",detail:"Move "+game.moveTech+" purchased for 15 CP."});
  }else if(game.advantage==="research"&&game.cp>=25&&game.rp+game.pendingRP<15&&game.rpPurchases<5){
   game.cp-=25;game.rp++;game.rpPurchases++;purchase="One RP for 25 CP.";branchDone=true;
   events.push({title:"Advanced Research Replicators advantage",body:"Buy one RP for 25 CP.",detail:"1 RP purchased for 25 CP."});
  }else if(game.advantage==="capitol"&&game.cp>=8){
   game.cp-=8;game.hulls++;purchase="One extra Hull at the Homeworld for 8 CP.";branchDone=true;
   events.push({title:"Replicator Capitol advantage",body:"Buy one extra Hull at the Homeworld.",detail:"1 Hull purchased for 8 CP."});
  }
  if(!branchDone&&game.cp>=8&&(["none","green","gunnery"].includes(game.advantage)||(game.advantage==="fast"&&game.moveTech>5))){
   die=rollDie(10,"Economic development purchase (7.12.1R)");events.push({title:"Development purchase die roll",body:"No applicable Empire Advantage purchase was made. Roll 1d10 because at least 8 CP are available.",detail:"Die roll: "+die+"."});
   if(die<=4){game.cp-=8;game.hulls++;purchase="One extra Hull at the Homeworld for 8 CP.";events.push({title:"Purchase result: Hull",body:"Roll 1–4: buy one extra Hull and place it at the Homeworld.",detail:"1 Hull purchased for 8 CP."})}
   else if(die<=8){
    const cost=game.advantage==="research"?25:30;
    if(game.cp>=cost&&game.rp+game.pendingRP<15&&game.rpPurchases<5){game.cp-=cost;game.rp++;game.rpPurchases++;purchase="One RP for "+cost+" CP.";events.push({title:"Purchase result: Research",body:"Roll 5–8: buy one RP.",detail:"1 RP purchased for "+cost+" CP."})}
    else if(game.deepExplored&&!game.mineralsRemain&&game.cp>=8){game.cp-=8;game.hulls++;purchase="Fallback Hull at the Homeworld for 8 CP.";events.push({title:"Endgame fallback purchase",body:"Deep Space is fully explored, no Minerals remain, and the required development purchase cannot be made. Buy one Hull instead.",detail:"1 Hull purchased for 8 CP."})}
    else events.push({title:"Purchase result: Research",body:"Roll 5–8 selected an RP purchase, but the Replicators do not have enough CP.",detail:"Required: "+cost+" CP. Available: "+game.cp+" CP. No purchase made; CP retained."});
   }
   else{
    const cost=game.advantage==="fast"?15:20;
    if(game.cp>=cost&&game.moveTech<7){game.cp-=cost;game.moveTech++;purchase="Next Move technology level for "+cost+" CP.";events.push({title:"Purchase result: Move technology",body:"Roll 9–10: buy the next level of Move technology.",detail:"Move "+game.moveTech+" purchased for "+cost+" CP."})}
    else if(game.deepExplored&&!game.mineralsRemain&&game.cp>=8){game.cp-=8;game.hulls++;purchase="Fallback Hull at the Homeworld for 8 CP.";events.push({title:"Endgame fallback purchase",body:"Deep Space is fully explored, no Minerals remain, and the required development purchase cannot be made. Buy one Hull instead.",detail:"1 Hull purchased for 8 CP."})}
    else events.push({title:"Purchase result: Move technology",body:"Roll 9–10 selected a Move technology purchase, but the Replicators do not have enough CP.",detail:"Required: "+cost+" CP. Available: "+game.cp+" CP. No purchase made; CP retained."});
   }
  }else if(!branchDone&&game.cp<8){
   let body="No purchase: insufficient CP for an 8 CP purchase.";
   if(game.deepExplored&&!game.mineralsRemain)body+=" Deep Space is fully explored and no Minerals remain; the special 8 CP Hull purchase cannot be made until sufficient CP is available.";
   events.push({title:"Development purchase",body,detail:"No CP deducted."});
  }else if(!branchDone){
   events.push({title:"Development purchase",body:"The selected Empire Advantage purchase is not currently available at this technology level or CP balance.",detail:"No purchase made."});
  }
 }
 if(!purchase&&game.deepExplored&&!game.mineralsRemain&&game.cp>=8){game.cp-=8;game.hulls++;events.push({title:"Fallback purchase",body:"Deep Space explored; no minerals remain; required purchase unavailable.",detail:"+1 Hull at Homeworld; −8 CP"});}
 events.push({title:"Fleet register check",body:game.homeExplored&&game.fleets.length===0?"Home System is explored, but no Fleet has been recorded. Check the Ship/Hull Movement flowchart and create the First Fleet during the Movement phase when the required ship position is met.":"Fleet formation and movement are resolved in the Movement phase, not by the Economic Phase.",detail:game.fleets.length+" Fleet(s) currently recorded."});
 events.push({title:"Economic phase complete",body:"All economic decisions and changes have been saved.",detail:"CP: "+cpBefore+" before purchases; "+game.cp+" remaining. Hulls: "+game.hulls+". RPs: "+game.rp+". Move: "+game.moveTech+"."});
 if(homeTrigger&&game.colonies<3)events.push({title:"Board placement check required",body:"Fewer than three Full Replicator Colonies are recorded. The rules call for placing one Exploration ship at each of the three Full Colonies closest to unexplored Deep Space.",detail:"Confirm the actual number and location of Full Colonies on the physical board before completing this step."});
 pending={turn:game.turn,events,die,purchase,cpBefore,cpAfter:game.cp,hulls:game.hulls,rp:game.rp,moveTech:game.moveTech,explorers:game.explorationShips};
 game.economicDoneTurn=game.turn;game.economyReview=pending;save();showReview();
}
function showReview(){
 const e=pending.events;
 $("economyReview").innerHTML=`<div class="review-total"><div><small>ROUND ${pending.turn} ECONOMIC PHASE</small><br><b>CP remaining</b></div><strong>${pending.cpAfter}</strong></div>`+
 e.map((x,i)=>`<div class="review-step"><b>${i+1}. ${escapeHtml(x.title)}</b><p>${escapeHtml(x.body)}</p><div class="detail">${escapeHtml(x.detail)}</div></div>`).join("")+
 `<p class="muted">Dice rolls are generated and saved automatically. Review the physical-board instructions before advancing.</p>`;
 $("economyActions").innerHTML='<button id="advanceTurn" class="primary">Confirm & advance to Round '+(game.turn+1)+'</button><button id="closeReview" class="secondary">Close review</button>';
 $("advanceTurn").onclick=advanceTurn;$("closeReview").onclick=()=>$("economyOverlay").classList.add("hidden");
 $("economyOverlay").classList.remove("hidden");
}
function showProcessed(){pending=pending||game.economyReview||{turn:game.turn,events:[{title:"Already processed",body:"This round's Economic Phase has already been run.",detail:"No additional purchases or dice rolls will be made."}],cpAfter:game.cp};showReview()}
async function advanceTurn(){
 if(!pending||pending.turn!==game.turn||game.economicDoneTurn!==game.turn)return;
 const eligibleGrowth=(game.colonyRecords||[]).some(c=>c.owner==="replicators"&&c.planetPresent&&!c.destroyed&&c.stage!=="full"&&Number(c.formedTurn)<=game.turn);
 if(eligibleGrowth){
  const growthPreview=(game.colonyRecords||[]).filter(c=>c.owner==="replicators"&&c.planetPresent&&!c.destroyed&&c.stage!=="full"&&Number(c.formedTurn)<=game.turn).map(c=>`${c.name}: ${CE.colonyLabel(c)} → ${{start:"1 Colony","1":"3 Colony","3":"Full"}[c.stage]||"next stage"}`).join("\n");
  if(!await appConfirm({title:"Colony Growth",eyebrow:"END OF ECONOMIC PHASE · RULE 29.2.2R",message:"Advance each eligible Replicator Colony by one growth stage. Blockaded Colonies also grow.",details:growthPreview,confirmLabel:"Apply Growth",cancelLabel:"Not Now"}))return;
  const result=CE.growth(game.colonyRecords,game.turn);
  game.colonyRecords=result.colonies;syncColonyCount();
  if(result.events.length)log("Colony growth applied: "+result.events.map(x=>`${x.name} ${x.from} → ${x.to}`).join("; ")+".");
  render();save();
 }
 const old=game.turn;game.turn++;game.economicDoneTurn=old;logEntries.unshift({turn:old,text:"Economic phase completed. Advanced to Round "+game.turn+".",when:new Date().toLocaleTimeString()});const due=Math.max(0,Number(game.pendingRP)||0);if(due>0){const before=game.rp;game.rp=Math.min(15,game.rp+due);game.pendingRP=0;logEntries.unshift({turn:game.turn,text:`${game.rp-before} pending RP from previous-turn battles applied. RP is now ${game.rp}${before+due>15?" (15 RP maximum; excess discarded)":""}.`,when:new Date().toLocaleTimeString()});}pending=null;game.economyReview=null;$("economyOverlay").classList.add("hidden");render();save();toast("Advanced to Round "+game.turn)}
$("economyFab").onclick=runEconomy;$("closeEconomy").onclick=()=>$("economyOverlay").classList.add("hidden");
function renderFormationQuestions(){
 const type=$("formationTrigger").value, q=$("formationQuestions");
 if(type==="first"){
  q.innerHTML='<div class="callout"><b>Rule 7.7.2R — First Fleet</b><p>The First Fleet forms the moment the Replicator Home System is fully explored. Normally, place its marker in the area containing the ship closest to the Exploration ship designated to explore toward the human Home System. If movement remains before the Economic Phase and the marker has not yet been placed, use the special placement instruction in 7.7.2R.</p></div><label class="field">Has the Home System been completely explored?<select id="ffHome"><option value="yes">Yes</option><option value="no">No</option></select></label><label class="field">Has the First Fleet already been recorded?<select id="ffExists"><option value="no">No</option><option value="yes">Yes</option></select></label>';
 }else if(type==="path"){
  q.innerHTML='<div class="callout"><b>Rule 7.7.3R — Separate explored path</b><p>All four conditions must be true: the route is fully explored; reaches the human Home System; is traversable by a Replicator ship; and maintains the required separation from other Replicator Fleets.</p></div><label class="field">Is there a separate fully explored path reaching the human Home System?<select id="fpExplored"><option value="no">No</option><option value="yes">Yes</option></select></label><label class="field">Can a Replicator ship traverse the entire path?<select id="fpTraversable"><option value="no">No</option><option value="yes">Yes</option></select></label><label class="field">Does the path stay at least four areas from every existing Replicator Fleet?<select id="fpDistance"><option value="no">No</option><option value="yes">Yes</option></select></label><label class="field">Are there Replicator ships available that are not already in a Fleet?<select id="fpShips"><option value="no">No</option><option value="yes">Yes</option></select></label>';
 }else{
  q.innerHTML='<div class="callout"><b>Rule 7.7.3R — Human ships near a Replicator Colony</b><p>A new Fleet forms if a human ship is closer to a Replicator Colony than any Replicator Fleet, and no Replicator Fleet is within the rule-defined proximity of that human ship.</p></div><label class="field">Is a human ship closer to a Replicator Colony than any Replicator Fleet?<select id="fhCloser"><option value="no">No</option><option value="yes">Yes</option></select></label><label class="field">Is there no Replicator Fleet within four areas of that human ship?<select id="fhDistance"><option value="no">No</option><option value="yes">Yes</option></select></label><label class="field">Are there Replicator ships available that are not already in a Fleet?<select id="fhShips"><option value="no">No</option><option value="yes">Yes</option></select></label>';
 }
}
$("formationTrigger").onchange=renderFormationQuestions;renderFormationQuestions();
$("checkFormation").onclick=()=>{
 const type=$("formationTrigger").value;let ok=false,reason="",trigger="",mission="";
 if(type==="first"){
  ok=$("ffHome").value==="yes"&&$("ffExists").value==="no"&&!game.firstFleetFormed;
  trigger="First Fleet — Home System fully explored (7.7.2R)";
  mission="Follow the pathfinding Exploration ship until a fully explored path to the human Home System exists; then attack through or defend that path.";
  reason=ok?"The First Fleet is due. Place its physical marker according to rule 7.7.2R, then confirm registration.":"The First Fleet cannot be created: the Home System is not fully explored, or the First Fleet already exists.";
 }else if(type==="path"){
  ok=["fpExplored","fpTraversable","fpDistance","fpShips"].every(id=>$(id).value==="yes");
  trigger="Additional Fleet — separate fully explored and traversable route to human Home System, with required separation from other Fleets (7.7.3R)";
  mission="Exploit or defend the separate explored path to the human Home System.";
  reason=ok?"All four formation conditions are satisfied. Identify the available non-Fleet ship closest to the separate path and place the new Fleet marker in its area.":"Do not form a Fleet. At least one required separate-path or available-ship condition is not satisfied.";
 }else{
  ok=["fhCloser","fhDistance","fhShips"].every(id=>$(id).value==="yes");
  trigger="Additional Fleet — human ship closer to a Replicator Colony than any Fleet, with no Fleet within the rule-defined proximity (7.7.3R)";
  mission="Respond to the human ship threatening a Replicator Colony. Place the physical marker according to the relative-position instruction in 7.7.3R.";
  reason=ok?"All formation conditions are satisfied. Identify the available non-Fleet ship closest to the triggering human ship. Place the Fleet marker in that ship’s area; if possible, choose a area closer to the Replicator Home System than to the human ship.":"Do not form a Fleet. The human-ship distance conditions or available-ship condition are not satisfied.";
 }
 const box=$("formationResult");box.classList.remove("hidden");box.innerHTML="<h3>"+(ok?"Fleet formation required":"No new Fleet")+"</h3><p>"+escapeHtml(reason)+"</p>"+(ok?'<button id="confirmFormation" class="primary">I placed the Fleet marker — record Fleet</button>':'');
 if(ok)$("confirmFormation").onclick=()=>{const name="Fleet "+(game.fleets.length+1);const fleet={id:String(Date.now()),name,trigger,mission,type:type};game.fleets.push(fleet);if(type==="first")game.firstFleetFormed=true;game.pendingFleet=false;log(name+" formed. Trigger: "+trigger+". Player confirmed physical marker placement.");box.innerHTML="<h3>Fleet recorded</h3><p>"+escapeHtml(name)+" added to the register. The app records its existence and mission only; it does not track its board position.</p>";render();save();};
};
function movementSelect(id,label,options){return `<label class="field">${label}<select id="${id}">${options.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join("")}</select></label>`}
function movementInput(id,label,value=0,min=0){return `<label class="field">${label}<input id="${id}" type="number" min="${min}" value="${value}"></label>`}
function movementText(id,label,placeholder=""){return `<input type="hidden" id="${id}" value="">`}
function renderMovementQuestions(){
 const mode=$("moveMode").value,q=$("moveQuestions");
 if(mode==="home"){
  q.innerHTML='<div class="callout"><b>Home System exploration · 7.6.1R</b><p>Until the Home System is fully explored, all ships follow these priorities.</p></div>'+movementSelect("homeReach","Can the nearest unexplored Home System area be reached this turn?",[["yes","Yes"],["no","No"]])+movementText("homeTarget","Target area (optional)")+movementSelect("homeContent","What is in the target area?",[["unknown","Unknown / neither"],["mineral","Mineral"],["planet","Planet"]])+movementInput("homeMineralValue","Mineral CP value",0,0)+movementSelect("homeTie","If several equally close areas exist, which tie-break applies?",[["none","No tie / not applicable"],["noncombat","One area has an unescorted non-combat ship"],["terrain","One area is an Asteroid or Nebula"],["both","A area has both features"]])+movementSelect("homeFinalTie","Are multiple areas still equally viable after these tie-breaks?",[["no","No"],["yes","Yes — roll to choose"]]);
 }else if(mode==="explore"){
  q.innerHTML='<div class="callout"><b>Exploration ships · 7.5R</b><p>They move independently, never join Fleets, and ignore Self-Preservation. They never enter a human-occupied area.</p></div>'+movementSelect("explorerRole","Exploration ship assignment",[["path","Pathfinder — toward human Home System"],["near","Nearby Deep Space exploration"]])+movementSelect("deepComplete","Is Deep Space fully explored?",[["no","No"],["yes","Yes"]])+movementSelect("explorerTargetReach","Is the closest unexplored Deep Space marker reachable for exploration this turn?",[["yes","Yes"],["no","No"]])+movementText("explorerTarget","Target System area (optional)")+movementSelect("explorerBlocked","Does target contain a feature that prevents entry?",[["no","No — may enter after exploring"],["yes","Yes — NPA planet, Black Hole, Supernova or Fold in Space"]])+movementSelect("explorerHuman","Does target area contain a human ship?",[["no","No"],["yes","Yes — explore but do not enter"]])+movementSelect("explorerPriorTie","After choosing the closest unexplored marker, are multiple targets equally close to a previously explored Deep Space area?",[["no","No"],["yes","Yes"]])+movementSelect("explorerFinalTie","After applying the ship-role tie-break, are multiple targets still equally viable?",[["no","No"],["yes","Yes — roll to choose"]]);
 }else if(mode==="fleet"){
  q.innerHTML='<div class="callout"><b>Fleet movement · 7.8.1R</b><p>Evaluate the priorities in order. Stop at the first priority that applies. Priorities 2, 4 and 5 are limited by Self-Preservation.</p></div>'+movementInput("fleetHullStrength","Fleet Hull Points (combat ships only)",0,0)+movementSelect("fleetP1","1 · Can this Fleet attack a human Colony this turn that is undefended or defended by an Equal/Inferior Fleet?",[["no","No"],["yes","Yes"]])+movementText("fleetP1Target","Eligible Colony with most Shipyards (or lowest level if none)")+movementSelect("fleetP2","2 · Is an Inferior human Fleet attackable this turn?",[["no","No"],["yes","Yes"]])+movementText("fleetP2Target","Strongest eligible Inferior Fleet")+movementSelect("fleetP3","3 · Is an Equal human Fleet attackable, and could it attack a Replicator Colony on its turn?",[["no","No"],["yes","Yes"]])+movementText("fleetP3Target","Equal Fleet target")+movementInput("fleetNpaHull","4 · Fleet Hull Points excluding PD, Exploration, Scan and SW ships",0,0)+movementSelect("fleetNpa","Can a Non-Player Alien planet be attacked this turn?",[["no","No"],["yes","Yes"]])+movementText("fleetNpaTarget","NPA planet target")+movementSelect("fleetP5Targets","5 · What targets are available via an explored path?",[["none","No human Colony or ship target"],["colony","Human Colony only"],["ships","Human ship(s) only"],["both","Both Colony and human ship(s)"]])+movementSelect("fleetHomeRelative","Is this Fleet closer to its own Home System than the human Home System?",[["yes","Yes"],["no","No"]])+movementSelect("fleetEqualHuman","Is the closest human Fleet Equal?",[["no","No"],["yes","Yes"]])+movementSelect("fleetCanReachHome","If Equal, can this Fleet move into the human Home System this turn?",[["no","No"],["yes","Yes"]])+movementSelect("fleetSelfPreserve","Would the proposed advance expose this Fleet to attack by a Superior human Fleet during the human turn?",[["no","No"],["yes","Yes"]])+movementSelect("fleetSafeRetreat","If threatened, is there a safe retreat area toward the Replicator Homeworld?",[["yes","Yes"],["no","No"]]);
 }else if(mode==="missions"){
  q.innerHTML='<div class="callout"><b>Special Mission assignment · 7.9R</b><p>Missions supersede normal ship/Fleet movement. Answer from the current board. The app does not calculate map distances or combat reach.</p></div>'+
   '<h3 class="mission-subhead">7.9.1R · Gain Non-Player Alien RP</h3>'+
   movementSelect("mNpaRP","Have the Replicators already gained RP for encountering NPAs?",[["yes","Yes"],["no","No"]])+
   movementText("mNpaShip","Replicator ship in Home System closest to an NPA planet","Ship / counter identifier")+
   movementText("mNpaTarget","Nearest NPA planet","Planet / area identifier")+
   '<h3 class="mission-subhead">7.9.2R · Gain Human RP</h3>'+
   movementSelect("mHumanNormalAttack","Will normal movement already result in an attack against the human player?",[["yes","Yes"],["no","No"]])+
   movementSelect("mHumanCanAttack","Can a Replicator ship attack a human ship this turn?",[["yes","Yes"],["no","No"]])+
   movementSelect("mHumanEarnRP","Will that attack earn at least 1 RP?",[["yes","Yes"],["no","No"]])+
   movementText("mHumanShip","Ship assigned to make the Human RP attack","Ship / counter identifier")+
   movementText("mHumanTarget","Human ship target","Ship / area identifier")+
   '<h3 class="mission-subhead">7.9.3R · Colonize an undefended planet</h3>'+
   movementSelect("mColonizeExists","Is there an undefended, uncolonized planet?",[["yes","Yes"],["no","No"]])+
   movementText("mColonizeShip","Ship assigned to colonize","Ship / counter identifier")+
   movementText("mColonizeTarget","Undefended planet","Planet / area identifier")+
   movementSelect("mColonizeThisTurn","Can the assigned ship colonize it during this Movement Phase?",[["yes","Yes — colonize now"],["no","No — move toward it"]])+
   movementSelect("mColonizeSafe","Can the ship approach without violating Self-Preservation?",[["yes","Yes"],["no","No — Self-Preservation limits movement"]])+
   '<h3 class="mission-subhead">7.9.4R · Conquer an NPA planet</h3>'+
   movementSelect("mNpaSmallMap","Are you playing on a small map?",[["no","No"],["yes","Yes"]])+
   movementInput("mHumanCombatOutside","Human combat ships outside the human Home System",0,0)+
   movementSelect("mNpaByEp10","Can the NPA planet be attacked by Economic Phase 10?",[["yes","Yes"],["no","No"]])+
   movementInput("mNpaNearbyShips","Replicator ships in or near the Home System",0,0)+
   movementSelect("mNpaCanReachBeforeEcon","Can those ships attack the NPA planet before the next Economic Phase?",[["yes","Yes"],["no","No"]])+
   movementSelect("mNpaMaxForce","Would waiting until the next turn add more Hulls to the attack force?",[["yes","Yes — delay attack"],["no","No — force is at maximum"]])+
   movementText("mNpaConquestTarget","NPA planet target","Planet / area identifier");
 }else{
  q.innerHTML='<div class="callout"><b>Non-Fleet ships and Hulls · 7.7.1R</b><p>After Fleets move, ships/Hulls not assigned to a Fleet move toward the nearest Fleet and join it upon entering its area.</p></div>'+movementSelect("rallyHomeExplored","Is the Replicator Home System fully explored?",[["yes","Yes"],["no","No"]])+movementSelect("rallyFirstFleet","Has the First Fleet formed?",[["yes","Yes"],["no","No"]])+movementInput("rallyFleetCount","Number of existing Fleets",game?.fleets?.length||0,0)+movementText("rallyNearestFleet","Nearest Fleet (ties: Fleet closest to Replicator Home System)",game?.fleets?.[0]?.name||"Fleet 1")+movementSelect("rallyCanReach","Can this ship/Hull reach the Fleet this turn?",[["yes","Yes — join it"],["no","No — move as far as possible"]])+movementSelect("rallyThreat","Would the proposed move expose it to attack by a Superior human Fleet?",[["no","No"],["yes","Yes"]])+movementSelect("rallyColony","Can it move into or through a Replicator Colony without extra movement?",[["no","No"],["yes","Yes — convert back to unrevealed Hulls"]])+movementSelect("rallyMission","Is this ship assigned to a special Mission under 7.9R?",[["no","No — normal Fleet rally"],["npa","Gain NPA RP"],["human","Gain Human RP"],["colonize","Colonize undefended planet"],["npaAttack","Conquer NPA planet"]]);
 }
}
$("moveMode").onchange=renderMovementQuestions;renderMovementQuestions();
function renderInstructionCard(target,title,summary,steps,why){
 const el=$(target);el.classList.remove("hidden");
 el.innerHTML=`<div class="instruction-top"><span class="eyebrow">REPLICATOR INSTRUCTION</span><span class="instruction-status">ACTION REQUIRED</span></div><h3>${escapeHtml(title)}</h3><p class="instruction-summary">${escapeHtml(summary)}</p><ol>${steps.map(s=>`<li>${escapeHtml(s)}</li>`).join("")}</ol><details class="why-details"><summary>Why this decision?</summary><p>${escapeHtml(why)}</p></details>`;
}

// Pure 7.9R evaluator. All geometry/reachability facts are supplied by the player.
function evaluateMissionAssignment(i){
 const assignments=[], notices=[];
 if(i.npaRP==="no"){
  assignments.push({code:"7.9.1R",title:"Gain Non-Player Alien RP",ship:i.npaShip||"Home System ship closest to an NPA planet",target:i.npaTarget||"nearest NPA planet",steps:["Assign the Home System ship closest to an NPA planet to this Mission.","Move toward and attack the nearest NPA planet.","This ship does not form or join a Fleet.","Apply Self-Preservation only until the ship reaches the NPA planet."]});
 }
 if(i.humanNormalAttack==="no"&&i.humanCanAttack==="yes"&&i.humanEarnRP==="yes"){
  assignments.push({code:"7.9.2R",title:"Gain Human RP",ship:i.humanShip||"one eligible Replicator ship",target:i.humanTarget||"eligible human ship",steps:["Assign one Replicator ship to attack the human ship and gain at least 1 RP.","Separate it from its Fleet if necessary.","This Mission applies because normal movement would not otherwise produce a human attack."]});
 }
 if(i.colonizeExists==="yes"){
  const steps=["Assign a Replicator ship to colonize the undefended, uncolonized planet."];
  if(i.colonizeThisTurn==="yes")steps.push("Colonize the planet this turn; the assigned ship must complete the colonization.");
  else steps.push("Move toward the planet. Complete colonization when possible.");
  if(i.colonizeSafe==="no")steps.push("Self-Preservation limits the assigned ship's movement.");
  assignments.push({code:"7.9.3R",title:"Colonize an Undefended Planet",ship:i.colonizeShip||"eligible Replicator ship",target:i.colonizeTarget||"undefended planet",steps});
 }
 const npa4Eligible=i.npaSmallMap==="no"&&Number(i.humanCombatOutside||0)<=1&&i.npaByEp10==="yes";
 if(i.npaSmallMap==="yes")notices.push("7.9.4R is never assigned on a small map.");
 if(Number(i.humanCombatOutside||0)>1)notices.push("7.9.4R is not assigned because more than one human combat ship is outside the human Home System.");
 if(i.npaByEp10==="no")notices.push("7.9.4R is not assigned because the NPA planet cannot be attacked by Economic Phase 10.");
 if(npa4Eligible){
  const forceReady=Number(i.npaNearbyShips||0)>=10&&i.npaCanReachBeforeEcon==="yes";
  if(forceReady){
   if(i.npaMaxForce==="yes"){
    notices.push("Delay the 7.9.4R attack: a larger force can be assembled before the next Economic Phase.");
   }else{
    assignments.push({code:"7.9.4R",title:"Conquer a Non-Player Alien Planet",ship:"All eligible Replicator ships (Fleet and non-Fleet)",target:i.npaConquestTarget||"eligible NPA planet",steps:["Place a Fleet marker on the target NPA planet.","Move all eligible Replicator ships toward the planet, but only ships that can reach it before the next Economic Phase.","Ships that cannot reach the planet in time follow their normal movement rules.","The attack force must contain at least 10 ships in the Replicator Home System or within one area of it at the start of the turn."]});
   }
  }else{
   notices.push("The 7.9.4R attack force is not ready: at least 10 ships must be in the Replicator Home System or within one area, and they must be able to attack before the next Economic Phase.");
  }
 }
 if(assignments.filter(a=>a.code!=="7.9.4R").length>1)notices.push("More than one standard Mission qualifies. Confirm that distinct ships are available; section 7.9R does not specify a tie-break if one ship would be eligible for multiple Missions.");
 return {assignments,notices};
}

function movementDecision(){
 const m=$("moveMode").value,steps=[];let title="Movement order",summary="",why="",phase="movement";
 if(m==="home"){
  if(!game.homeExplored){
   title="Explore the Replicator Home System";summary="Home System exploration has first priority.";
   steps.push($("homeReach").value==="yes"?"Move into the nearest unexplored Home System area reachable this turn, then explore it.":"Move toward the nearest unexplored Home System area, even if other ships are also moving toward it.");
   if($("homeReach").value==="yes"&&$("homeContent").value==="mineral")steps.push("Remove the Mineral and add its printed value ("+(+$('homeMineralValue').value||0)+" CP) to the Replicator Production Sheet. Record the CP in the app.");
   if($("homeReach").value==="yes"&&$("homeContent").value==="planet")steps.push("If this is an ordinary ship, immediately colonize the planet. If the Flagship discovered it, send the nearest ordinary ship. Expend exactly 1 Hull Point; if no 1-Hull ship is available, convert a larger ship back to Hulls first.");
   if($("homeTie").value!=="none")steps.push("Apply the 7.6R tie-break: prefer the area with an unescorted non-combat ship and/or an Asteroid or Nebula.");
   if($("homeFinalTie").value==="yes"){const die=rollDie(10,"Home System movement tie-break (7.6R / 7.3.8R)");steps.push("Options remain equally viable after the printed tie-breaks. Roll 1d10: "+die+". Use the result to select the move randomly.");}
   why="Rule 7.6.1R: while the Home System is not fully explored, ships first enter the nearest unexplored area they can reach this turn; otherwise they move toward the nearest unexplored area. General tie-breaks are in 7.6R.";
  }else{
   title="Home System exploration complete";summary="The normal Home System exploration priority has ended.";
   if(!game.firstFleetFormed){steps.push("First Fleet formation is due immediately under 7.7.2R. Use Fleet Formation Check and place its marker in the required ship area.");}
   else steps.push("Proceed to Fleet movement and non-Fleet rally. The First Fleet and any additional Fleets now act as rally points.");
   why="Rule 7.6.2R: after the Home System is fully explored, all ships except Exploration ships begin to form or join Fleets.";
  }
 }else if(m==="explore"){
  if($("deepComplete").value==="yes"){
   title="Return Exploration ships";summary="Deep Space has been fully explored.";steps.push("Move each Exploration ship to the nearest Replicator Colony.");steps.push("At the Colony, convert each Exploration ship to 2 Hull Points.");why="Rule 7.5.4R: after Deep Space is fully explored, Exploration ships move to the nearest Replicator Colony and each converts to 2 Hulls.";
  }else{
   title=$("explorerRole").value==="path"?"Advance the pathfinder":"Explore nearby Deep Space";summary="Exploration ships follow their own movement priorities and do not join Fleets.";
   if($("explorerTargetReach").value==="yes")steps.push("Use Exploration technology to explore the closest unexplored Deep Space System Marker"+($("explorerTarget").value?" at "+$("explorerTarget").value:"")+". Do not enter an unexplored System area.");
   else steps.push("Move toward the closest unexplored Deep Space System Marker; continue the exploration route next Movement Phase.");
   if($("explorerPriorTie").value==="yes")steps.push("First tie-break: choose the marker closest to a previously explored Deep Space area.");
   if($("explorerRole").value==="path")steps.push("If still tied, the pathfinder chooses the area farther from the Replicator Home System.");else steps.push("If still tied, this nearby Exploration ship chooses the area closer to the Replicator Home System.");
   if($("explorerFinalTie").value==="yes"){const die=rollDie(10,"Exploration movement tie-break (7.3.8R)");steps.push("The options remain equally viable after the printed tie-breaks. Roll 1d10: "+die+" to select randomly.");}
   if($("explorerBlocked").value==="yes")steps.push("Explore the area but do not enter it; it contains a feature that Exploration ships cannot enter.");
   else if($("explorerHuman").value==="yes")steps.push("Explore the area but do not enter it because a human ship occupies it.");
   else steps.push("After exploring, enter the area unless it contains a prohibited feature or human ship.");
   why="Rules 7.5.1R–7.5.4R: one Exploration ship pathfinds toward the human Home System; the other two explore nearby rows. They target the closest unexplored marker and apply the listed tie-breaks.";
  }
 }else if(m==="fleet"){
  const p1=$("fleetP1").value==="yes",p2=$("fleetP2").value==="yes",p3=$("fleetP3").value==="yes",p4=$("fleetNpa").value==="yes"&&+$('fleetNpaHull').value>=12,p5=$("fleetP5Targets").value!=="none";
  if(p1){title="Priority 1 — Attack a Colony";summary="An eligible human Colony can be attacked this turn.";steps.push("Move this Fleet to attack "+($("fleetP1Target").value||"the eligible human Colony with the most Shipyards; if none have Shipyards, choose the lowest-level Colony")+".");why="7.8.1R Priority 1: attack a Colony this turn if undefended or defended by an Equal/Inferior Fleet. Select the eligible Colony with most Shipyards, or lowest level if none have Shipyards.";}
  else if(p2){title="Priority 2 — Attack an Inferior Fleet";summary="An Inferior human Fleet can be attacked this turn.";steps.push("Check Self-Preservation before advancing.");if($("fleetSelfPreserve").value==="no")steps.push("Attack the strongest eligible Inferior Fleet: "+($("fleetP2Target").value||"the strongest Inferior Fleet")+".");else steps.push($("fleetSafeRetreat").value==="yes"?"Do not make the attack. Retreat to a area outside the attack range of the Superior human Fleet, moving toward the Replicator Homeworld.":"Do not advance into danger; remain in place if no safe retreat is available.");why="7.8.1R Priority 2 selects the strongest Inferior Fleet. Priority 2 is limited by Self-Preservation under 7.8.3R.";}
  else if(p3){title="Priority 3 — Attack an Equal Fleet";summary="An Equal human Fleet could attack a Replicator Colony on its turn.";steps.push("Attack the Equal human Fleet"+( $("fleetP3Target").value?" at "+$("fleetP3Target").value:"")+".");why="7.8.1R Priority 3: attack an Equal Fleet if that Fleet could attack a Replicator Colony on its turn.";}
  else if(p4){title="Priority 4 — Attack an NPA Planet";summary="The Fleet meets the 12-Hull threshold and an NPA planet is reachable.";steps.push("Check Self-Preservation. If safe, move to attack "+($("fleetNpaTarget").value||"the eligible NPA planet")+".");if($("fleetSelfPreserve").value==="yes")steps.push($("fleetSafeRetreat").value==="yes"?"Do not attack this turn; retreat outside the Superior Fleet's attack range toward the Replicator Homeworld.":"Do not advance into danger; remain in place if no safe retreat is available.");why="7.8.1R Priority 4 requires a Fleet of at least 12 Hull Points, excluding PD, Exploration, Scan and SW ships. Priority 4 is limited by Self-Preservation.";}
  else if(p5){title="Priority 5 — Move toward / away from a target";summary="No higher Fleet movement priority applies.";let target=$("fleetP5Targets").value;if(target==="both")target=$("fleetHomeRelative").value==="yes"?"human ship(s)":"human Colony";else target=target==="colony"?"human Colony":"human ship(s)";if($("fleetEqualHuman").value==="yes")steps.push($("fleetCanReachHome").value==="yes"?"Attempt to move around the Equal human Fleet if the Replicator Fleet can enter the human Home System this turn.":"Move adjacent to the Equal human Fleet.");else steps.push("Use an explored path to move toward the closest "+target+".");if($("fleetSelfPreserve").value==="yes")steps.push($("fleetSafeRetreat").value==="yes"?"Self-Preservation overrides the advance: retreat to a safe area, preferably toward the Replicator Homeworld.":"Do not move into the threatened area; remain in place if no safe retreat is available.");why="7.8.1R Priority 5: use an explored path toward/away from the closest human Colony or ships. If both exist, prioritize ships when this Fleet is closer to its own Home System than the human Home System. Priority 5 is limited by Self-Preservation.";}
  else{title="No attack priority applies";summary="No eligible Colony, Inferior Fleet, qualifying Equal Fleet or 12-Hull NPA attack is available.";steps.push("No Fleet attack is triggered by priorities 1–4.");steps.push("If there are no valid Priority 5 targets, hold position. Otherwise review the target fields and run the decision again.");why="The Fleet movement chart applies priorities in order. If none of the attack priorities apply, use Priority 5 movement toward/away from human Colonies or ships.";}
 }else if(m==="missions"){
  const input={
   npaRP:$("mNpaRP").value,npaShip:$("mNpaShip").value,npaTarget:$("mNpaTarget").value,
   humanNormalAttack:$("mHumanNormalAttack").value,humanCanAttack:$("mHumanCanAttack").value,humanEarnRP:$("mHumanEarnRP").value,humanShip:$("mHumanShip").value,humanTarget:$("mHumanTarget").value,
   colonizeExists:$("mColonizeExists").value,colonizeShip:$("mColonizeShip").value,colonizeTarget:$("mColonizeTarget").value,colonizeThisTurn:$("mColonizeThisTurn").value,colonizeSafe:$("mColonizeSafe").value,
   npaSmallMap:$("mNpaSmallMap").value,humanCombatOutside:$("mHumanCombatOutside").value,npaByEp10:$("mNpaByEp10").value,npaNearbyShips:$("mNpaNearbyShips").value,npaCanReachBeforeEcon:$("mNpaCanReachBeforeEcon").value,npaMaxForce:$("mNpaMaxForce").value,npaConquestTarget:$("mNpaConquestTarget").value
  };
  const evaluation=evaluateMissionAssignment(input);
  lastMissionAssignments=evaluation.assignments;
  title=evaluation.assignments.length?"Special Missions identified":"No Special Mission assigned";
  summary=evaluation.assignments.length?evaluation.assignments.length+" Mission(s) meet the supplied conditions.":"No 7.9R Mission currently meets its assignment conditions.";
  evaluation.assignments.forEach(a=>{steps.push(a.code+" — "+a.title+": "+a.ship+" → "+a.target+".");a.steps.forEach(s=>steps.push(s));});
  evaluation.notices.forEach(n=>steps.push("NOTE: "+n));
  if(!evaluation.assignments.length&&!evaluation.notices.length)steps.push("Continue with normal movement priorities under 7.6R–7.8R.");
  why="Section 7.9R states that Special Missions supersede normal Replicator ship/Fleet movement. The evaluator checks each Mission's stated conditions. It relies on the player's board assessment for distance, reachability, ship counts and Self-Preservation; it does not calculate area geometry.";
 }else{
  title="Rally non-Fleet ships and Hulls";summary="Resolve after Exploration ships, additional Fleet formation and Fleet movement.";
  if($("rallyHomeExplored").value==="no"){steps.push("Do not rally toward Fleets yet. Follow Home System exploration priorities under 7.6.1R.");why="Fleet formation begins only after the Replicator Home System is completely explored (7.7.1R).";}
  else if($("rallyFirstFleet").value==="no"){steps.push("First Fleet formation is due. Use the Fleet Formation Check and place the marker under 7.7.2R.");why="The First Fleet forms the moment the Home System is fully explored.";}
  else if(+$('rallyFleetCount').value===0){steps.push("No Fleet is recorded. Check the First Fleet formation requirement before issuing a rally order.");why="Ships rally toward an existing Fleet; a group of ships in one area is not automatically a Fleet.";}
  else{steps.push($("rallyCanReach").value==="yes"?"Move into "+($("rallyNearestFleet").value||"the nearest Fleet")+"'s area and join it.":"Move as far as possible toward "+($("rallyNearestFleet").value||"the nearest Fleet")+" this turn.");if($("rallyThreat").value==="yes")steps.push("Apply Self-Preservation: do not enter a area where a Superior human Fleet can attack; stop at the safest reachable area.");if($("rallyColony").value==="yes")steps.push("If movement into or through a Replicator Colony requires no extra movement, convert the revealed ship back into unrevealed Hull(s). Flagship and Exploration ships are exempt.");why="7.7.1R: after the Home System is explored, non-Fleet ships/Hulls move toward the nearest Fleet and join it upon entering its area. If tied, choose the Fleet closest to the Replicator Home System. Apply Self-Preservation if unable to reach it.";}
  if($("rallyMission").value!=="no")steps.push("Mission selected: "+$("rallyMission").selectedOptions[0].text+". Mission rules in 7.9R supersede normal Fleet-rally movement; this prototype flags the mission but does not yet calculate its full target assignment.");
 }
 if(!steps.length)steps.push("No movement instruction could be generated. Review the board inputs.");
 renderInstructionCard("movementResult",title,summary,steps,why);
 const result=$("movementResult");
 if(m==="missions"&&lastMissionAssignments.length){
  result.insertAdjacentHTML("beforeend",'<button id="confirmMissionAssignments" class="primary full">Confirm and record Mission assignments</button>');
  $("confirmMissionAssignments").onclick=()=>{
   game.missions=game.missions||[];
   lastMissionAssignments.forEach(a=>game.missions.push({id:String(Date.now())+"-"+Math.random().toString(36).slice(2,7),code:a.code,title:a.title,ship:a.ship,target:a.target,turn:game.turn,status:"Assigned"}));
   log(lastMissionAssignments.length+" Special Mission(s) assigned under 7.9R: "+lastMissionAssignments.map(a=>a.code).join(", ")+".");
   render();save();toast("Mission assignments recorded.");
   $("confirmMissionAssignments").disabled=true;$("confirmMissionAssignments").textContent="Assignments recorded";
  };
 }
 if(m==="fleet"&&$("fleetSelfPreserve").value==="yes")result.insertAdjacentHTML("beforeend",'<p class="caution">Self-Preservation input indicates a threat. Confirm the actual movement range and enemy attack reach on the physical board.</p>');
 if(m==="home"&&$("homeReach").value==="yes"&&$("homeContent").value==="mineral")result.insertAdjacentHTML("beforeend",'<button id="recordHomeMineral" class="secondary small">Record Mineral CP</button>');
 if(m==="home"&&$("homeReach").value==="yes"&&$("homeContent").value==="planet")result.insertAdjacentHTML("beforeend",'<button id="confirmHomeColonize" class="secondary small">Confirm colonization (−1 Hull)</button>');
 if($("recordHomeMineral"))$("recordHomeMineral").onclick=()=>{const v=+$('homeMineralValue').value;if(v>0&&!$("recordHomeMineral").disabled){game.cp+=v;log("Home System Mineral recovered: +"+v+" CP.");render();save();$("recordHomeMineral").disabled=true;toast("Mineral CP recorded.");}else toast("Enter the Mineral's printed CP value first.");};
 if($("confirmHomeColonize"))$("confirmHomeColonize").onclick=()=>{const before=game.colonyRecords.length;addReplicatorColony();if(game.colonyRecords.length>before)$("confirmHomeColonize").disabled=true;};
 
 log("Movement order generated: "+title+".");save();
}

function numeric(id){return Math.max(0,Number($(id).value)||0)}
function tableValue(roll,ranges){for(const r of ranges)if(roll>=r[0]&&roll<=r[1])return r[2];return 0}
// The printed Raider table explicitly changes on subsequent turns.
// Keep encounter turn numbers so multiple battles in one turn do not
// accidentally count as a "previous turn" encounter.
function encounteredOnPriorTurn(flag,turnKey){
 const prior=game?.[turnKey];
 if(Number.isFinite(prior))return prior < (Number(game.turn)||1);
 return !!game?.[flag]; // compatibility with campaigns saved by v0.8
}
function markEncounteredThisTurn(flag,turnKey){
 if(!game)return;
 game[flag]=true;
 game[turnKey]=Number(game.turn)||1;
}

function battleLog(summary){game.battles=game.battles||[];game.battles.unshift({turn:game.turn,summary});log(summary);save()}
$("combatDecision").onclick=()=>{
 let hulls=numeric("battleHulls"),steps=[],scanAdd=0,swAdd=0,pdAdd=0;
 const yes=id=>$(id).value==="yes",repTotal=hulls+numeric("battleRepHull");
 const fighters=numeric("battleFighters"),fightersBoard=numeric("battleFightersBoard"),mines=numeric("battleMines"),minesBoard=numeric("battleMinesBoard");
 if(mines>minesBoard){toast("Mines in this battle cannot exceed Mines on the board.");return}
 if(fighters>fightersBoard){toast("Fighters in this battle cannot exceed Fighters on the board.");return}
 if(yes("battleNonCombat")){
  steps.push("7.11.1.1R: Destroy unescorted Replicator Miners, Colony Ships and MS Pipelines immediately. Hulls do not convert and no battle occurs.");
  renderInstructionCard("combatResult","No battle – unescorted non-combat ships","The non-combat ship rule ends this procedure.",steps,"Section 7.11.1.1R.");
  battleLog("7.11.1.1R: unescorted non-combat ships destroyed; no battle or Hull conversion.");return;
 }
 if(yes("battleLoneShip")&&repTotal>=5){
  const r=rollDie(10,"Lone Scout/Destroyer/Transport encounter (7.11.1.2R)");
  if(r>=6){steps.push("7.11.1.2R: Roll "+r+" (6–10). Eliminate the lone human ship and gain RP from its ship/technology as applicable. Do not convert Replicator Hulls.");renderInstructionCard("combatResult","Lone ship eliminated","No Hull conversion for this encounter.",steps,"A Replicator force of at least 5 Hull Points encountered a lone Scout, Destroyer or Transport.");battleLog("7.11.1.2R: lone human ship eliminated on roll "+r+"; Hulls not converted.");return}
  steps.push("7.11.1.2R: Roll "+r+" (1–5). Convert Hulls to ships and resolve combat normally.");
 }else if(yes("battleLoneShip"))steps.push("7.11.1.2R does not apply because the Replicator force has fewer than 5 Hull Points.");
 if(hulls>0){
  const raiders=yes("battleRaiders");
  const raidersPreviously=encounteredOnPriorTurn("raidersEncountered","raidersEncounteredTurn");
  const scanRanges=!raiders?[[1,10,0]]:!raidersPreviously?[[1,8,0],[9,10,1]]:[[1,1,0],[2,9,1],[10,10,2]];
  const sr=rollDie(10,"Scan ship conversion (7.11.1.3R)"),scanNeed=tableValue(sr,scanRanges);
  scanAdd=Math.max(0,scanNeed-numeric("battleExistingScan"));
  steps.push("7.11.1.3R Scan: roll "+sr+". "+(raiders?(raidersPreviously?"Raiders encountered on a previous turn; use third row.":"No previous-turn Raider encounter; use second row."):"No Raiders in battle or within 3 areas; use first row.")+" Required total: "+scanNeed+"; convert "+scanAdd+" Hull(s).");
  if(raiders)markEncounteredThisTurn("raidersEncountered","raidersEncounteredTurn");
  hulls=Math.max(0,hulls-scanAdd);
  const minesPreviously=!!game.minesEncountered;
  let swRanges;
  if(minesBoard===0)swRanges=[[1,10,0]];
  else if(mines===0&&!minesPreviously)swRanges=[[1,9,0],[10,10,1]];
  else if(mines===0&&minesPreviously)swRanges=[[1,4,0],[5,10,1]];
  else if(!minesPreviously)swRanges=[[1,5,0],[6,8,1],[9,10,2]];
  else swRanges=[[1,1,0],[2,2,2],[3,10,3]];
  const wr=rollDie(10,"Minesweeper conversion (7.11.1.4R)"),swCat=tableValue(wr,swRanges);
  const swNeed=swCat===0?0:swCat===1?1:swCat===2?numeric("battleHalfSW"):numeric("battleAllSW");
  swAdd=Math.max(0,swNeed-numeric("battleExistingSW"));
  steps.push("7.11.1.4R Minesweepers: roll "+wr+". "+(minesBoard===0?"No Mines on board.":mines===0?"Mines on board, none in battle.":"Mines in battle.")+" "+(minesPreviously?"Encountered on a previous turn.":"Not encountered on a previous turn.")+" Required category: "+(["none","one","clear half (rounded up)","clear all"][swCat]||"none")+". Total required "+swNeed+"; convert "+swAdd+" Hull(s).");
  if(mines>0)game.minesEncountered=true;
  hulls=Math.max(0,hulls-swAdd);
  const fightersPreviously=!!game.fightersEncountered;
  let pdRanges;
  if(fightersBoard===0)pdRanges=[[1,10,0]];
  else if(fighters===0&&!fightersPreviously)pdRanges=[[1,9,0],[10,10,1]];
  else if(fighters===0&&fightersPreviously)pdRanges=[[1,8,0],[9,10,1]];
  else if(!fightersPreviously)pdRanges=[[1,7,0],[8,9,1],[10,10,2]];
  else pdRanges=[[1,1,1],[2,5,2],[6,10,3]];
  const pr=rollDie(10,"Point Defence conversion (7.11.1.5R)"),pdCat=tableValue(pr,pdRanges);
  const pdNeed=pdCat===0?0:pdCat===1?1:pdCat===2?Math.ceil(fighters/2):fighters;
  pdAdd=Math.max(0,pdNeed-numeric("battleExistingPD"));
  steps.push("7.11.1.5R Point Defence: roll "+pr+". "+(fightersBoard===0?"No Fighters on board.":fighters===0?"Fighters on board, none in battle.":"Fighters in battle.")+" "+(fightersPreviously?"Encountered on a previous turn.":"Not encountered on a previous turn.")+" Required total "+pdNeed+"; convert "+pdAdd+" Hull(s).");
  if(fighters>0)game.fightersEncountered=true;
  hulls=Math.max(0,hulls-pdAdd);
  steps.push("7.11.1.6R: "+hulls+" Hull Point(s) remain. Convert all remaining Hulls into the highest RP ships possible. Check available ship types against current technology. RP from this battle does not count until next turn.");
  if(scanAdd+swAdd+pdAdd>numeric("battleHulls"))steps.push("WARNING: Specialist requirements exceed the Hull Points entered. Recheck existing specialist ships and table results.");
 }else steps.push("No unrevealed Hull Points entered. Resolve combat with the faceup Replicator ships already present.");
 renderInstructionCard("combatResult","Replicator Hull conversion","Resolve in order: Scan → Minesweepers → Point Defence → remaining Hulls.",steps,"Every conversion table uses a 1d10 roll. Encounter history is updated when Raiders, Mines or Fighters are present on the board.");
 battleLog("Battle conversion: "+scanAdd+" Scan, "+swAdd+" Minesweeper, "+pdAdd+" Point Defence Hull(s) converted; "+hulls+" Hull Point(s) remain.");
 render();save();
};
$("attackDecision").onclick=()=>{
 const type=$("attackShipType").value,lines=$("attackTargets").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),targets=[];
 for(const line of lines){const p=line.split(",").map(x=>x.trim());if(p.length<5){toast("Use: name,hull size,defence,attack,fired yes/no");return}const t={name:p[0],hull:+p[1],defence:+p[2],attack:+p[3],fired:p[4].toLowerCase()==="yes"};if(![t.hull,t.defence,t.attack].every(Number.isFinite)){toast("Target statistics must be numeric.");return}targets.push(t)}
 const special=type==="scan"?"Raiders":type==="pd"?"Fighters":null;
 targets.sort((a,b)=>(special?Number(new RegExp(special,"i").test(b.name))-Number(new RegExp(special,"i").test(a.name)):0)||a.hull-b.hull||a.defence-b.defence||b.attack-a.attack||Number(a.fired)-Number(b.fired));
 const steps=targets.map((t,i)=>(i+1)+". "+t.name+" — Hull "+t.hull+", Defence "+t.defence+", Attack "+t.attack+", "+(t.fired?"already fired":"not yet fired"));
 renderInstructionCard("attackResult","Attack target order","Prioritised targets for "+(special||"ordinary Replicator ships")+".",steps,"Special Scan/PD target preference first, then smallest Hull size, lowest Defence, highest Attack, then ships that have not fired.");
};
$("retreatDecision").onclick=()=>{
 const rep=numeric("retreatRepHull"),human=numeric("retreatHumanHull")+($("retreatHumanBase").value==="yes"?6:0),damage=numeric("flagshipDamage"),hs=numeric("screenHumanShips"),rs=numeric("screenRepShips"),steps=[];
 steps.push("7.11.3R: Replicators never screen. Scan and SW ships may only be fired upon if the human player has more ships present. Human ships: "+hs+"; Replicator ships: "+rs+". "+(hs>rs?"Human player has more ships; Scan and SW ships may be targeted.":"Human player does not have more ships; Scan and SW ships cannot be targeted."));
 steps.push("7.11.4R: Human Hull Points counted: "+human+( $("retreatHumanBase").value==="yes"?" (includes 6 for the human Base)":"")+". Replicator Hull Points: "+rep+". "+(rep>0&&human>=3*rep?"Retreat when eligible: human has at least three times as many Hull Points.":"Three-times-Hull-Points retreat threshold not met."));
 if(damage>=2)steps.push("Replicator Flagship has taken "+damage+" damage: it always retreats after taking 2 damage.");
 renderInstructionCard("retreatResult","Screening and retreat","Apply during battle.",steps,"The human Base counts as 6 Hull Points. Flagship retreat after 2 damage is independent of the Hull Point comparison.");
};

// Bind the movement action directly, as in the known-working v1.1 build.
const movementButton=$("movementDecision");
if(movementButton) movementButton.onclick=()=>{try{if(!game){toast("Start or restore a campaign first.");return;}movementDecision();save();}catch(error){console.error("Movement order generation failed",error);toast(error?.message||"Could not generate movement order. Check the movement inputs.");}};

function readSavedCampaign(){try{const raw=localStorage.getItem(KEY);if(!raw)return null;const d=JSON.parse(raw);return d&&d.game?d:null;}catch(e){console.error("Could not read saved Replicator campaign",e);return null;}}
function updateStartupScreen(){
 const saved=readSavedCampaign(),info=$("savedCampaignInfo"),resume=$("resumeGame");
 if(saved){const g=saved.game;const date=saved.savedAt?new Date(saved.savedAt).toLocaleString():"Date unavailable";info.innerHTML=`<b>Saved campaign available</b><p>Round ${Number(g.turn)||1} · ${escapeHtml(String(g.difficulty||"Normal").toUpperCase())} · Last saved: ${escapeHtml(date)}</p>`;resume.disabled=false;}
 else{info.innerHTML="<b>No saved campaign found</b><p>Start a new campaign to begin playing.</p>";resume.disabled=true;}
}
function restore(){try{const d=readSavedCampaign();if(!d||!d.game){toast("No saved campaign is available.");updateStartupScreen();return false;}game=d.game;game.firstFleetFormed=game.firstFleetFormed??(game.fleets||[]).length>0;game.missions=game.missions||[];game.colonyRecords=CE.normalize(game.colonyRecords,game.colonies||1);game.colonies=CE.fullReplicatorCount(game.colonyRecords);game.lastBombardment=game.lastBombardment||null;game.bombardmentHistory=game.bombardmentHistory||[];game.gameOver=!!game.gameOver;game.gameResult=game.gameResult||null;logEntries=d.logEntries||[];diceLog=d.diceLog||[];$("startupScreen").classList.add("hidden");$("setupScreen").classList.add("hidden");$("gameScreen").classList.remove("hidden");$("economyFab").classList.remove("hidden");renderMovementQuestions();render();renderDiceLog();$("logCount").textContent=String(logEntries.length+diceLog.length);switchView("commandView");return true;}catch(e){console.error("Could not restore saved Replicator campaign",e);toast("Saved campaign could not be loaded.");return false;}}
$("resumeGame").onclick=restore;
$("newGame").onclick=()=>{$("startupScreen").classList.add("hidden");$("gameScreen").classList.add("hidden");$("economyFab").classList.add("hidden");$("setupScreen").classList.remove("hidden");};
$("backToStartup").onclick=()=>{$("setupScreen").classList.add("hidden");$("startupScreen").classList.remove("hidden");updateStartupScreen();};
updateStartupScreen();


// ── v1.1 colony register, bombardment and colonisation ─────────────────────
function syncColonyCount(){game.colonies=CE.fullReplicatorCount(game.colonyRecords||[]);}
function renderColonyOperations(){
 if(!game||!$("colonyRegister"))return;
 game.colonyRecords=CE.normalize(game.colonyRecords,game.colonies||1);syncColonyCount();
 const records=game.colonyRecords;
 $("trackedFullColonies").textContent=String(game.colonies);
 $("colonyRegister").innerHTML=records.map((c,i)=>`<div class="fleet-item"><div><b>${c.homeworld?"Replicator Homeworld":`Replicator Colony ${records.filter((x,j)=>!x.homeworld&&j<=i).length}`}</b><small>Replicators · ${escapeHtml(CE.colonyLabel(c))}${c.blockaded?" · Blockaded":""}</small></div>${c.homeworld?"<span class= pill>HOME</span>":`<button class="quiet small" data-remove-colony="${escapeHtml(c.id)}">Remove</button>`}</div>`).join("")||'<p class="muted">No colonies recorded.</p>';
 document.querySelectorAll("[data-remove-colony]").forEach(b=>b.onclick=()=>{const c=records.find(x=>x.id===b.dataset.removeColony);if(!c||c.homeworld)return;game.colonyRecords=records.filter(x=>x.id!==c.id);syncColonyCount();render();save();});
}
function addReplicatorColony(){
 const button=$("addColonyRecord");
 if(!button||button.disabled)return;
 if(!game){toast("Start a campaign before adding a Colony.");return;}
 button.disabled=true;
 try{
  game.colonyRecords=Array.isArray(game.colonyRecords)?game.colonyRecords:CE.normalize(null,1);
  const existing=game.colonyRecords.filter(c=>c.owner==="replicators"&&!c.homeworld);
  const used=new Set(existing.map(c=>c.name));
  let number=1;while(used.has(`Replicator Colony ${number}`))number++;
  const name=`Replicator Colony ${number}`;
  if(game.hulls<1){toast("No eligible ordinary Hull remains. Correct the Hull total first.");return;}
  const colony=CE.createColony({name,owner:"replicators",stage:"start",homeworld:false,blockaded:$("colonyBlockaded").value==="yes",formedTurn:game.turn});
  game.colonyRecords=CE.addColony(game.colonyRecords,colony);game.hulls--;
  syncColonyCount();
  log(`${name} recorded at Colony Start (−1 Hull)${colony.blockaded?" (blockaded)":""}.`);
  $("colonyBlockaded").value="no";$("colonyBlockaded").dispatchEvent(new Event("change"));
  render();save();toast(`${name} added at Start.`);
 }catch(e){console.error("Could not add Replicator Colony",e);toast(e.message||"Could not add Colony.");}
 finally{button.disabled=false;}
}
// Colony-add action is delegated at document level at the end of this file.


// Direct binding keeps the action independent of document-level event delegation.
const addColonyButton=$("addColonyRecord");
if(addColonyButton) addColonyButton.onclick=addReplicatorColony;

function parseBombardShips(){
 return $("bombardShips").value.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith("#")).map((line,i)=>{
  const p=line.split("|").map(x=>x.trim());if(p.length<5)throw new Error(`Bombarding ship line ${i+1}: use Name | count | Attack | Attack Tech | Hull Size | Special.`);
  return {name:p[0],count:Number(p[1]),attack:Number(p[2]),attackTech:Number(p[3]),hullSize:Number(p[4]),special:(p[5]||"normal")};
 });
}
function recordPhysicalBombardRolls(actions){
 for(const a of actions){if(a.roll===null||a.roll===undefined)continue;diceLog.push({id:diceLog.length+1,turn:game.turn,phase:"colony-bombardment",purpose:`${a.ship} physical Colony bombardment`,sides:10,result:a.roll,rolledAt:new Date().toISOString()});}
 renderDiceLog();$("logCount").textContent=String(logEntries.length+diceLog.length);
}
$("resolveBombardment").onclick=()=>{
 try{
  const colonyId=$("bombardTarget").value,attacker=$("bombardAttacker").value,titan=$("bombardTitan").value==="yes";
  if(game.gameOver)throw new Error(game.gameResult||"The campaign has ended.");
  if($("bombardSpaceResolved").value!=="yes")throw new Error("Resolve all other space combat in the area before bombardment.");
  if($("bombardPhaseConfirmed").value!=="yes")throw new Error("Colony bombardment is only permitted during the attacking player's Combat Phase.");
  if(!colonyId)throw new Error("Select a target Colony.");
  const target=game.colonyRecords.find(c=>c.id===colonyId);if(!target)throw new Error("Target Colony not found.");
  if(target.owner===attacker)throw new Error("You cannot bombard your own Colony.");
  const ships=titan?[]:parseBombardShips();
  const attemptedNames=ships.flatMap(s=>Array.from({length:s.count},(_,i)=>s.count===1?s.name:`${s.name} ${i+1}`));
  const used=(game.bombardmentHistory||[]).filter(h=>h.turn===game.turn&&h.targetId===colonyId&&h.attacker===attacker).flatMap(h=>h.ships);
  const repeated=attemptedNames.filter(n=>used.includes(n));if(repeated.length)throw new Error("These ship(s) have already bombarded this Colony this turn: "+repeated.join(", "));
  const rolls=attacker==="human"&&!titan?$("bombardRolls").value.split(/[ ,;]+/).filter(Boolean).map(Number):[];
  const result=CE.resolveBombardment({records:game.colonyRecords,colonyId,attacker,ships,terrain:$("bombardTerrain").value,rolls,rollFn:(sides,purpose)=>rollDie(sides,purpose),antiRepTransport:true,titan});
  if(attacker==="human")recordPhysicalBombardRolls(result.actions);
  game.colonyRecords=result.colonies;syncColonyCount();
  game.lastBombardment={colonyId,attacker,destroyed:result.destroyed,planetRemains:result.planetRemains,colonizationAllowed:!!result.colonizationAllowed,name:target.name,turn:game.turn};
  if(target.homeworld&&result.destroyed){game.gameOver=true;game.gameResult=target.owner==="replicators"?"Replicators eliminated":"Replicators win — human Homeworld destroyed";}
  if(result.actions.length)game.bombardmentHistory.push({turn:game.turn,targetId:colonyId,attacker,ships:result.actions.map(a=>a.ship)});
  const lines=result.actions.map(a=>a.roll===null?`${a.ship}: planet and Replicator Colony destroyed.`:`${a.ship}: roll ${a.roll}, To Hit ${a.toHit} — ${a.hit?"HIT":"MISS"}; ${a.effect}${a.stageAfter?`; Colony now ${a.stageAfter}`:""}.`);
  const outcome=target.homeworld&&result.destroyed?game.gameResult:(result.destroyed?(result.planetRemains?"Colony destroyed; planet remains available":"Planet and Colony destroyed"):"Colony survives");
  $("bombardResult").innerHTML=`<h3>Bombardment resolved</h3><p>${escapeHtml(target.name)} · ${escapeHtml(outcome)}.</p><ol>${lines.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ol><p class="muted">No Fleet Size Bonus was applied. Colony Defence and Defence technology were zero.</p>`;$("bombardResult").classList.remove("hidden");
  log(`${attacker==="replicators"?"Replicator":"Human"} bombardment of ${target.name}: ${lines.join(" ")}`);renderColonyOperations();render();save();
 }catch(e){toast(e.message||"Could not resolve bombardment.");}
};
function completeReplicatorColonisation(name,reason,hullPoints,singleHullShips){
 if(game.gameOver)throw new Error(game.gameResult||"The campaign has ended.");
 const result=CE.colonize(game.colonyRecords,{name,turn:game.turn,hullPoints,singleHullShips,reason});game.colonyRecords=result.colonies;syncColonyCount();
 const text=[...result.instructions,`One Hull Point expended; ${result.remainingHullPoints} Hull Point(s) remain in the physical force.`];
 log(`Replicators colonised ${name}, expending 1 Hull Point. ${result.convertedLargerShip?"A larger ship had to be converted back into Hulls first.":"One 1-Hull ship was removed."}`);save();return text;
}
$("colonizeBombardedPlanet").onclick=()=>{
 try{const b=game.lastBombardment;if(!b||b.attacker!=="replicators"||!b.destroyed||!b.planetRemains)throw new Error("No bombarded planet is currently available for Replicator colonisation.");
  const steps=completeReplicatorColonisation(b.name,"bombarded",Number($("bombardHullPoints").value),Number($("bombardSingleShips").value));game.lastBombardment=null;
  $("bombardResult").innerHTML+=`<h3>Replicator colonisation</h3><ol>${steps.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ol>`;render();renderColonyOperations();save();
 }catch(e){toast(e.message||"Could not colonise the planet.");}
};
$("colonizePlanet").onclick=()=>{
 try{const name=$("colonizePlanetName").value.trim(),reason=$("colonizeReason").value;
  const steps=completeReplicatorColonisation(name,reason,Number($("colonizeHullPoints").value),Number($("colonizeSingleShips").value));
  $("colonizeResult").innerHTML=`<h3>Colonisation order</h3><ol>${steps.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ol>`;$("colonizeResult").classList.remove("hidden");$("colonizePlanetName").value="";render();renderColonyOperations();save();
 }catch(e){toast(e.message||"Could not colonise the planet.");}
};

// ── v1.0 guided combat controller ─────────────────────────────────────────
const RC=window.ReplicatorCombat;
function currentCombat(){return game?.combatBattle||null;}
function combatStatus(html){const el=$("combatEngineStatus");el.innerHTML=html;el.classList.remove("hidden");}
function combatCard(title,summary,steps,why=""){
 const el=$("combatCurrentAction");
 el.innerHTML=`<div class="eyebrow">REPLICATOR COMBAT INSTRUCTION</div><h3>${escapeHtml(title)}</h3><p class="instruction-summary">${escapeHtml(summary)}</p><ol>${steps.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ol>${why?`<details class="why-details"><summary>Why this decision?</summary><p>${escapeHtml(why)}</p></details>`:""}`;
}
function combatLogAction(text){battleLog(text);renderGuidedCombat();}
function maybeLogCombatFinish(){
 const b=currentCombat();if(!b||!b.finished||b.finishLogged)return;
 b.finishLogged=true;
 const survivors=RC.alive(b).map(s=>s.name);
 const winner=b.winner==="replicators"?"Replicators":b.winner==="human"?"Human player":"Neither side";
 log(`Combat ended in Round ${b.round}. ${winner} remain. Surviving ships have repaired their damage under 5.6. Survivors: ${survivors.join(", ")||"none"}.`);
 save();
}
function renderCombatLedger(){
 const b=currentCombat(),el=$("combatUnitLedger");if(!b||!el)return;
 const sideHtml=(side,label)=>`<div class="combat-ledger-side"><h4>${label} · ${RC.alive(b,side).length} active</h4>${b.ships.filter(s=>s.side===side).map(s=>`<div class="combat-ledger-unit ${s.alive?"":"destroyed"}"><span>${escapeHtml(s.name)}${s.screened?" · screened":""}</span><span>${s.alive?`Damage ${s.damage}/${s.damageCapacity}${s.fired?" · fired":""}`:"Destroyed / retreated"}${s.damageAtEnd!==undefined?` · end damage ${s.damageAtEnd}`:""}</span></div>`).join("")}</div>`;
 el.innerHTML=sideHtml("replicators","REPLICATORS")+sideHtml("human","HUMAN PLAYER");
}
function renderCombatRoundBar(){
 const b=currentCombat();if(!b)return;
 $("combatRoundNumber").textContent=String(b.round);
 $("combatFleetBonus").textContent=b.fleetBonusSide?`${b.fleetBonusSide=== "replicators"?"Replicators":"Human"} +${b.fleetBonus}`:"None";
 $("combatUnitsRemaining").textContent=`${RC.alive(b,"replicators").length} / ${RC.alive(b,"human").length}`;
}
function renderHumanCombatAction(actor){
 const b=currentCombat(),ship=actor.ship,select=$("humanAttackTarget");
 $("humanActionPanel").classList.remove("hidden");$("replicatorRetreatPanel").classList.add("hidden");
 $("humanActionText").textContent=`${ship.name} is next to fire. Resolve its physical attack roll, then enter the 1d10 result. The app calculates the To Hit number.`;
 select.innerHTML=actor.targets.map(t=>{const p=RC.attackProfile(ship,t,b);return `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} — To Hit ${p.toHit} (Attack ${p.totalAttack} − Defence ${p.totalDefence})</option>`}).join("");
 const update=()=>{const t=b.ships.find(x=>x.id===select.value);if(!t)return;const p=RC.attackProfile(ship,t,b);$("humanToHitPreview").textContent=`To Hit: ${p.toHit}. Roll 1 always hits; otherwise a roll equal to or below ${p.toHit} scores a hit. Attack ${p.totalAttack} (including Fleet Size Bonus ${p.fleetBonus}) − Defence ${p.totalDefence}.`};
 select.onchange=update;update();
 $("humanRetreatChoice").value="fire";
 const canHumanRetreat=b.round>1&&! ["base","shipyard","fighter"].includes(ship.special);
 $("humanRetreatChoice").disabled=!canHumanRetreat;$("recordHumanRetreat").disabled=!canHumanRetreat;
 $("recordHumanAttack").disabled=false;
}
function hydrateCombatPending(b){
 if(!b?.pendingActor)return;
 const pending=b.pendingActor;
 if(pending.ship?.id)pending.ship=b.ships.find(s=>s.id===pending.ship.id)||pending.ship;
 if(Array.isArray(pending.targets))pending.targets=pending.targets.map(t=>b.ships.find(s=>s.id===t.id)).filter(Boolean);
}
function renderGuidedCombat(){
 const b=currentCombat(),active=$("combatEngineActive");
 if(!b){active.classList.add("hidden");combatStatus("<b>No guided battle in progress.</b><p>Enter both sides' combat units above, then start a battle.</p>");return;}
 active.classList.remove("hidden");hydrateCombatPending(b);renderCombatRoundBar();renderCombatLedger();
 $("combatRPPanel").classList.toggle("hidden",!b.finished||!!b.rpRecorded);
 const pendingRP=Number(game.pendingRP)||0;
 if(b.rpRecorded){$("combatRPPendingNotice").textContent=`${b.rpAdded||0} RP from this battle recorded. Campaign pending RP: ${pendingRP}; these points are credited when the next turn begins.`;$("combatRPPendingNotice").classList.remove("hidden");}else $("combatRPPendingNotice").classList.add("hidden");
 const pendingActor=b.pendingActor;
 $("humanActionPanel").classList.add("hidden");$("replicatorRetreatPanel").classList.add("hidden");$("screenedActionPanel").classList.add("hidden");
 $("nextCombatAction").classList.toggle("hidden",!!b.finished||!!pendingActor);
 $("nextCombatRound").classList.toggle("hidden",!!b.finished||!pendingActor||pendingActor.type!=="round-complete");
 if(b.finished){combatCard("Battle complete",`${b.winner==="replicators"?"Replicators win":b.winner==="human"?"Human player wins":"Both sides eliminated"}.`,["Return the surviving face-up ships to the map.","Damage on surviving ships is removed after combat."]);combatStatus(`<b>Battle complete · ${b.winner}</b><p>Surviving ships have been repaired. Review the unit ledger below.</p>`);maybeLogCombatFinish();}
 else if(pendingActor?.type==="human-action")renderHumanCombatAction(pendingActor);
 else if(pendingActor?.type==="screened-retreat"){
  $("screenedActionPanel").classList.remove("hidden");
  $("screenedActionText").textContent=`${pendingActor.ship.name} was screened this round and cannot fire. Under 5.7.1 it may retreat when its firing-order turn arrives, or remain screened.`;
  combatCard("Screened ship decision",`${pendingActor.ship.name} cannot fire this round because it was screened.`,["After Round 1, it may retreat at its normal place in the firing order.","If it does not retreat, it remains in the area and stays screened for this round."],"Screened units cannot fire or be fired upon, but may retreat only when it is their turn.");
 }
 else if(pendingActor?.type==="replicator-retreat"){
  $("replicatorRetreatPanel").classList.remove("hidden");
  $("replicatorRetreatText").textContent=`${pendingActor.ship.name} has reached its retreat decision. Human Hull Points: ${pendingActor.humanHull}; Replicator Hull Points: ${pendingActor.repHull}. Confirm a legal adjacent retreat under 5.9.1. A retreat cannot be made before Round 2.`;
  combatCard("Replicator retreat required",`${pendingActor.ship.name} must retreat if a legal route exists.`,["Check adjacent systems for a legal destination.","Confirm the retreat, or indicate that no legal retreat exists and the ship must fire."],"Replicator retreat threshold: human Hull Points are at least three times Replicator Hull Points, or the Flagship has taken two damage.");
 }
 else if(pendingActor?.type==="round-complete")combatCard(`Round ${b.round} complete`,"Every unscreened surviving unit has had its opportunity to fire.",["Review the damage and destroyed ships.","Choose any human ships to screen for the next round.","Begin the next firing round. Screening and Fleet Size Bonus are recalculated."]);
 else if(!b.finished)combatStatus(`<b>Battle in progress · Round ${b.round}</b><p>Use Next firing action to resolve the next unit in Weapon Class / Tactics / defender-priority order.</p>`);
 save();
}
async function startGuidedBattle(){
 try{
  if(currentCombat()&&currentCombat().finished&&!currentCombat().rpRecorded){toast("Record the RP earned from the previous battle before starting another battle.");return;}
  if(currentCombat()&&!currentCombat().finished&&!await appConfirm({title:"Replace unfinished battle?",message:"The current damage and firing sequence will be lost.",confirmLabel:"Replace Battle",danger:true}))return;
  const b=RC.createBattle({replicators:$ ("combatRepShips").value,human:$ ("combatHumanShips").value,attacker:$ ("combatAttacker").value,terrain:$ ("combatTerrain").value,noScreening:$ ("combatNoScreening").value==="yes",rp:game.rp,pdImproved:game.pdImprovedFromTurn!==null&&game.pdImprovedFromTurn!==undefined&&game.turn>=game.pdImprovedFromTurn});
  const screen=$ ("combatScreenedHuman").value.split(",").map(x=>x.trim()).filter(Boolean);
  const round=RC.startRound(b,screen);
  game.combatBattle=b;game.combatTemplates={replicators:$ ("combatRepShips").value,human:$ ("combatHumanShips").value};
  log(`Guided combat started: ${b.ships.length} combat units; terrain ${b.terrain}; attacker ${b.attacker}; Round 1 Fleet Size Bonus ${round.fleetBonusSide||"none"}.`);
  combatStatus(`<b>Battle started · Round 1</b><p>${round.repUnscreeened} unscreened Replicator units; ${round.humanUnscreened} unscreened human units. ${round.fleetBonusSide?`Fleet Size Bonus: ${round.fleetBonusSide} +1.`:"No Fleet Size Bonus."}</p>`);
  b.pendingActor=null;renderGuidedCombat();save();
 }catch(e){toast(e.message||"Could not start battle.");}
}
function applyPDKill(result,attacker){
 if(attacker.special!=="pd")return;
 const kills=(result.result?.destroyed||[]).filter(s=>s.special==="fighter").length;
 if(!kills)return;
 game.pdFightersKilled=(game.pdFightersKilled||0)+kills;
 if(game.pdFightersKilled>=3&&(game.pdImprovedFromTurn===null||game.pdImprovedFromTurn===undefined)){
  game.pdImprovedFromTurn=game.turn+1;
  log("Replicator Point Defence has destroyed three Fighters in total. PD Attack Strength improves to 7 against Fighters starting next turn; it remains 6 for the current player turn.");
 }
}
function resolveNextCombatAction(){
 const b=currentCombat();if(!b||b.finished)return;
 if(b.pendingActor){toast("Complete the pending firing or retreat action first.");return;}
 let actor=RC.nextActor(b);
 while(actor.type==="no-target"||actor.type==="screened-skip"){
  log(actor.type==="screened-skip"?`${actor.ship.name} remains screened and does not fire this round.`:`${actor.ship.name} has no eligible target and does not fire this round.`);save();actor=RC.nextActor(b);
 }
 if(actor.type==="finished"){renderGuidedCombat();return;}
 if(actor.type==="round-complete"){
  b.pendingActor=actor;renderGuidedCombat();return;
 }
 if(actor.type==="human-action"){
  b.pendingActor=actor;renderGuidedCombat();return;
 }
 if(actor.type==="replicator-retreat"){
  b.pendingActor=actor;renderGuidedCombat();return;
 }
 if(actor.type==="replicator-fire"){
  const result=RC.resolveReplicatorFire(b,actor.ship,(sides,purpose)=>rollDie(sides,purpose));
  applyPDKill(result,actor.ship);
  const a=result.action;
  combatCard(`${a.ship} fires`,`${a.hit?"HIT":"MISS"} against ${a.target}. Roll ${a.roll}; To Hit ${a.toHit}.`,[
   `Weapon Class ${a.profile.weaponClass}; Attack ${a.profile.totalAttack} − Defence ${a.profile.totalDefence} = To Hit ${a.toHit}.`,
   a.hit?`Apply one hit to ${a.target}. ${a.destroyed.length?`Destroyed: ${a.destroyed.join(", ")}.`:"The target survives with cumulative damage."}`:"No damage is applied.",
   "Continue to the next unit in firing order."
  ],"Combat is not simultaneous. Each unit fires once per round. Replicator target priorities are applied automatically.");
  log(`${a.ship} fired at ${a.target}: roll ${a.roll}, To Hit ${a.toHit}, ${a.hit?"hit":"miss"}${a.destroyed.length?"; destroyed "+a.destroyed.join(", "):""}.`);
  b.pendingActor=null;maybeLogCombatFinish();renderGuidedCombat();save();return;
 }
}
function recordHumanCombatAttack(){
 const b=currentCombat(),actor=b?.pendingActor;if(!b||actor?.type!=="human-action"){toast("There is no pending human firing action.");return;}
 try{
  const roll=Number($("humanAttackRoll").value),targetId=$("humanAttackTarget").value;
  const result=RC.resolveHumanFire(b,actor.ship,targetId,roll),a=result.action;
  combatCard(`${a.ship} fires`,`${a.hit?"HIT":"MISS"} against ${a.target}. Physical roll ${a.roll}; To Hit ${a.toHit}.`,[
   `Attack ${a.profile.totalAttack} − Defence ${a.profile.totalDefence} = To Hit ${a.toHit}.`,
   a.hit?`Apply one hit to ${a.target}. ${a.destroyed.length?`Destroyed: ${a.destroyed.join(", ")}.`:"The target survives with cumulative damage."}`:"No damage is applied.",
   "Continue to the next unit in firing order."
  ],"The human player rolls the physical die. The app records the result and applies the core combat damage rules.");
  log(`Human ${a.ship} fired at ${a.target}: physical roll ${a.roll}, To Hit ${a.toHit}, ${a.hit?"hit":"miss"}${a.destroyed.length?"; destroyed "+a.destroyed.join(", "):""}.`);
  b.pendingActor=null;$("humanAttackRoll").value="";maybeLogCombatFinish();renderGuidedCombat();save();
 }catch(e){toast(e.message||"Could not record human attack.");}
}
function recordCombatRetreat(side){
 const b=currentCombat(),actor=b?.pendingActor;if(!b||!actor){toast("There is no pending retreat decision.");return;}
 const legal=$(side==="replicators"?"replicatorRetreatLegal":"humanRetreatLegal").value==="yes";
 try{
  const result=RC.retreatShip(b,actor.ship.id,legal);log(`${side==="replicators"?"Replicator":"Human"} ship ${actor.ship.name} retreated from combat in Round ${b.round}.${actor.ship.special==="carrier"?" Check 16.1.2: carried Fighters may only remain if friendly ships or a Colony can absorb them, and they do not fire on the turn the Carrier retreats.":""}`);
  b.pendingActor=null;maybeLogCombatFinish();renderGuidedCombat();save();
 }catch(e){toast(e.message||"Retreat could not be recorded.");}
}
function replicatorStayAndFire(){
 const b=currentCombat(),actor=b?.pendingActor;if(!b||actor?.type!=="replicator-retreat")return;
 if($("replicatorRetreatLegal").value==="yes"){toast("Select 'No legal retreat exists' before continuing to fire.");return;}
 const result=RC.resolveReplicatorFire(b,actor.ship,(sides,purpose)=>rollDie(sides,purpose));applyPDKill(result,actor.ship);
 const a=result.action;log(`${a.ship} could not retreat and fired at ${a.target}: roll ${a.roll}, To Hit ${a.toHit}, ${a.hit?"hit":"miss"}.`);
 combatCard(`${a.ship} remains and fires`,`${a.hit?"HIT":"MISS"} against ${a.target}. Roll ${a.roll}; To Hit ${a.toHit}.`,[a.hit?`Apply one hit to ${a.target}. ${a.destroyed.length?`Destroyed: ${a.destroyed.join(", ")}.`:"Target survives."}`:"No damage is applied.","Continue to the next firing unit."],"No legal retreat location was available under 5.9.1.");
 b.pendingActor=null;maybeLogCombatFinish();renderGuidedCombat();save();
}
function skipHumanCombatFire(){
 const b=currentCombat(),actor=b?.pendingActor;if(!b||actor?.type!=="human-action"){toast("There is no pending human firing action.");return;}
 try{RC.skipFiring(b,actor.ship.id);log(`Human unit ${actor.ship.name} chose not to fire this round.`);b.pendingActor=null;renderGuidedCombat();save();}catch(e){toast(e.message||"Could not skip this firing action.");}
}
function recordScreenedRetreat(){
 const b=currentCombat(),actor=b?.pendingActor;if(!b||actor?.type!=="screened-retreat"){toast("There is no screened ship awaiting a retreat decision.");return;}
 const legal=$("screenedRetreatLegal").value==="yes";
 try{RC.retreatShip(b,actor.ship.id,legal);log(`Screened human ship ${actor.ship.name} retreated in Round ${b.round}.`);b.pendingActor=null;maybeLogCombatFinish();renderGuidedCombat();save();}catch(e){toast(e.message||"Retreat could not be recorded.");}
}
function keepScreenedShip(){
 const b=currentCombat(),actor=b?.pendingActor;if(!b||actor?.type!=="screened-retreat")return;
 try{RC.skipFiring(b,actor.ship.id);log(`${actor.ship.name} remained screened and did not fire this round.`);b.pendingActor=null;renderGuidedCombat();save();}catch(e){toast(e.message||"Could not complete screened action.");}
}
function recordHumanRetreat(){
 const b=currentCombat(),actor=b?.pendingActor;if(!b||actor?.type!=="human-action"){toast("There is no pending human firing action.");return;}
 if(b.round<2){toast("Retreat is only available after the first firing round.");return;}
 if($("humanRetreatChoice").value!=="retreat"){toast("Choose 'Retreat this ship' first.");return;}
 recordCombatRetreat("human");
}
function beginNextCombatRound(){
 const b=currentCombat();if(!b||b.pendingActor?.type!=="round-complete")return;
 try{
  const info=RC.startRound(b,$("combatScreenedHuman").value.split(",").map(x=>x.trim()).filter(Boolean));
  b.pendingActor=null;log(`Combat Round ${b.round} started. Fleet Size Bonus: ${info.fleetBonusSide||"none"}. Human screening: ${info.screening.screened.join(", ")||"none"}.`);
  combatCard(`Round ${b.round} begins`,info.fleetBonusSide?`${info.fleetBonusSide} receive the +1 Fleet Size Bonus this round.`:"No Fleet Size Bonus applies this round.",[
   `Unscreened Replicator combat units: ${info.repUnscreeened}.`,
   `Unscreened human combat units: ${info.humanUnscreened}.`,
   `Human screened ships: ${info.screening.screened.join(", ")||"none"}.`,
   "Firing order has been recalculated."
  ],"Screening and Fleet Size Bonus are recalculated at the start of every firing round.");renderGuidedCombat();save();
 }catch(e){toast(e.message||"Could not begin the next round.");}
}
function recordBattleResearchPoints(){
 const b=currentCombat();if(!b?.finished){toast("Research Points can only be recorded after combat ends.");return;}if(b.rpRecorded){toast("RP from this battle has already been recorded.");return;}
 const value=Number($("combatRPToAdd").value);if(!Number.isInteger(value)||value<0||value>15){toast("Enter a whole number from 0 to 15.");return;}
 game.pendingRP=(Number(game.pendingRP)||0)+value;b.rpRecorded=true;b.rpAdded=value;
 log(`${value} RP from this battle recorded as pending. Per 7.11.1.6R, they will not affect Replicator stats until the next turn.`);
 render();renderGuidedCombat();save();
}
async function clearGuidedBattle(){
 const b=currentCombat();if(b?.finished&&!b.rpRecorded){toast("Record RP from this battle before clearing it. Enter 0 if no RP was earned.");return;}
 if(!await appConfirm({title:"Clear guided battle?",message:"The current guided battle will be removed. The campaign and dice logs will remain.",confirmLabel:"Clear Battle",danger:true}))return;
 game.combatBattle=null;renderGuidedCombat();save();toast("Battle cleared.");
}
$("startCombatBattle").onclick=startGuidedBattle;
$("clearCombatBattle").onclick=clearGuidedBattle;
$("nextCombatAction").onclick=resolveNextCombatAction;
$("nextCombatRound").onclick=beginNextCombatRound;
$("recordHumanAttack").onclick=recordHumanCombatAttack;
$("skipHumanFire").onclick=skipHumanCombatFire;
$("recordReplicatorRetreat").onclick=()=>recordCombatRetreat("replicators");
$("replicatorStayFire").onclick=replicatorStayAndFire;
$("recordHumanRetreat").onclick=recordHumanRetreat;
$("recordScreenedRetreat").onclick=recordScreenedRetreat;
$("keepScreened").onclick=keepScreenedShip;
$("recordBattleRP").onclick=recordBattleResearchPoints;
if(game){
 game.colonyRecords=CE.normalize(game.colonyRecords,game.colonies||1);game.colonies=CE.fullReplicatorCount(game.colonyRecords);renderColonyOperations();
 game.pendingRP=Number(game.pendingRP)||0;
 game.pdFightersKilled=game.pdFightersKilled||0;
 if(game.combatTemplates){$("combatRepShips").value=game.combatTemplates.replicators||"";$("combatHumanShips").value=game.combatTemplates.human||"";}
 renderGuidedCombat();
}

if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
let deferredPrompt;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("installBtn").classList.remove("hidden")});$("installBtn").onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();deferredPrompt=null}};


// Save the latest in-memory campaign when the tab is backgrounded or refreshed.
window.addEventListener("pagehide",()=>{try{save();}catch(error){console.error("Final campaign save failed",error);}});
window.addEventListener("beforeunload",()=>{try{save();}catch(error){console.error("Final campaign save failed",error);}});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){try{save();}catch(error){console.error("Background campaign save failed",error);}}});
