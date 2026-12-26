import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, RepeatWrapping, Vector3, type Scene } from "three";
import { mix, positionLocal, smoothstep, texture, uniform, vec2, vec3 } from "three/tsl";
import { rng } from "./auditorium/tex";

// Periodic octave noise and pinpoints share a single mipmapped texture.
// The sky stays fixed under camera translation, including in reflection captures.
function skyMap() {
  const n = 256, data = new Uint8Array(n*n*4), random = rng(547);
  for (let cells=4;cells<=128;cells*=2) {
    const lattice = Float32Array.from({length:cells*cells},random);
    const at = (x:number,y:number) => lattice[(x%cells)+(y%cells)*cells];
    for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
      const u=x*cells/n,v=y*cells/n,i=Math.floor(u),j=Math.floor(v);
      const f=MathUtils.smoothstep(u-i,0,1), g=MathUtils.smoothstep(v-j,0,1);
      const a=MathUtils.lerp(at(i,j),at(i+1,j),f);
      const b=MathUtils.lerp(at(i,j+1),at(i+1,j+1),f);
      data[4*(x+y*n)] += Math.round(MathUtils.lerp(a,b,g)*480/cells);
    }
  }
  for (let i=0;i<data.length;i+=4) {
    data[i+1]=random()<.002 ? 70+185*random() : 0;
    data[i+3]=255;
  }
  const map = new DataTexture(data,n,n);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

export function installSky(scene: Scene) {
  const map=skyMap(), horizon=uniform(new Color()), sun=uniform(new Color());
  const light=uniform(new Vector3()), strength=uniform(0), drift=uniform(0);
  const ray=positionLocal.normalize();
  const elevation=ray.y.max(0);
  const day=smoothstep(.035,.95,strength);
  const blue=mix(vec3(.035,.064,.15),vec3(.17,.45,.91),day);
  const alignment=ray.dot(light).clamp(0,1);
  // Forward scattering warms the haze around the sun without tinting the whole sky.
  const twilight=day.mul(strength.oneMinus().clamp(0,1)).mul(2).clamp(0,1);
  const haze=alignment.pow(5).mul(smoothstep(0,.5,elevation).oneMinus()).mul(twilight).mul(.4);
  const air=mix(horizon,blue,smoothstep(0,.85,elevation)).add(sun.mul(haze));
  const plane=ray.xz.div(elevation.add(.18));
  const cloudUV=plane.mul(.21).add(vec2(drift,0));
  const density=texture(map,cloudUV).r;
  // A single offset sample approximates the cloud's sun-facing slope.
  // This creates lit edges and shaded interiors without ray marching or extra textures.
  const sunward=texture(map,cloudUV.add(light.xz.mul(.035))).r;
  const slope=density.sub(sunward).mul(4).add(.5).clamp(0,1);
  const shape=smoothstep(.39,.67,density);
  const veil=shape.mul(smoothstep(.01,.23,elevation));
  const shaded=mix(vec3(.028,.044,.075),vec3(.31,.40,.54),day);
  const lit=mix(vec3(.085,.12,.22),sun.mul(.95),day);
  const silver=alignment.pow(16).mul(shape.oneMinus()).mul(day).mul(.45);
  const cloudColor=mix(shaded,lit,slope).add(sun.mul(silver));
  const clouds=mix(air,cloudColor,veil.mul(.88));
  const stars=texture(map,ray.xz.div(elevation.add(1)).mul(3)).g
    .mul(day.oneMinus()).mul(veil.oneMinus()).mul(smoothstep(.02,.32,elevation));
  const glow=alignment.pow(18).mul(.13).add(alignment.pow(180).mul(.18)).add(alignment.pow(550).mul(.65));
  const disk=smoothstep(.99991,.99998,alignment).mul(5);
  scene.backgroundNode=clouds.add(stars).add(sun.mul(glow.add(disk)).mul(strength).mul(veil.mul(.85).oneMinus()));
  return (sample:{sky:Color;sun:Color;strength:number;angle:number}, now:number) => {
    horizon.value.copy(sample.sky);
    sun.value.copy(sample.sun);
    strength.value=sample.strength;
    light.value.set(35*Math.cos(sample.angle),8+34*Math.sin(sample.angle),26).normalize();
    drift.value=(now*.000002)%1;
  };
}
