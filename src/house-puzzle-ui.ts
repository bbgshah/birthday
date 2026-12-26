import {getHousePuzzle,tapHousePuzzle,resetHousePuzzle} from "./house-puzzle.ts";
import "./house-puzzle.css";
export function housePuzzleUI(parent:HTMLElement){
 const section=document.createElement("section");section.className="map-coop-puzzle";
 section.innerHTML='<h2>Cooperative lights puzzle</h2><p>Work together to switch all sixteen squares off. Tapping a square changes it and its adjacent neighbors. Join or leave locally at any time.</p><button class="puzzle-join" type="button">Join cooperative puzzle</button><div class="puzzle-board" hidden><p class="puzzle-status" role="status"></p><div role="group" aria-label="Four-by-four cooperative puzzle" class="puzzle-grid"></div><button class="puzzle-reset" type="button">Restart shared puzzle</button><div class="puzzle-confirm" hidden><p>Restart the board for all players?</p><button class="puzzle-cancel" type="button">Cancel</button><button class="puzzle-restart" type="button">Confirm restart</button></div></div>';
 parent.append(section);
 const $=<T extends HTMLElement>(s:string)=>section.querySelector<T>(s)!;
 const join=$<HTMLButtonElement>(".puzzle-join"),board=$(".puzzle-board"),grid=$(".puzzle-grid"),status=$(".puzzle-status"),confirm=$(".puzzle-confirm");
 let joined=false,signature="",round=0;
 const cells=Array.from({length:16},(_,i)=>{
   const b=document.createElement("button");b.type="button";b.dataset.cell=String(i);b.onclick=()=>{if(joined)tapHousePuzzle(i);render();};grid.append(b);return b;
 });
 function render(){
   board.hidden=!joined;join.textContent=joined?"Leave puzzle":"Join cooperative puzzle";join.setAttribute("aria-pressed",String(joined));
   if(!joined)return;
   const value=getHousePuzzle(),key=JSON.stringify(value);if(key===signature)return;signature=key;
   if(round!==value.round){round=value.round;confirm.hidden=true;}
   const count=value.board.toString(2).replaceAll("0","").length;
   status.textContent=value.board===0?`Solved together · ${value.moves} moves!`:`Round ${value.round} · ${count} lights on · ${value.moves} moves`;
   cells.forEach((b,i)=>{
     const active=!!(value.board&(1<<i));b.setAttribute("aria-pressed",String(active));
     b.setAttribute("aria-label",`Row ${Math.floor(i/4)+1}, column ${i%4+1}: ${active?"On":"Off"}`);
     b.textContent=active?"On":"Off";b.disabled=value.board===0;
   });
 }
 join.onclick=()=>{joined=!joined;signature="";confirm.hidden=true;render();};
 $(".puzzle-reset").onclick=()=>{confirm.hidden=false;confirm.querySelector<HTMLButtonElement>(".puzzle-cancel")?.focus();};
 $(".puzzle-cancel").onclick=()=>{confirm.hidden=true;};
 $(".puzzle-restart").onclick=()=>{confirm.hidden=true;if(joined)resetHousePuzzle();render();};
 render();return {render};
}
