import * as THREE from "three";

import { CENTER, SCREEN } from "./layout";
import { createCinemaPlayer } from "./movie";
import type { Kit } from "./kit";
import { screenFixtures } from "../mansion/screen-light";
import {screenSegments} from "./hall-detail-model.ts";
import {isMobileScreen} from "../../video-render";

export function buildScreen(kit: Kit) {
  const { radius, panelWidth, panelHeight, bottom } = SCREEN;
  const arc = panelWidth / radius;
  const panel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius,radius,panelHeight,screenSegments(isMobileScreen(navigator)),1,true,-Math.PI/2-arc/2,arc),
    kit.mats.panel,
  );
  panel.name = "Auditorium screen panel";
  panel.position.set(CENTER.x,bottom+panelHeight/2,CENTER.z);
  kit.parent.add(panel);
  screenFixtures(kit.parent);
  return createCinemaPlayer(panel);
}
