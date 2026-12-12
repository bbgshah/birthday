import type { Group } from "three";

import { buildBooth } from "./booth";

// AUD-N control room (projection booth): props are built in booth.ts, relative to the centre of its floor (y up).
export function populateControlNorth(contents: Group): void {
  buildBooth(contents, -1, "projection");
}
