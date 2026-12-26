export const MOVEMENT_KEY="birthday-movement-v1";
export type MovementOptions={toggleWalk:boolean;walkSensitivity:number;lookSensitivity:number;levelHorizon:boolean;captions:boolean};
export const DEFAULT_MOVEMENT:MovementOptions={toggleWalk:false,walkSensitivity:1,lookSensitivity:1,levelHorizon:false,captions:false};
const sensitivity=(n:unknown)=>typeof n==="number"&&Number.isFinite(n)?Math.min(1.5,Math.max(.5,n)):1;
export function normalizeMovement(value:unknown):MovementOptions{
  const p=value&&typeof value==="object"?value as Partial<MovementOptions>:{};
  return {toggleWalk:p.toggleWalk===true,walkSensitivity:sensitivity(p.walkSensitivity),lookSensitivity:sensitivity(p.lookSensitivity),levelHorizon:p.levelHorizon===true,captions:p.captions===true};
}
export function movementOptions():MovementOptions{
  try{return normalizeMovement(JSON.parse(localStorage.getItem(MOVEMENT_KEY)||"null"));}catch{return {...DEFAULT_MOVEMENT};}
}
export function saveMovementOptions(p:MovementOptions){
  try{localStorage.setItem(MOVEMENT_KEY,JSON.stringify(normalizeMovement(p)));}catch{}
}
const keyAlias:Record<string,string>={KeyW:"KeyW",ArrowUp:"KeyW",KeyS:"KeyS",ArrowDown:"KeyS",KeyA:"KeyA",ArrowLeft:"KeyA",KeyD:"KeyD",ArrowRight:"KeyD"};
const opposite:Record<string,string>={KeyW:"KeyS",KeyS:"KeyW",KeyA:"KeyD",KeyD:"KeyA"};
export function updateMovementKey(keys:Record<string,boolean>,code:string,down:boolean,toggle:boolean,repeated=false){
  const canonical=keyAlias[code];
  if(!toggle||!canonical){if(down)keys[code]=true;else delete keys[code];return;}
  if(!down||repeated)return;
  const enabled=!keys[canonical];
  for(const [alias,target] of Object.entries(keyAlias)){
    if(target===canonical||target===opposite[canonical])delete keys[alias];
  }
  if(enabled)keys[canonical]=true;
}
