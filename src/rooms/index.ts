import {KOI_ROOM} from "./mansion/koi-layout.ts";
export const ROOM_IDS = ["L1", "L2", "L3", "L4", "L5"] as const;
export type RoomId = typeof ROOM_IDS[number];
// Service spaces have no bedroom device or saved light slots.
export const SERVICE_ROOM = "speaker-gallery" as const;
import { CONSERVATORY_ROOM } from "./mansion/conservatory-layout.ts";
import { WELLNESS_ROOM } from "./mansion/wellness-layout.ts";
import { OBSERVATORY_ROOM } from "./mansion/observatory-layout.ts";
import { ATELIER_ROOM } from "./mansion/atelier-layout.ts";
import { COURT_ROOM } from "./mansion/court-layout.ts";
import { LIBRARY_ROOM } from "./mansion/library-layout.ts";
export { CONSERVATORY_ROOM,WELLNESS_ROOM,OBSERVATORY_ROOM,ATELIER_ROOM,COURT_ROOM,LIBRARY_ROOM,KOI_ROOM };
export const WORLD_ROOMS = [...ROOM_IDS,SERVICE_ROOM,CONSERVATORY_ROOM,WELLNESS_ROOM,OBSERVATORY_ROOM,ATELIER_ROOM,COURT_ROOM,LIBRARY_ROOM,KOI_ROOM] as const;
