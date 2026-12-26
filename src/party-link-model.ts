// The static game has one existing shared room. This is just its entry URL,
// not a private invitation token, authentication mechanism or session link.
export function gameEntryLink(href:string):string|null{
 try{
  const url=new URL(href);
  if(url.protocol!=="https:"&&url.protocol!=="http:")return null;
  // URL.origin omits userinfo. Keep the deployment's existing pathname
  // (including nested GitHub Pages paths and index.html) but no URL state.
  // Do not resolve the pathname as a new URL: a // path could change origin.
  url.username="";url.password="";url.search="";url.hash="";
  return url.href;
 }catch{return null;}
}
