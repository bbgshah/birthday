// Room-local luminaire plan. The same position/aim is used by the physical
// aperture and directional bake; rack coordinates are shared with scene.ts.
export const STUDIO_CEILING_Y=2.96;
export const STUDIO_RACK_X=[-.76,.1,.96,1.82] as const;
export const STUDIO_RACK_FRONT=-2.03;
export type StudioCircuit="studioCeiling"|"studioStrip";
type Point={x:number;y:number;z:number};
export type StudioFixture={kind:"downlight"|"rack"|"console";circuit:StudioCircuit;position:Point;target:Point;length:number;angle:number;penumbra:number;intensity:number;range:number};
export function studioLightPlan(width:number,depth:number):StudioFixture[]{
  const result:StudioFixture[]=[];
  const add=(kind:StudioFixture["kind"],circuit:StudioCircuit,position:Point,target:Point,length:number,angle:number,penumbra:number,intensity:number,range:number)=>
    result.push({kind,circuit,position,target,length,angle,penumbra,intensity,range});
  // Wide, overlapping room pools, not one unshielded fill. Leave the
  // monitor sightline and the technical rack crowns clear.
  for(const x of [-width*.32,-width*.055,width*.32])for(const z of [-depth*.155,depth*.23]){
    add("downlight","studioCeiling",{x,y:STUDIO_CEILING_Y-.042,z},
      {x,y:.34,z},.24,1.02,.55,7.2,4.8);
  }
  // Four individually aimed linear rack washes. The front of the cabinets
  // stays illuminated even when the main room lights are switched off.
  for(const x of STUDIO_RACK_X){
    add("rack","studioStrip",{x,y:STUDIO_CEILING_Y-.082,z:STUDIO_RACK_FRONT+.72},
      {x,y:1.32,z:STUDIO_RACK_FRONT+.035},.66,.54,.67,8,3.6);
  }
  // Two recessed console task strips above the sloping mixing surface.
  for(const z of [-.67,.67]){
    add("console","studioStrip",{x:-1.24,y:STUDIO_CEILING_Y-.084,z},
      {x:-1.9,y:.94,z},.80,.47,.68,7.3,3.5);
  }
  return result;
}
export function fixtureAim(f:StudioFixture){
  const x=f.target.x-f.position.x,y=f.target.y-f.position.y,z=f.target.z-f.position.z;
  return {yaw:Math.atan2(-x,-z),pitch:Math.atan2(Math.hypot(x,z),-y)};
}

// Very low-energy secondary diffuse bounce to keep acoustic corners from
// becoming black. These are the reflected ceiling pools, not extra bulbs.
export function studioBouncePlan(width:number){
  return [-width*.20,width*.20].map(x=>({position:{x,y:2.52,z:.44},intensity:2.8,range:4.6,circuit:"studioCeiling" as const}));
}
