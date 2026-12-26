// Search only local UI labels/statuses; never mutate breaker state to filter.
export function matchesHomeSearch(query:string,...fields:string[]){
  const normalized=fields.join(" ").toLocaleLowerCase();
  return query.toLocaleLowerCase().trim().split(/\s+/).every(word=>normalized.includes(word));
}
export function roomSupplyLabel(title:string,status:string,upstream?:{title:string;status:string}){
  return `${title}: ${status}${upstream?` · ${upstream.title}: ${upstream.status}`:""}`;
}

const roomLabels:Record<string,string>={
  chef:"G · Chef’s demonstration kitchen",
  quiet:"G · Quiet meditation garden",
  art:"G · Form / Field art gallery",
  workshop:"G · South maker workshop",
  reception:"G · Guest reception & party planning",
  fitness:"G · South fitness studio",
  terrace:"G · Open-air cinema terrace",
  arcade:"G · South estate arcade",
  screening:"G · Private screening pavilion",
  "Home":"Home",elevator:"Lift · Select a floor","speaker-gallery":"B · Speaker gallery",auditorium:"B · Auditorium floor",
  conservatory:"G · West conservatory",wellness:"G · East wellness pavilion",observatory:"G · North observatory terrace",
  atelier:"G · South art atelier",court:"G · West half-court",library:"G · North library",koi:"G · West koi garden",spa:"G · South thermal spa",greenhouse:"G · North botanical greenhouse",music:"G · Music pavilion",chess:"G · Southeast chess lounge",
  grounds:"G · Manhattan parcel",campus:"G · South leisure campus",foyer:"G · Foyer",gallery:"1 · Upper gallery",archive:"G · Archive",
  L1:"L1 · Original bedroom",L2:"L2 · Garden suite",L3:"L3 · Silk suite",L4:"L4 · West guest suite",L5:"L5 · East guest suite",
  kitchen:"G · Kitchen and dining",bath:"G · Bathroom",westGames:"G · Billiards",eastGames:"G · Table tennis",
  westLounge:"G · West lounge",eastLounge:"G · East lounge",
};
export function roomLocationLabel(zone:string,supply?:string|null){
  if(zone==="auditorium"&&supply==="studio")return "B · AV control room";
  if(zone==="auditorium"&&supply==="powerRoom")return "B · Electrical room";
  return roomLabels[zone]??zone.replace(/([a-z])([A-Z])/g,"$1 $2");
}
