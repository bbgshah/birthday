import { Box3, type DirectionalLight, type Group, type Mesh, type MeshStandardMaterial } from "three";
import { shadowRefreshGate } from "./shadow-refresh.ts";
import { DEFAULT_SHADOW_FOCUS,estateShadowFocus,sameShadowFocus,shadowFocusBias,type ShadowFocus } from "./shadow-focus.ts";

import {createSunCasterRevisions,type CasterScope} from "./shadow-casters.ts";

const casterRevisions=createSunCasterRevisions();
export function markEstateSunCasterMoved(scope?:CasterScope){casterRevisions.moved(scope);}

// Keep the shadow map tied to the estate rather than the camera. The sun
// moves with the civil clock, so static architectural shadows can be cached.
export function createEstateSunShadows(light: DirectionalLight, estate: Group) {
  const camera = light.shadow.camera;
  camera.left = camera.bottom = -56;
  camera.right = camera.top = 56;
  camera.near = .5;
  camera.far = 150;
  camera.updateProjectionMatrix();
  light.shadow.mapSize.set(2048,2048);
  light.shadow.normalBias = .065;
  light.shadow.bias = -.00016;
  light.shadow.radius = 2.4;
  light.shadow.intensity = .88;
  light.shadow.autoUpdate = false;

  let enabled = false,focus:ShadowFocus|undefined;
  let relevantRevision=0;
  const refreshGate=shadowRefreshGate();
  let meshes: {mesh:Mesh;casts:boolean}[] | undefined;
  function collect() {
    const result: {mesh:Mesh;casts:boolean}[] = [];
    estate.traverse(object => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      // Every opaque finish should receive the sun shadow, while only
      // architecture, fixed furniture, garden and moving shades cast it.
      let garden = false;
      for (let node = object.parent; node && node !== estate; node = node.parent) {
        if (node.name === "Garden") { garden = true; break; }
      }
      const casts=garden||object.name==="Garden"||object.name==="Mansion architecture"||
        object.name==="Mansion furniture"||object.userData.estateSunCaster===true;
      const list = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as MeshStandardMaterial[];
      if (!list.every(m => m.isMeshStandardMaterial && !m.transparent && m.alphaTest === 0)) return;
      result.push({mesh,casts});
    });
    return result;
  }
  return {
    setEnabled(next: boolean, refresh = false) {
      if (enabled !== next) {
        enabled = next;
        focus=undefined;
        light.castShadow = next;
        meshes ??= collect();
        // Disabling shadows is also the graphics-recovery fast path.
        // It needs neither transforms nor vertex bounds. For enable,
        // refresh only actual caster candidates and scan shared geometry
        // once (fresh each enable, so dynamic geometry cannot go stale).
        if(next)estate.updateMatrixWorld(true);
        const worldBounds = new Box3(), bounded=new Set<Mesh["geometry"]>();
        const materials = new Set<MeshStandardMaterial>();
        for (const {mesh,casts} of meshes) {
          let castsShadow=false;
          if(next&&casts){
            const geometry=mesh.geometry;
            if(!bounded.has(geometry)){
              geometry.computeBoundingBox();
              bounded.add(geometry);
            }
            const bounds=geometry.boundingBox;
            if(bounds)worldBounds.copy(bounds).applyMatrix4(mesh.matrixWorld);
            // A flat lawn receives shadows but never needs to cast one.
            castsShadow=!bounds||worldBounds.max.y-worldBounds.min.y>.08;
          }
          mesh.castShadow=castsShadow;
          mesh.receiveShadow=next;
          for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])materials.add(material as MeshStandardMaterial);
        }
        // Material dirtying is per unique material, not per mesh. All
        // shadow flags are already updated before renderer submission.
        for(const material of materials)material.needsUpdate=true;
        refreshGate.reset();
      }
      if (enabled && refresh) refreshGate.reset();
    },
    focus(visible:boolean,zone:string|null,position:{x:number;z:number},angle:number){
      if(!enabled)return DEFAULT_SHADOW_FOCUS;
      if(!visible)return focus??DEFAULT_SHADOW_FOCUS;
      const next=estateShadowFocus(zone,position.x,position.z,angle,focus);
      if(!sameShadowFocus(focus,next)){
        focus=next;
        camera.left=camera.bottom=-next.radius;
        camera.right=camera.top=next.radius;
        camera.updateProjectionMatrix();
        const bias=shadowFocusBias(next.radius);
        light.shadow.normalBias=bias.normal;
        light.shadow.radius=bias.filter;
        // A changed projection and cached texture cannot be combined.
        refreshGate.reset();
      }
      return focus!;
    },
    update(visible: boolean, angle: number) {
      if(!enabled)return;
      // Preserve a monotonic token so a region leaving the light frustum
      // cannot itself trigger an extra capture. A focus/projection change
      // already resets the refresh gate and captures the new map.
      if(visible)relevantRevision=Math.max(relevantRevision,casterRevisions.relevant({
        center:light.target.position,light:light.position,radius:focus?.radius??DEFAULT_SHADOW_FOCUS.radius
      }));
      if(refreshGate.shouldRefresh(visible,angle,relevantRevision,performance.now()))light.shadow.needsUpdate=true;
    },
  };
}
