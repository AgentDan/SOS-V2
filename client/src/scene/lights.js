import * as THREE from 'three';

export function createLights(scene) {
  const ambient = new THREE.AmbientLight(0xfff8f2, 0.92);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xffffff, 0.72);
  sun.position.set(0.7, 5.4, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 16;
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(0, 0.8, -0.4);
  scene.add(sun);
  scene.add(sun.target);
}
