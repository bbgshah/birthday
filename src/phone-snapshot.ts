// A local, read-only raster fallback for game-phone screens. WebKit may
// forbid exporting an SVG foreignObject through canvas; drawing visible
// geometry and text directly still works without loading any remote media.
import {privatePhoneScreen,sharedMediaStatusVisible} from "./phone-privacy.ts";
import { SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT } from "./phone-frame.ts";
export { SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT } from "./phone-frame.ts";
export const PRIVATE_PHONE_ELEMENTS="#phpc,.pk,.pcd,#pho-toast,#phmsg,#phisl .mt,#pho-sw .swcd,.pw.hid,[hidden],[inert],[data-no-share],script,style,link,object,embed,iframe,video,audio,canvas,img,image,foreignObject,input,textarea,select,[contenteditable]";
const privateNode=(node:Element)=>node.matches(PRIVATE_PHONE_ELEMENTS)||node.matches(".home-cinema [data-media-status]")&&!sharedMediaStatusVisible(node.textContent??"");
type Rect={left:number;top:number;right:number;bottom:number};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const intersect=(a:Rect,b:Rect):Rect=>({left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)});
const valid=(r:Rect)=>r.right-r.left>.35&&r.bottom-r.top>.35;
function modeHidden(screen:HTMLElement,node:Element){
  const unlocked=screen.classList.contains("os");
  const app=(screen as HTMLElement&{visibleApp?:string}).visibleApp;
  return (!unlocked&&node.id==="phos")||(unlocked&&node.id==="phlk")||(!!app&&node.id==="pho-hg");
}
const opaque=(value:string)=>!!value&&value!=="transparent"&&!/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(value);
function rounded(ctx:CanvasRenderingContext2D,x:number,y:number,width:number,height:number,radius:number){
  ctx.beginPath();
  if(typeof ctx.roundRect==="function")ctx.roundRect(x,y,width,height,radius);else ctx.rect(x,y,width,height);
}

function drawWallpaper(ctx:CanvasRenderingContext2D) {
  const bg=ctx.createLinearGradient(0,0,SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT);
  bg.addColorStop(0,"#7b3548");bg.addColorStop(.45,"#59213a");bg.addColorStop(1,"#240a16");
  ctx.fillStyle=bg;ctx.fillRect(0,0,SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT);
}

export function drawLockedSnapshot(screen:HTMLElement,ctx:CanvasRenderingContext2D) {
  drawWallpaper(ctx);
  ctx.fillStyle="#000";rounded(ctx,55,5,34,13,7);ctx.fill();
  ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="top";ctx.font="600 23px sans-serif";
  ctx.fillText(screen.querySelector("#phtime")?.textContent?.slice(0,12)??"",72,35,130);
  ctx.font="500 13px sans-serif";
  const name=screen.classList.contains("pc")||!screen.classList.contains("os")?"Locked":privatePhoneScreen(screen)?"Private app":(screen as HTMLElement&{visibleApp?:string}).visibleApp||"Home";
  ctx.fillText(name.slice(0,30),72,145,130);
  ctx.fillStyle="rgba(255,255,255,.85)";rounded(ctx,46,304,52,2,1);ctx.fill();
}

// The SVG path and fallback share the same privacy exclusions. Never
// mirror PIN entry, typed field values, hidden windows, external contents,
// or anything marked data-no-share by an app.
export function sanitizedPhoneCopy(screen:HTMLElement) {
  const copy=screen.cloneNode(false) as HTMLElement;
  // Keep the state classes, but the canonical mirror has no projected
  // screen transform or user-specific inline dimension.
  copy.removeAttribute("style");
  if(privatePhoneScreen(screen))return copy;
  let elements=0,characters=0;
  function cloneVisible(node:Element):Element|null{
    if(elements>=520||privateNode(node)||modeHidden(screen,node))return null;
    const style=getComputedStyle(node);
    if(style.display==="none"||style.visibility==="hidden"||Number(style.opacity||1)<.035)return null;
    elements++;
    const out=node.cloneNode(false) as Element;
    for(const attribute of [...out.attributes]){
      const name=attribute.name.toLowerCase(),value=attribute.value.trim();
      if(name.startsWith("on")||name==="src"||name==="srcset"||name==="value"||
        ((name==="href"||name==="xlink:href")&&!value.startsWith("#")))out.removeAttribute(attribute.name);
      else if(name==="style"&&/url\(/i.test(value))out.setAttribute("style",value.replace(/url\([^)]*\)/gi,"none"));
    }
    for(const child of node.childNodes){
      if(child instanceof Element){const cloned=cloneVisible(child);if(cloned)out.append(cloned);}
      else if(child.nodeType===Node.TEXT_NODE&&characters<8000){
        const value=(child.textContent??"").slice(0,Math.min(1200,8000-characters));
        characters+=value.length;out.append(document.createTextNode(value));
      }
    }
    return out;
  }
  for(const child of screen.children){const out=cloneVisible(child);if(out)copy.append(out);}
  return copy;
}

