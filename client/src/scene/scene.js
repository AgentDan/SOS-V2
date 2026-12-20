import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  applyLighting,
  applySurroundings,
  defaultLighting,
  defaultSurroundings,
} from './lights.js';
import { createControls } from './controls.js';
import { createItemsLayer, loadProductFile } from './items.js';

function enableShadows(root) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
  });
}

function fitView(camera, controls, lights, object) {
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 1);
  camera.near = Math.max(maxDim / 200, 0.05);
  camera.far = Math.max(40, maxDim * 8);
  camera.updateProjectionMatrix();
  controls.setMaxDistance(Math.max(12, maxDim * 2));
  if (lights?.sun) {
    const span = Math.max(6, maxDim);
    lights.sun.shadow.camera.left = -span;
    lights.sun.shadow.camera.right = span;
    lights.sun.shadow.camera.top = span;
    lights.sun.shadow.camera.bottom = -span;
    lights.sun.shadow.camera.far = Math.max(16, maxDim * 4);
    lights.sun.shadow.camera.updateProjectionMatrix();
  }
}

async function loadSettings() {
  try {
    const response = await fetch('/api/environment', { credentials: 'same-origin' });
    if (!response.ok) return { lighting: defaultLighting(), surroundings: defaultSurroundings() };
    const data = await response.json();
    return {
      lighting: data?.lighting || defaultLighting(),
      surroundings: data?.surroundings || defaultSurroundings(),
    };
  } catch {
    return { lighting: defaultLighting(), surroundings: defaultSurroundings() };
  }
}

async function loadEnvironment(scene) {
  const response = await fetch('/api/environment/file', { credentials: 'same-origin' });
  if (!response.ok) {
    throw new Error('Could not load the environment');
  }
  const buffer = await response.arrayBuffer();
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(buffer, '');
  enableShadows(gltf.scene);
  scene.add(gltf.scene);
  return gltf.scene;
}

export async function startScene(container, bridge) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('role', 'application');
  renderer.domElement.setAttribute('aria-label', '3D room');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const settings = await loadSettings();
  applySurroundings(scene, renderer, settings.surroundings);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.05,
    40,
  );
  camera.position.set(0.9, 1.85, 4.3);

  const lights = applyLighting(scene, settings.lighting);
  const controls = createControls(camera, renderer.domElement);

  try {
    const environment = await loadEnvironment(scene);
    fitView(camera, controls, lights, environment);
  } catch {
    // Keep the empty scene if the project environment cannot be loaded.
  }

  if (bridge && typeof bridge.attach === 'function') {
    const layer = createItemsLayer({ scene, loadFile: loadProductFile });
    bridge.attach(layer.sync);
  }

  function onResize() {
    const width = window.innerWidth;
    const height = Math.max(window.innerHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
  }

  window.addEventListener('resize', onResize);

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
}
