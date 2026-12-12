import type { Group } from "three";

import { buildBooth } from "./booth";

// AUD-S control room (sound booth): props are built in booth.ts, relative to the centre of its floor (y up).
export function populateControlSouth(contents: Group): void {
  buildBooth(contents, 1, "sound");
}
