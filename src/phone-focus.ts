// A visible focus order for the projected handset. Only wrap at its edges;
// native controls retain ordinary tab/shift-tab behavior inside.
const CANDIDATES='button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),iframe,[tabindex]:not([tabindex="-1"]),[contenteditable=true]';
export function visiblePhoneTargets(root:HTMLElement){
 return [...root.querySelectorAll<HTMLElement>(CANDIDATES)].filter(el=>{
  if(el.tabIndex<0||el.closest("[inert],[hidden],[aria-hidden=true]")||!el.getClientRects().length)return false;
  for(let p:HTMLElement|null=el;p&&p!==root;p=p.parentElement){
   const style=p.ownerDocument.defaultView?.getComputedStyle(p);if(!style)return false;if(style.display==="none"||style.visibility==="hidden"||Number(style.opacity||1)<.02)return false;
  }
  return true;
 });
}
export function focusSafely(el:HTMLElement|undefined|null){
 try{el?.focus({preventScroll:true});}catch{}
}
export function phoneTabTarget<T>(items:readonly T[],active:T|undefined,reverse:boolean):T|undefined{
 if(!items.length)return undefined;
 const index=active===undefined?-1:items.indexOf(active);
 if(index<0)return reverse?items[items.length-1]:items[0];
 return reverse&&index===0?items[items.length-1]:!reverse&&index===items.length-1?items[0]:undefined;
}
export function keepPhoneTab(event:KeyboardEvent,root:HTMLElement){
 if(event.key!=="Tab"||event.defaultPrevented)return;
 const items=visiblePhoneTargets(root),target=phoneTabTarget(items,document.activeElement as HTMLElement,event.shiftKey);
 if(target){event.preventDefault();event.stopPropagation();focusSafely(target);}
 else if(!items.length){event.preventDefault();event.stopPropagation();}
}
