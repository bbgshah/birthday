import {CHEF_ROOM} from "./mansion/chef-layout.ts";
import {QUIET_ROOM} from "./mansion/quiet-garden-layout.ts";
import {ART_ROOM} from "./mansion/art-layout.ts";
import {WORKSHOP_ROOM} from "./mansion/workshop-layout.ts";
import {RECEPTION_ROOM} from "./mansion/reception-layout.ts";
import {SPA_ROOM} from "./mansion/spa-layout.ts";
import {CAMPUS_ROOM} from "./mansion/campus-layout.ts";
import {FITNESS_ROOM} from "./mansion/fitness-layout.ts";
import {TERRACE_ROOM} from "./mansion/terrace-layout.ts";
import {ARCADE_ROOM} from "./mansion/arcade-layout.ts";
import {SCREENING_ROOM} from "./mansion/screening-layout.ts";
import {MUSIC_ROOM} from "./mansion/music-layout.ts";
import {GREENHOUSE_ROOM} from "./mansion/greenhouse-layout.ts";
import {CHESS_ROOM} from "./mansion/chess-layout.ts";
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
export { CONSERVATORY_ROOM,WELLNESS_ROOM,OBSERVATORY_ROOM,ATELIER_ROOM,COURT_ROOM,LIBRARY_ROOM,KOI_ROOM,SPA_ROOM,CAMPUS_ROOM,GREENHOUSE_ROOM,CHESS_ROOM,MUSIC_ROOM,SCREENING_ROOM,ARCADE_ROOM,FITNESS_ROOM,RECEPTION_ROOM,ART_ROOM,WORKSHOP_ROOM,TERRACE_ROOM,QUIET_ROOM,CHEF_ROOM };
export const WORLD_ROOMS = [...ROOM_IDS,SERVICE_ROOM] as const;
// Detached garden pavilion IDs accepted only to retire stale local map selections.
export const RETIRED_ESTATE_ROOMS = [CONSERVATORY_ROOM,WELLNESS_ROOM,OBSERVATORY_ROOM,ATELIER_ROOM,COURT_ROOM,LIBRARY_ROOM,KOI_ROOM,SPA_ROOM,CAMPUS_ROOM,GREENHOUSE_ROOM,CHESS_ROOM,MUSIC_ROOM,SCREENING_ROOM,ARCADE_ROOM,FITNESS_ROOM,RECEPTION_ROOM,ART_ROOM,WORKSHOP_ROOM,TERRACE_ROOM,QUIET_ROOM,CHEF_ROOM] as const;
