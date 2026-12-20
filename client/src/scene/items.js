import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function asItem(item) {
  if (!item || typeof item.key !== 'string' || typeof item.productId !== 'string') return null;
  if (!item.key || !item.productId) return null;
  return { key: item.key, productId: item.productId };
}

function listed(items) {
  return (Array.isArray(items) ? items : []).map(asItem).filter(Boolean);
}

export function diffItems(current, next) {
  const shown = new Map(listed(current).map((item) => [item.key, item.productId]));
  const wanted = new Map(listed(next).map((item) => [item.key, item]));
  const remove = [];
  const add = [];

  for (const [key, productId] of shown) {
    const nextItem = wanted.get(key);
    if (!nextItem || nextItem.productId !== productId) remove.push(key);
  }

  for (const item of wanted.values()) {
    if (shown.get(item.key) !== item.productId) add.push({ key: item.key, productId: item.productId });
  }

  return { remove, add };
}

function enableShadows(root) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
  });
}

function disposeMaterial(material) {
  if (!material) return;
  for (const value of Object.values(material)) {
    if (value && value.isTexture) value.dispose();
  }
  material.dispose();
}

function disposeObject(root) {
  root.traverse((node) => {
    if (node.geometry) node.geometry.dispose();
    if (!node.material) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) disposeMaterial(material);
  });
}

function placeOnFloor(object) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= box.min.y;
}

export function createItemsLayer({ scene, loadFile }) {
  const shown = new Map();
  const inflight = new Map();
  const tokens = new Map();
  const cache = new Map();
  const loader = new GLTFLoader();

  function currentItems() {
    const keys = new Set([...shown.keys(), ...inflight.keys()]);
    return [...keys].map((key) => ({
      key,
      productId: inflight.get(key) || shown.get(key)?.productId,
    })).filter((item) => item.productId);
  }

  function bump(key) {
    const token = (tokens.get(key) || 0) + 1;
    tokens.set(key, token);
    return token;
  }

  function drop(key) {
    bump(key);
    inflight.delete(key);
    const current = shown.get(key);
    if (!current) return;
    scene.remove(current.object);
    disposeObject(current.object);
    shown.delete(key);
  }

  async function cachedLoad(productId) {
    if (cache.has(productId)) return cache.get(productId);
    const pending = Promise.resolve()
      .then(() => loadFile(productId))
      .then((buffer) => {
        cache.set(productId, buffer);
        return buffer;
      })
      .catch((error) => {
        cache.delete(productId);
        throw error;
      });
    cache.set(productId, pending);
    return pending;
  }

  async function add(item) {
    const token = bump(item.key);
    inflight.set(item.key, item.productId);
    try {
      const buffer = await cachedLoad(item.productId);
      if (tokens.get(item.key) !== token) return;
      const gltf = await loader.parseAsync(buffer, '');
      if (tokens.get(item.key) !== token) {
        disposeObject(gltf.scene);
        return;
      }
      enableShadows(gltf.scene);
      placeOnFloor(gltf.scene);
      scene.add(gltf.scene);
      shown.set(item.key, { productId: item.productId, object: gltf.scene });
    } catch {
      // Skip a product that cannot be loaded; the rest of the scene stays.
    } finally {
      if (tokens.get(item.key) === token) inflight.delete(item.key);
    }
  }

  function sync(items) {
    const next = listed(items);
    const { remove, add: incoming } = diffItems(currentItems(), next);
    for (const key of remove) drop(key);
    for (const item of incoming) add(item);
  }

  return { sync };
}

export function createSceneBridge() {
  let last = null;
  let apply = null;

  return {
    set(items) {
      last = Array.isArray(items) ? items : [];
      if (apply) apply(last);
    },
    attach(nextApply) {
      apply = nextApply;
      if (last !== null && apply) apply(last);
    },
  };
}

export async function loadProductFile(productId) {
  const response = await fetch(`/api/scene/models/${encodeURIComponent(productId)}/file`, {
    credentials: 'same-origin',
  });
  if (!response.ok) throw new Error('Could not load the model');
  return response.arrayBuffer();
}
