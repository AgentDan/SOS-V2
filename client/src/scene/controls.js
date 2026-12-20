import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const MIN_Y = 0.2;

export function createControls(camera, domElement) {
  const controls = new OrbitControls(camera, domElement);
  controls.target.set(0, 1.1, -0.3);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.enablePan = true;
  controls.minDistance = 0.5;
  controls.maxDistance = 12;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.update();

  function update() {
    controls.update();
    if (controls.target.y < MIN_Y) {
      const lift = MIN_Y - controls.target.y;
      controls.target.y += lift;
      camera.position.y += lift;
    }
    if (camera.position.y < MIN_Y) {
      camera.position.y = MIN_Y;
    }
  }

  return {
    update,
    setMaxDistance(value) {
      controls.maxDistance = value;
    },
    dispose() {
      controls.dispose();
    },
  };
}
