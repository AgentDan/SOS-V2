import * as THREE from 'three';

export function defaultLighting() {
  return {
    ambient: { color: '#fff8f2', intensity: 0.92 },
    sun: {
      color: '#ffffff',
      intensity: 0.72,
      position: { x: 0.7, y: 5.4, z: 3.4 },
      target: { x: 0, y: 0.8, z: -0.4 },
      castShadow: true,
    },
    extras: [],
  };
}

export function defaultSurroundings() {
  return {
    background: '#e7eef3',
    exposure: 1,
    environmentIntensity: 1,
  };
}

function colorOf(value, fallback) {
  try {
    return new THREE.Color(value || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

function addShadow(light) {
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.camera.near = 0.5;
  light.shadow.camera.far = 16;
  light.shadow.camera.left = -6;
  light.shadow.camera.right = 6;
  light.shadow.camera.top = 6;
  light.shadow.camera.bottom = -6;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.03;
}

export function applyLighting(scene, lighting) {
  const settings = lighting || defaultLighting();
  const ambient = new THREE.AmbientLight(
    colorOf(settings.ambient?.color, '#fff8f2'),
    Number(settings.ambient?.intensity) || 0,
  );
  scene.add(ambient);

  const sunDefaults = defaultLighting().sun;
  const sun = new THREE.DirectionalLight(
    colorOf(settings.sun?.color, '#ffffff'),
    Number(settings.sun?.intensity) || 0,
  );
  const sunPosition = settings.sun?.position || sunDefaults.position;
  const sunTarget = settings.sun?.target || sunDefaults.target;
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

export function createLights(scene, lighting) {
  return applyLighting(scene, lighting);
}
