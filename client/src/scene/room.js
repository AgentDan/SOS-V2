import * as THREE from 'three';

/** Interior size in metres. Source: 4000 x 3000 mm, wall height 2700 mm. */
export const ROOM = {
  width: 4,
  depth: 3,
  height: 2.7,
  thickness: 0.08,
};

const wallMaterial = new THREE.MeshStandardMaterial({
  color: 0xf1f1ef,
  roughness: 0.92,
  metalness: 0,
});

const floorMaterial = new THREE.MeshStandardMaterial({
  color: 0xb5835a,
  roughness: 0.82,
  metalness: 0,
});

function addMesh(scene, geometry, material, position, { cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position.x, position.y, position.z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  scene.add(mesh);
  return mesh;
}

export function createRoom(scene) {
  const { width, depth, height, thickness } = ROOM;
  const halfW = width / 2;
  const halfD = depth / 2;

  addMesh(
    scene,
    new THREE.BoxGeometry(width, thickness, depth),
    floorMaterial,
    { x: 0, y: -thickness / 2, z: 0 },
    { cast: false, receive: true },
  );

  addMesh(
    scene,
    new THREE.BoxGeometry(width + thickness * 2, height, thickness),
    wallMaterial,
    { x: 0, y: height / 2, z: -halfD - thickness / 2 },
  );

  addMesh(
    scene,
    new THREE.BoxGeometry(thickness, height, depth),
    wallMaterial,
    { x: -halfW - thickness / 2, y: height / 2, z: 0 },
  );

  addMesh(
    scene,
    new THREE.BoxGeometry(thickness, height, depth),
    wallMaterial,
    { x: halfW + thickness / 2, y: height / 2, z: 0 },
  );
}
