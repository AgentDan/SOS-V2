import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { applyLighting, applySurroundings } from './environmentLights.js';

function tokenColor(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function fitCamera(camera, controls, object) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  object.position.sub(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  camera.near = maxDim / 100;
  camera.far = maxDim * 40;
  camera.position.set(maxDim * 1.5, maxDim * 1.1, maxDim * 1.8);
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
  controls.minDistance = maxDim * 0.35;
  controls.maxDistance = maxDim * 8;
  controls.update();
}

export function startModelViewer(container, buffer, options = {}) {
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(tokenColor('--color-sand', '#ece7dc'));
  if (options.look === 'environment') {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '3D model preview');
  renderer.domElement.className = 'block h-full w-full cursor-grab';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const environmentLook = options.look === 'environment';
  let pmrem = null;
  let environment = null;
  if (environmentLook) {
    applySurroundings(scene, renderer, options.surroundings);
    applyLighting(scene, options.lighting);
  } else {
    scene.background = new THREE.Color(tokenColor('--color-sand', '#ece7dc'));
    pmrem = new THREE.PMREMGenerator(renderer);
    environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    scene.add(new THREE.HemisphereLight(0xfff8f2, 0xd9d3c4, 1.15));
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 1.45);
    key.position.set(3.2, 5.4, 2.6);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xfff4ea, 0.7);
    fill.position.set(-3.4, 2.2, -2.1);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.45);
    rim.position.set(0.4, 1.6, -4);
    scene.add(rim);
  }

  const camera = new THREE.PerspectiveCamera(45, width / height, 0.01, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enableRotate = true;
  controls.enableZoom = true;

  const loader = new GLTFLoader();
  let disposed = false;
  loader.parse(
    buffer,
    '',
    (gltf) => {
      if (disposed) return;
      scene.add(gltf.scene);
      fitCamera(camera, controls, gltf.scene);
    },
    () => {},
  );

  function resize() {
    const nextWidth = Math.max(container.clientWidth, 1);
    const nextHeight = Math.max(container.clientHeight, 1);
    camera.aspect = nextWidth / nextHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(nextWidth, nextHeight);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(container);

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });

  return {
    applySettings(next = {}) {
      if (!environmentLook) return;
      applySurroundings(scene, renderer, next.surroundings);
      applyLighting(scene, next.lighting);
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      environment?.dispose();
      pmrem?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
