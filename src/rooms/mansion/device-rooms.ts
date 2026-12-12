import { Group, MeshStandardMaterial, Vector3, type Object3D } from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { SUITES, UPPER, type Bounds } from "./layout";

const L1 = { id: "L1", desk: [-1, 0, 3.6], deskYaw: Math.PI, tv: [-3.72, 0, .5],
  tvYaw: Math.PI / 2, hub: [1.95, 0, 3.4], phone: [2.88, .597, 2.78] } as const;

export const guestDevices = SUITES.map(s => {
  const west = s.x1 < 18, rear = s.z1 < 0, inner = west ? s.x2 : s.x1;
  const deskX = inner + (west ? -.53 : .53), deskZ = rear ? -4.2 : 7.2;
  const tvX = inner + (west ? -.37 : .37), tvZ = rear ? -7.55 : 17.15;
  const hubX = inner + (west ? -.46 : .46), hubZ = rear ? -2.15 : 13.85;
  return {
    id: s.id, desk: [deskX, UPPER, deskZ], deskYaw: west ? -Math.PI / 2 : Math.PI / 2,
    tv: [tvX, UPPER, tvZ], tvYaw: west ? -Math.PI / 2 : Math.PI / 2,
    hub: [hubX, UPPER, hubZ], phone: [hubX, UPPER + .53, hubZ + .14],
  } as const;
});

export function guestDeviceBounds(): Bounds[] {
  return guestDevices.flatMap(room => {
    const [x, , z] = room.desk, [tx, , tz] = room.tv, [hx, , hz] = room.hub;
    const inward = room.deskYaw < 0 ? -1 : 1;
    return [
      { x1: Math.min(x - .42, x + inward * 1.22), x2: Math.max(x + .42, x + inward * 1.22), z1: z - 1.2, z2: z + 1.2 },
      { x1: tx - .27, x2: tx + .27, z1: tz - 1.62, z2: tz + 1.62 },
      { x1: hx - .2, x2: hx + .2, z1: hz - .2, z2: hz + .2 },
    ];
  });
}

type Rig = { desk: Group; tv: Group; hub: Group; phone: Object3D; phoneRest: Vector3 };
export function mountDeviceRooms({ desk, tv, hub, phone, phoneRest }: Rig) {
  const wood = new MeshStandardMaterial({ color: 0x75513b, roughness: .56 });
  const dark = new MeshStandardMaterial({ color: 0x222326, roughness: .48 });
  const placeholders = guestDevices.map(room => {
    const batch = new Batch();
    const build = (p: readonly number[], yaw = 0) => batch.frame(p[0], p[1], p[2], yaw);
    const deskFrame = build(room.desk, room.deskYaw);
    deskFrame.add(rboxG(2.4, .06, .8, .023), wood, [0, .75, 0]);
    for (const side of [-1, 1]) deskFrame.add(rboxG(.12, .73, .65, .021), wood, [side * 1.02, .365, 0]);
    deskFrame.add(rboxG(.36, .208, .024, .012), dark, [0, .906, -.084], [-.18, 0, 0]);
    deskFrame.add(rboxG(.46, .1, .47, .037), dark, [0, .44, .85]);
    const tvFrame = build(room.tv, room.tvYaw);
    tvFrame.add(rboxG(3.2, .32, .5, .041), wood, [0, .25, 0]);
    tvFrame.add(rboxG(2.84, 1.63, .045, .02), dark, [0, 1.2, 0]);
    const hubFrame = build(room.hub);
    hubFrame.add(rboxG(.49, .5, .4, .05), wood, [0, .25, 0]);
    hubFrame.add(rboxG(.33, .22, .046, .017), dark, [-.03, .69, -.09], [-.16, 0, 0]);
    build(room.phone).add(rboxG(.084, .015, .167, .007), dark, [0, 0, 0]);
    const group = new Group();
    group.name = `${room.id} device furniture`;
    batch.flush(group, group.name);
    desk.parent?.add(group);
    group.visible = false;
    return { id: room.id, group };
  });
  let current = L1.id as string;
  const controls = [desk, tv, hub, phone];
  const reset = (o: Object3D, p: readonly number[], yaw?: number) => {
    o.position.set(p[0], p[1], p[2]);
    if (yaw !== undefined) o.rotation.y = yaw;
    o.updateMatrixWorld(true);
  };
  // Each room uses the same live models and controllers. Reposition only when crossing a room boundary.
  return {
    roots: [...controls, ...placeholders.map(item => item.group)],
    get active() { return current; },
    isBedroom(zone: unknown) { return zone === "L1" || guestDevices.some(room => room.id === zone); },
    anchor(zone: unknown) {
      const room = guestDevices.find(g => g.id === zone) ?? L1;
      const showNearby = zone === "gallery" || guestDevices.some(guest => guest.id === zone);
      for (const item of placeholders) item.group.visible = showNearby && item.id !== room.id;
      if (room.id === current) return false;
      current = room.id;
      reset(desk, room.desk, room.deskYaw);
      reset(tv, room.tv, room.tvYaw);
      reset(hub, room.hub);
      reset(phone, room.phone);
      phoneRest.copy(phone.position);
      return true;
    },
  };
}
