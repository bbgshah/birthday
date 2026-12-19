import { gamingChair } from "./gaming-chair";
import { DISPLAYS, standby } from "./workstation";
import { Group, MeshStandardMaterial, type Object3D } from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { legacyDevices } from "./legacy-room/layout";
import { SUITES, UPPER, type Bounds } from "./layout";

const upperDevices = SUITES.map(s => {
  const west = s.x1 < 18, rear = s.z1 < 0, inner = west ? s.x2 : s.x1;
  const deskX = inner + (west ? -.53 : .53), deskZ = s.deskZ;
  const tvX = inner + (west ? -.13 : .13), tvZ = s.tvZ;
  const hubX = (s.x1 + s.x2) / 2 + (west ? 1.67 : -1.67), hubZ = s.bedZ + (rear ? -.55 : .55);
  return {
    id: s.id, desk: [deskX, UPPER, deskZ], deskYaw: west ? -Math.PI / 2 : Math.PI / 2,
    tv: [tvX, UPPER, tvZ], tvYaw: west ? -Math.PI / 2 : Math.PI / 2,
    hub: [hubX, UPPER + .605, hubZ], hubYaw: rear ? 0 : Math.PI,
  } as const;
});

const deviceRooms = [...upperDevices, legacyDevices];

export function guestDeviceBounds(): Bounds[] {
  return upperDevices.flatMap(room => {
    const [x, , z] = room.desk, [tx, , tz] = room.tv;
    const inward = room.deskYaw < 0 ? -1 : 1;
    return [
      { x1: Math.min(x - .42, x + inward * 1.22), x2: Math.max(x + .42, x + inward * 1.22), z1: z - 1.2, z2: z + 1.2 },
      { x1: tx - .08, x2: tx + .08, z1: tz - 1.19, z2: tz + 1.19 },
    ];
  });
}

type Rig = { desk: Group; tv: Group; hub: Group };
export function mountDeviceRooms({ desk, tv, hub }: Rig) {
  const wood = new MeshStandardMaterial({ color: 0x75513b, roughness: .56 });
  const dark = new MeshStandardMaterial({ color: 0x222326, roughness: .48 });
  const placeholders = upperDevices.map(room => {
    const batch = new Batch();
    const build = (p: readonly number[], yaw = 0) => batch.frame(p[0], p[1], p[2], yaw);
    const deskFrame = build(room.desk, room.deskYaw);
    deskFrame.add(rboxG(2.4, .06, .8, .023), wood, [0, .75, 0]);
    for (const side of [-1, 1]) deskFrame.add(rboxG(.12, .73, .65, .021), wood, [side * 1.02, .365, 0]);
    for (const {x,y,z,width,height,yaw} of DISPLAYS) {
      const panel=deskFrame.frame(x,y,z,yaw);
      panel.add(rboxG(width+.026,height+.03,.045,.007),dark,[0,0,0]);
      panel.add(rboxG(width,height,.002,.001),standby,[0,0,.024]);
      panel.add(rboxG(.058,y-.78,.043,.006),dark,[0,(.78-y)/2,-.044]);
    }
    const tvFrame = build(room.tv, room.tvYaw);
    tvFrame.add(rboxG(2.32, 1.31, .045, .02), dark, [0, 1.48, 0]);
    const hubFrame = build(room.hub, room.hubYaw);
    hubFrame.add(rboxG(.21, .19, .21, .035), wood, [-.16, .095, -.12]);
    hubFrame.add(rboxG(.26, .19, .26, .06), dark, [-.16, .35, -.12]);
    hubFrame.add(rboxG(.33, .22, .046, .017), dark, [.096, .18, .11], [-.16, 0, 0]);
    const group = new Group();
    group.name = `${room.id} device furniture`;
    batch.flush(group, group.name);
    const swivel=new Group();
    swivel.position.set(...room.desk);
    swivel.rotation.y=room.deskYaw;
    swivel.add(gamingChair());
    group.add(swivel);
    desk.parent?.add(group);
    group.visible = false;
    return { id: room.id, group };
  });
  let current: string | null = null;
  let previousZone: unknown;
  for (const o of [desk,tv,hub]) o.visible=false;
  const controls = [desk, tv, hub];
  const reset = (o: Object3D, p: readonly number[], yaw?: number) => {
    o.position.set(p[0], p[1], p[2]);
    if (yaw !== undefined) o.rotation.y = yaw;
    o.updateMatrixWorld(true);
  };
  // Each room uses the same live models and controllers. Reposition only when crossing a room boundary.
  return {
    roots: [...controls, ...placeholders.map(item => item.group)],
    get active() { return current; },
    isBedroom(zone: unknown) { return deviceRooms.some(room => room.id === zone); },
    anchor(zone: unknown) {
      if (zone === previousZone) return;
      previousZone = zone;
      const room = deviceRooms.find(g => g.id === zone);
      const showNearby = zone === "gallery" || upperDevices.some(guest => guest.id === zone);
      for (const item of placeholders) item.group.visible = showNearby && item.id !== room?.id;
      if ((room?.id ?? null) === current) return;
      current = room?.id ?? null;
      for (const o of controls) o.visible=!!room;
      if (!room) return;
      reset(desk, room.desk, room.deskYaw);
      reset(tv, room.tv, room.tvYaw);
      reset(hub, room.hub, room.hubYaw);
    },
  };
}
