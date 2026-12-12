import type { Group } from "three";

import { buildStudio, type StudioApi } from "./studio";

// AUD-N control room: the audio/video control room (see studio/). Positions are relative to the centre of the floor.
export function populateControlNorth(contents: Group, api: StudioApi) {
  return buildStudio(contents, api);
}
