// Only a small raster of the game phone crosses the connection. Never accept peer DOM or input.
let css="", busy=false, previous="", refreshed=0;
let surface:HTMLCanvasElement|undefined;
let exportBlocked=false;
function styles() {
  if (css) return css;
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (rule instanceof CSSStyleRule && rule.selectorText.includes("#ph")) css+=rule.cssText;
      }
    } catch { /* A cross-origin stylesheet is not part of the game phone. */ }
  }
  return css.replace(/url\([^)]*\)/gi,"none")+
    "*{box-sizing:border-box;transition:none!important;animation:none!important}#phscr{--p:1px;font-family:Arial,sans-serif;color:white}";
}

// Avoid copying the DOM of minimized phone apps on every multiplayer frame.
function cloneVisible(node:Element):Node {
  if (node.id!=="phos" && node.id!=="pho-wins" && !node.querySelector("#pho-wins")) return node.cloneNode(true);
  const copy=node.cloneNode(false);
  for (const child of node.childNodes) {
    if (child instanceof Element && child.matches(".pw.hid")) continue;
    copy.appendChild(child instanceof Element ? cloneVisible(child) : child.cloneNode(true));
  }
  return copy;
}

function screenSVG(screen:HTMLElement) {
  const copy=screen.cloneNode(false) as HTMLElement;
  // Skip hidden app trees, particularly the large home grid and inactive windows.
  for (const child of screen.children) {
    if (child.id==="phos" && !screen.classList.contains("os")) continue;
    if (child.id==="phpc" && !screen.classList.contains("pc")) continue;
    copy.append(cloneVisible(child));
  }
  copy.querySelectorAll("script,style,link,object,embed,iframe,video,audio,canvas,img,input,textarea,select,[contenteditable],.pw.hid").forEach(el=>el.remove());
  // Do not expose passcode entry or keypad feedback.
  copy.querySelectorAll("#phpc .on,.pk").forEach(el=>el.remove());
  const body=new XMLSerializer().serializeToString(copy);
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="310" viewBox="0 0 393 846">'+
    '<foreignObject width="393" height="846"><div xmlns="http://www.w3.org/1999/xhtml" style="width:393px;height:846px">'+
    '<style><![CDATA['+styles()+']]></style>'+body+'</div></foreignObject></svg>');
}

export async function capturePhone(send:(frame:string)=>void) {
  const screen=document.querySelector<HTMLElement>("#ph.on #phscr");
  if (!screen || busy || document.hidden) return;
  busy=true;
  try {
    if (!surface) {
      surface=document.createElement("canvas");
      surface.width=144; surface.height=310;
    }
    const canvas=surface;
    const ctx=canvas.getContext("2d");
    if (!ctx) return;
    let frame="";
    if (!exportBlocked) try {
      const image=new Image();
      image.src=screenSVG(screen);
      await image.decode();
      ctx.clearRect(0,0,144,310);
      ctx.drawImage(image,0,0);
      frame=canvas.toDataURL("image/jpeg",.65);
    } catch (error) {
      exportBlocked=error instanceof DOMException && error.name==="SecurityError";
      canvas.width=144;
    }
    if (!frame) {
      // WebKit can disallow exporting a foreignObject. Keep the visible app and time.
      ctx.fillStyle="#602238";ctx.fillRect(0,0,144,310);
      ctx.textAlign="center";ctx.fillStyle="white";ctx.font="22px sans-serif";
      ctx.fillText(document.querySelector("#phtime")?.textContent??"",72,70,130);
      ctx.font="14px sans-serif";
      ctx.fillText((screen as HTMLElement & {visibleApp?:string}).visibleApp || (screen.classList.contains("os")?"Home":"Locked"),72,155,130);
      frame=canvas.toDataURL("image/jpeg",.65);
    }
    if (!screen.closest("#ph.on") || frame.length>24000) return;
    const now=performance.now();
    if (frame===previous && now-refreshed<2500) return;
    send(frame);
    previous=frame;
    refreshed=now;
  } finally { busy=false; }
}
