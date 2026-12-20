import "./party-chat.css";

export function partyChat(post: (text:string)=>boolean) {
  const panel=document.createElement("dialog");
  panel.id="party-chat";
  panel.setAttribute("aria-label","Party chat");
  panel.innerHTML=`<header>Party chat<button type="button" aria-label="Close chat">×</button></header>
    <section role="log" aria-label="Messages"></section><small role="status">Everyone in this party can read your messages.</small>
    <form><input autocomplete="off" maxlength="400" required aria-label="Message" placeholder="Message the party…" enterkeyhint="send"><button>Send</button></form>`;
  const log=panel.querySelector("section")!, input=panel.querySelector("input")!, status=panel.querySelector("small")!;
  const banner=document.createElement("button");
  banner.id="party-message";
  banner.type="button";
  banner.hidden=true;
  banner.setAttribute("aria-live","polite");
  document.body.append(panel,banner);
  let expiry=0;
  function open() {
    if (document.pointerLockElement) document.exitPointerLock();
    window.dispatchEvent(new Event("party:chat-open"));
    banner.hidden=true;
    if (!panel.open) panel.showModal();
    log.scrollTop=log.scrollHeight;
    input.focus();
  }
  banner.onclick=open;
  document.querySelector("[data-party-chat]")?.addEventListener("click",open);
  panel.querySelector("header button")!.addEventListener("click",()=>panel.close());
  window.addEventListener("party:chat",open);
  window.addEventListener("keydown",e=>{
    if(panel.open) {
      e.stopImmediatePropagation();
      if(e.key==="Escape"){e.preventDefault();panel.close();}
      return;
    }
    if(e.code!=="KeyC" || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
      (e.target as Element)?.closest?.("input,textarea,select,[contenteditable=true]")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    open();
  },true);
  function add(name:string,text:string,mine=false) {
    const row=document.createElement("p"), author=document.createElement("b");
    if(mine)row.className="mine";
    author.textContent=name;
    row.append(author,document.createTextNode(text));
    log.append(row);
    if(log.childElementCount>100)log.firstElementChild!.remove();
    log.scrollTop=log.scrollHeight;
    if(mine || panel.open)return;
    const modal=Array.from(document.querySelectorAll("dialog[open]")).pop();
    (modal??document.body).append(banner);
    banner.textContent=name+"  ·  "+text;
    banner.hidden=false;
    clearTimeout(expiry);
    expiry=window.setTimeout(()=>{banner.hidden=true;},5000);
  }
  panel.querySelector("form")!.onsubmit=e=>{
    e.preventDefault();
    const text=input.value.trim().slice(0,400);
    if(!text)return;
    if(!post(text)){status.textContent="No friends connected yet. Try again when someone joins.";return;}
    status.textContent="Sent to everyone in the party.";
    add("You",text,true);
    input.value="";
    input.focus();
  };
  return {add,clear(){log.replaceChildren();banner.hidden=true;input.value="";}};
}