export function drawPhoneSnapshot(screen:HTMLElement,ctx:CanvasRenderingContext2D) {
  if(screen.classList.contains("pc")||privatePhoneScreen(screen)){drawLockedSnapshot(screen,ctx);return;}
  const bounds=screen.getBoundingClientRect();
  if(bounds.width<2||bounds.height<2){drawLockedSnapshot(screen,ctx);return;}
  const sx=SNAPSHOT_WIDTH/bounds.width,sy=SNAPSHOT_HEIGHT/bounds.height;
  // Layout units are unprojected CSS pixels, unlike screen bounding boxes.
  const cssX=SNAPSHOT_WIDTH/(screen.offsetWidth||bounds.width),cssY=SNAPSHOT_HEIGHT/(screen.offsetHeight||bounds.height);
  const styles=new Map<Element,CSSStyleDeclaration>();
  const css=(el:Element)=>{let style=styles.get(el);if(!style){style=getComputedStyle(el);styles.set(el,style);}return style;};
  const output=(r:Rect)=>({left:(r.left-bounds.left)*sx,top:(r.top-bounds.top)*sy,right:(r.right-bounds.left)*sx,bottom:(r.bottom-bounds.top)*sy});
  function clip(r:Rect){
    const o=output(r);ctx.beginPath();ctx.rect(o.left,o.top,o.right-o.left,o.bottom-o.top);ctx.clip();
  }
  function box(r:Rect,radius=0){
    const o=output(r),w=o.right-o.left,h=o.bottom-o.top;
    rounded(ctx,o.left,o.top,w,h,clamp(radius,0,Math.min(w,h)/2));
  }
  function text(value:string,r:Rect,style:CSSStyleDeclaration,alignment:CanvasTextAlign="left") {
    if(!value.trim()||!valid(r))return;
    const o=output(r);
    const fontSize=clamp(parseFloat(style.fontSize)*cssY||6,2.5,36);
    ctx.font=style.fontWeight+" "+fontSize+"px sans-serif";
    ctx.fillStyle=opaque(style.color)?style.color:"#fff";
    ctx.textAlign=alignment;ctx.textBaseline="top";
    ctx.fillText(value.slice(0,140),alignment==="right"?o.right:o.left,o.top,Math.max(1,o.right-o.left));
  }
  // Native vector paths are safe to draw without loading any SVG images or
  // following external references. Ignore unsupported transforms/elements.
  function icon(element:SVGSVGElement,r:Rect) {
    const v=element.viewBox.baseVal,o=output(r);
    if(v.width<=0||v.height<=0)return;
    ctx.save();
    ctx.translate(o.left,o.top);ctx.scale((o.right-o.left)/v.width,(o.bottom-o.top)/v.height);ctx.translate(-v.x,-v.y);
    let count=0;
    for(const shape of element.querySelectorAll("path,circle,rect,line,polyline,polygon")){
      if(++count>16)break;
      const s=css(shape),kind=shape.localName,get=(k:string)=>Number(shape.getAttribute(k)||0);
      let path:Path2D;
      try{
        if(kind==="path")path=new Path2D(shape.getAttribute("d")??"");
        else{
          path=new Path2D();
          if(kind==="circle")path.arc(get("cx"),get("cy"),Math.max(0,get("r")),0,Math.PI*2);
          else if(kind==="rect")path.rect(get("x"),get("y"),get("width"),get("height"));
          else if(kind==="line"){path.moveTo(get("x1"),get("y1"));path.lineTo(get("x2"),get("y2"));}
          else{
            const points=(shape.getAttribute("points")??"").trim().split(/[\s,]+/).map(Number);
            if(points.length<2||points.some(x=>!Number.isFinite(x)))continue;
            path.moveTo(points[0],points[1]);for(let i=2;i+1<points.length;i+=2)path.lineTo(points[i],points[i+1]);
            if(kind==="polygon")path.closePath();
          }
        }
        if(s.fill!=="none"&&opaque(s.fill)){ctx.fillStyle=s.fill;ctx.fill(path);}
        if(s.stroke!=="none"&&opaque(s.stroke)){ctx.strokeStyle=s.stroke;ctx.lineWidth=parseFloat(s.strokeWidth)||1;ctx.lineCap=s.strokeLinecap as CanvasLineCap;ctx.lineJoin=s.strokeLinejoin as CanvasLineJoin;ctx.stroke(path);}
      }catch{ /* Unsupported icon path: keep its native button background. */ }
    }
    ctx.restore();
  }

  drawWallpaper(ctx);
  let elements=0,words=0;
  const visit=(node:Element,parentClip:Rect,parentOpacity:number)=>{
    if(elements>=220||privateNode(node)||modeHidden(screen,node))return;
    const s=css(node),alpha=parentOpacity*Number(s.opacity||1);
    if(s.display==="none"||s.visibility==="hidden"||alpha<.035)return;
    const rect=node.getBoundingClientRect(),visible=intersect(parentClip,rect);
    if(!valid(visible))return;
    elements++;
    ctx.save();ctx.globalAlpha=alpha;clip(visible);
    if(node.id!=="phwp"&&opaque(s.backgroundColor)){
      box(rect,(parseFloat(s.borderTopLeftRadius)||0)*Math.min(cssX,cssY));ctx.fillStyle=s.backgroundColor;ctx.fill();
    }
    if(parseFloat(s.borderTopWidth)>0&&opaque(s.borderTopColor)){
      box(rect,(parseFloat(s.borderTopLeftRadius)||0)*Math.min(cssX,cssY));ctx.lineWidth=Math.max(.3,parseFloat(s.borderTopWidth)*cssX);ctx.strokeStyle=s.borderTopColor;ctx.stroke();
    }
    if(node instanceof SVGSVGElement)icon(node,rect);
    else{
      for(const child of node.childNodes){
        if(words>=250||child.nodeType!==Node.TEXT_NODE)continue;
        const value=child.textContent??"";
        // Ranges know the real visible line and scroll layout. The bounded
        // word budget prevents a long app page from stalling multiplayer.
        const range=document.createRange();
        for(const m of value.slice(0,1200).matchAll(/\S+/g)){
          if(++words>250)break;
          range.setStart(child,m.index!);range.setEnd(child,m.index!+m[0].length);
          const r=range.getBoundingClientRect();if(valid(intersect(visible,r)))text(m[0],r,s);
        }
      }
      const state=node.getAttribute("data-value");
      if(state&&node.matches("button")&&node.hasAttribute("aria-pressed"))text(state,{left:rect.left+rect.width*.45,top:rect.top+rect.height*.32,right:rect.right-8/sx,bottom:rect.bottom},s,"right");
    }
    ctx.restore();
    if(node instanceof SVGSVGElement)return;
    // Keep scrolled app content inside the visible app surface.
    const childClip=[s.overflow,s.overflowX,s.overflowY].some(v=>["auto","scroll","hidden","clip"].includes(v))?visible:parentClip;
    for(const child of orderedChildren(node))visit(child,childClip,alpha);
  };
  function orderedChildren(node:Element){
    return [...node.children].sort((a,b)=>(parseInt(css(a).zIndex)||0)-(parseInt(css(b).zIndex)||0));
  }
  for(const child of orderedChildren(screen))visit(child,bounds,1);
}
