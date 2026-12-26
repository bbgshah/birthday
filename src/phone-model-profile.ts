export function phoneModelDetail(mobile:boolean){
  return mobile?{slabCurve:12,slabBevel:2,backCurve:10,backBevel:2,lensSegments:20,ringSegments:24,ringTube:6,buttonCurve:8,buttonBevel:2,frontCamera:12}
    :{slabCurve:64,slabBevel:6,backCurve:40,backBevel:5,lensSegments:48,ringSegments:56,ringTube:10,buttonCurve:16,buttonBevel:3,frontCamera:24};
}
// In handset-local space, a broad key and restrained metallic edge glint
// give the mobile phone dimensional shading without compiling scene-light
// pipelines when the hidden model is first raised into view.
export function mobilePhoneShade(color:readonly [number,number,number],normal:readonly [number,number,number],metalness:number,roughness:number){
  const [x,y,z]=normal,key=Math.max(0,x*.36+y*.68+z*.64),edge=Math.max(0,Math.abs(x)*.72+Math.max(0,y)*.28);
  const diffuse=.64+.31*key+.03*Math.max(0,-z);
  const glint=(.035+.075*metalness)*(1-.60*roughness)*edge**4;
  return color.map(c=>Math.min(1,Math.max(0,c*diffuse+glint))) as [number,number,number];
}
