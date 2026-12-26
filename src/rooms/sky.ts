import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, RepeatWrapping, Vector2, Vector3, type Scene } from "three";
import { Fn, If, float, mix, positionLocal, smoothstep, texture, uniform, vec2, vec3 } from "three/tsl";
import { rng } from "./auditorium/tex";
import { moonAlbedo, type celestialSample } from "./mansion/celestial.ts";
import { cirrusField,MIE_G } from "./mansion/sky-scattering.ts";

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
  const cirrus=cirrusField(n);
  for (let i=0;i<data.length;i+=4) {
    data[i+1]=random()<.002 ? 70+185*random() : 0;
    data[i+2]=data[i+1] ? Math.round(255*random()) : 0;
    data[i+3]=cirrus[i/4];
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
  const lunarMap=new DataTexture(moonAlbedo(),128,128);
  lunarMap.magFilter=LinearFilter;
  lunarMap.minFilter=LinearMipmapLinearFilter;
  lunarMap.generateMipmaps=lunarMap.needsUpdate=true;
  const sunVisible=uniform(1),moonVisible=uniform(0),moonIlluminated=uniform(0),rain=uniform(0);
  const moon=uniform(new Vector3()),moonRight=uniform(new Vector3()),moonUp=uniform(new Vector3()),moonLight=uniform(new Vector3());
  const light=uniform(new Vector3()), strength=uniform(0), drift=uniform(0),highDrift=uniform(new Vector2());
  const ray=positionLocal.normalize();
  const elevation=ray.y.max(0);
  const day=smoothstep(.035,.95,strength);
  const moonFill=moonIlluminated.mul(moonVisible);
  const nightBlue=vec3(.004,.009,.026).add(vec3(.009,.016,.027).mul(moonFill));
  const clearBlue=mix(nightBlue,mix(vec3(.075,.31,.90),vec3(.17,.45,.91),rain),day);
  const overcast=mix(vec3(.018,.026,.043),vec3(.33,.39,.46),day);
  const cosine=ray.dot(light).clamp(-1,1);
  const alignment=cosine.max(0);
  // Rayleigh's symmetric molecular lobe and the normalised aerosol lobe
  // give a bright circumsolar region and cooler antisolar sky. Unlike the
  // tight disc/halo, this is visible tens of degrees from the sun.
  const rayleigh=cosine.mul(cosine).add(1).mul(.5);
  const mie=float((1-MIE_G)**3).div(float(1+MIE_G*MIE_G).sub(cosine.mul(2*MIE_G)).max(.001).pow(1.5));
  const blue=mix(clearBlue.mul(mix(1,mix(.88,1.10,rayleigh),day)),overcast,rain.mul(.74));
  // Forward scattering warms the haze around the sun without tinting the whole sky.
  const twilight=day.mul(strength.oneMinus().clamp(0,1)).mul(2).clamp(0,1);
  const haze=alignment.pow(5).mul(smoothstep(0,.5,elevation).oneMinus()).mul(twilight).mul(rain.mul(.8).oneMinus()).mul(.4);
  const aerosol=mie.mul(day).mul(smoothstep(.05,.65,elevation).oneMinus().mul(.60).add(.40)).mul(rain.oneMinus()).mul(.24);
  const antisolar=smoothstep(.0,.28,elevation).mul(smoothstep(.28,.58,elevation).oneMinus()).mul(cosine.negate().max(0).pow(3)).mul(twilight).mul(rain.oneMinus());
  const air=mix(horizon,blue,smoothstep(0,.85,elevation)).add(sun.mul(haze.add(aerosol))).add(vec3(.085,.035,.06).mul(antisolar));
  const plane=ray.xz.div(elevation.add(.18));
  const cloudUV=plane.mul(.21).add(vec2(drift,0));
  const density=texture(map,cloudUV).r;
  // A single offset sample approximates the cloud's sun-facing slope.
  // This creates lit edges and shaded interiors without ray marching or extra textures.
  const sunward=texture(map,cloudUV.add(light.xz.mul(.035))).r;
  const dryDay=day.mul(rain.oneMinus());
  const slope=density.sub(sunward).mul(dryDay.mul(4).add(4)).add(.5).clamp(0,1);
  const shape=smoothstep(float(.39).add(dryDay.mul(.027)).sub(rain.mul(.15)),float(.67).sub(dryDay.mul(.045)).sub(rain.mul(.12)),density);
  const veil=shape.mul(smoothstep(.01,.23,elevation));
  const nightCloud=moonFill.mul(.72).add(.28);
  const shaded=mix(vec3(.027,.042,.069).mul(nightCloud),mix(vec3(.22,.30,.46),vec3(.31,.40,.54),rain),day);
  const lit=mix(vec3(.075,.11,.19).mul(nightCloud),sun.mul(mix(1.32,.95,rain)),day);
  const silver=alignment.pow(16).mul(shape.oneMinus()).mul(day).mul(dryDay.mul(.32).add(.45));
  const cloudColor=mix(mix(shaded,lit,slope).add(sun.mul(silver)),overcast,rain.mul(.8));
  // A higher, thinner layer travels at a different wind speed. Sample the
  // packed ice-filament channel once, behind the thicker low cloud.
  const highPlane=ray.xz.div(elevation.add(.42));
  const highUV=vec2(highPlane.x.mul(.87).sub(highPlane.y.mul(.5)),highPlane.x.mul(.5).add(highPlane.y.mul(.87))).mul(.32).add(highDrift);
  const highDensity=texture(map,highUV).a;
  const highVeil=smoothstep(.17,.61,highDensity).mul(smoothstep(.02,.25,elevation)).mul(rain.mul(.96).oneMinus());
  const highColor=mix(vec3(.04,.058,.085).mul(nightCloud),mix(vec3(.60,.73,.91),sun,.63).add(sun.mul(mie.mul(.15))),day);
  const highSky=mix(air,highColor,highVeil.mul(.48));
  const clouds=mix(highSky,cloudColor,veil.mul(.88));
  const starSample=texture(map,ray.xz.div(elevation.add(1)).mul(3));
  const stars=mix(vec3(.74,.85,1),vec3(1,.89,.72),starSample.b)
    .mul(starSample.g.pow(1.4).mul(1.25)).mul(smoothstep(.045,.24,strength).oneMinus()).mul(veil.oneMinus()).mul(highVeil.mul(.8).oneMinus()).mul(rain.mul(.9).oneMinus()).mul(smoothstep(.02,.32,elevation));
  // Project the moving moon into its own tangent frame. The normal of a
  // sphere at each point gives a clean waxing/waning terminator. Its disc
  // is slightly enlarged for legibility at small browser resolutions.
  const nightSky=Fn(()=>{
    const result=clouds.add(stars).toVar();
    // The branch is uniform across the screen, so the additional texture
    // lookup and projection are skipped whenever the moon is below the horizon.
    If(moonVisible.greaterThan(.001),()=>{
      const moonAlignment=ray.dot(moon).clamp(0,1);
      const lunarUV=vec2(ray.dot(moonRight),ray.dot(moonUp)).div(.009);
      const lunarRadius=lunarUV.dot(lunarUV);
      const lunarDisc=smoothstep(.88,1.08,lunarRadius).oneMinus().mul(smoothstep(.9995,.99995,moonAlignment));
      const lunarNormal=vec3(lunarUV,float(1).sub(lunarRadius).max(0).sqrt());
      const phase=lunarNormal.dot(moonLight).max(0).pow(.8);
      const regolith=texture(lunarMap,lunarUV.mul(.5).add(.5)).r;
      const moonColor=vec3(.9,.93,1).mul(regolith.mul(phase).mul(2.25).add(.014));
      const moonVisibility=moonVisible.mul(day.mul(.78).oneMinus()).mul(veil.oneMinus()).mul(highVeil.mul(.8).oneMinus()).mul(rain.mul(.9).oneMinus());
      const lunarHalo=moonAlignment.pow(1250).mul(moonIlluminated).mul(moonVisibility).mul(day.oneMinus()).mul(.035);
      result.assign(mix(result,moonColor,lunarDisc.mul(moonVisibility)).add(vec3(.75,.84,1).mul(lunarHalo)));
    });
    return result;
  })();
  const glow=alignment.pow(18).mul(.13).add(alignment.pow(180).mul(.18)).add(alignment.pow(550).mul(.65));
  const disk=smoothstep(.99991,.99998,alignment).mul(5);
  scene.backgroundNode=nightSky.add(sun.mul(glow.add(disk)).mul(strength).mul(sunVisible).mul(rain.mul(.90).oneMinus()).mul(veil.mul(.85).oneMinus()).mul(highVeil.mul(.27).oneMinus()));
  return (sample:{sky:Color;sun:Color;strength:number;angle:number;celestial:ReturnType<typeof celestialSample>;rain?:number}, now:number) => {
    horizon.value.copy(sample.sky);
    sun.value.copy(sample.sun);
    strength.value=sample.strength;
    rain.value=sample.rain??0;
    const c=sample.celestial;
    sunVisible.value=c.sunVisible;
    moonVisible.value=c.moonVisible;
    moonIlluminated.value=c.illuminated;
    moon.value.fromArray(c.direction);
    moonRight.value.fromArray(c.right);
    moonUp.value.fromArray(c.up);
    moonLight.value.fromArray(c.light);
    light.value.set(35*Math.cos(sample.angle),8+34*Math.sin(sample.angle),26).normalize();
    drift.value=(now*.000002)%1;
    highDrift.value.set((-now*.00000064)%1,(now*.00000034)%1);
  };
}
