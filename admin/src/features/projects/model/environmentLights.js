import * as THREE from 'three';
import { defaultLighting, defaultSurroundings } from './environment.js';

function colorOf(value, fallback) {
  try {
    return new THREE.Color(value || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

function clearLights(scene) {
  const remove = [];
  scene.traverse((node) => {
    if (node.isLight) remove.push(node);
  });
  for (const light of remove) {
    if (light.target?.parent) light.target.parent.remove(light.target);
    light.parent?.remove(light);
  }
}

function addShadow(light) {
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.0004;
}

export function applyLighting(scene, lighting) {
  const settings = lighting || defaultLighting();
  clearLights(scene);

  const ambient = new THREE.AmbientLight(colorOf(settings.ambient?.color, '#fff8f2'), Number(settings.ambient?.intensity) || 0);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(colorOf(settings.sun?.color, '#ffffff'), Number(settings.sun?.intensity) || 0);
  const sunPosition = settings.sun?.position || defaultLighting().sun.position;
  const sunTarget = settings.sun?.target || defaultLighting().sun.target;
  sun.position.set(sunPosition.x, sunPosition.y, sunPosition.z);
  sun.target.position.set(sunTarget.x, sunTarget.y, sunTarget.z);
  if (settings.sun?.castShadow !== false) addShadow(sun);
  scene.add(sun);
  scene.add(sun.target);

  for (const item of settings.extras || []) {
    const intensity = Number(item.intensity) || 0;
    const color = colorOf(item.color, '#ffffff');
    let light;
    if (item.type === 'spot') {
      light = new THREE.SpotLight(color, intensity, 0, Number(item.angle) || Math.PI / 6);
    } else if (item.type === 'directional') {
      light = new THREE.DirectionalLight(color, intensity);
    } else {
      light = new THREE.PointLight(color, intensity);
    }
    light.position.set(item.position?.x || 0, item.position?.y || 0, item.position?.z || 0);
    if (light.target) {
      const target = item.target || { x: 0, y: 0, z: 0 };
      light.target.position.set(target.x, target.y, target.z);
      scene.add(light.target);
    }
    if (item.castShadow) addShadow(light);
    scene.add(light);
  }

  return { ambient, sun };
}

export function applySurroundings(scene, renderer, surroundings) {
  const settings = surroundings || defaultSurroundings();
  const background = colorOf(settings.background, '#e7eef3');
  scene.background = background;
  renderer.setClearColor(background);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = Number(settings.exposure) || 1;
  scene.environmentIntensity = Number(settings.environmentIntensity) || 0;
}
