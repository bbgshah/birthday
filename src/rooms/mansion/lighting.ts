import { type Group, type Light, type Material, type Mesh, type MeshPhysicalMaterial, type MeshStandardMaterial, type Object3D, type Scene } from "three";
import { EnvironmentNode, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type NodeBuilder } from "three/webgpu";
import { materialEmissive, materialOpacity, normalView, positionViewDirection, vec3 } from "three/tsl";
import { bakedSupply } from "./power";

// The fixed probes and garden field supply diffuse light.
class SpecularEnvironment extends EnvironmentNode {
  setup(builder: NodeBuilder) {
    const context = builder.context as { iblIrradiance: unknown };
    const original = context.iblIrradiance;
    context.iblIrradiance = vec3(0).toVar();
    try { return super.setup(builder); } finally { context.iblIrradiance = original; }
  }
}
class FixtureStandard extends MeshStandardNodeMaterial {
  setupEnvironment(builder: NodeBuilder) {
    const node = super.setupEnvironment(builder);
    return node instanceof EnvironmentNode ? new SpecularEnvironment(node.envNode) : node;
  }
}
class FixturePhysical extends MeshPhysicalNodeMaterial {
  setupEnvironment(builder: NodeBuilder) {
    const node = super.setupEnvironment(builder);
    return node instanceof EnvironmentNode ? new SpecularEnvironment(node.envNode) : node;
  }
}

export function installFixtureLighting(...roots: Group[]) {
  const converted = new Map<Material, Material>();
  function surface(source: Material) {
    const standard = source as MeshStandardMaterial;
    if (!standard.isMeshStandardMaterial || converted.has(source)) return converted.get(source) ?? source;
    const target = (standard as MeshPhysicalMaterial).isMeshPhysicalMaterial ? new FixturePhysical() : new FixtureStandard();
    target.copy(source as typeof target);
    if (!target.emissiveNode && standard.emissive.getHex() !== 0) target.emissiveNode = materialEmissive.mul(bakedSupply);
    if (source.userData.glazing) {
      const grazing = normalView.dot(positionViewDirection).abs().clamp(0, 1).oneMinus();
      target.opacityNode = materialOpacity.add(grazing.pow(2.2).mul(.29)).min(.98);
    }
    converted.set(source, target);
    return target;
  }
  for (const root of roots) root.traverse(object => {
    const mesh = object as Mesh;
    if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(surface) : surface(mesh.material);
  });
}

// Three.js keys the light pipelines on object IDs. Culling scenery must never change the light list.
export function keepFixtureLights(scene: Scene, fixed: Group[], moving: Object3D[]) {
  const pending: { source: Light; followVisibility: boolean; proxy: Light }[] = [];
  for (const root of fixed) root.traverse(object => {
    const source = object as Light;
    if (source.isLight && !source.userData.bakeLayer) pending.push({ source, followVisibility: false, proxy: source.clone() });
  });
  for (const root of moving) root.traverse(object => {
    const source = object as Light;
    if (source.isLight) pending.push({ source, followVisibility: true, proxy: source.clone() });
  });
  for (const { source, proxy } of pending) {
    source.visible = false;
    proxy.visible = true;
    // Stock spotlights read a world-space target from the original fixture.
    if ("target" in source && "target" in proxy) proxy.target = source.target;
    scene.add(proxy);
  }
  return (legacy: boolean) => {
    for (const { source, proxy, followVisibility } of pending) {
      proxy.intensity = followVisibility && (!legacy || !source.parent?.visible) ? 0 : source.intensity;
      if (proxy.intensity !== 0) {
        source.getWorldPosition(proxy.position);
        proxy.color.copy(source.color);
      }
    }
  };
}
