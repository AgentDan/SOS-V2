import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readGlbSize } from './glb.js';

function glbFromJson(json) {
  const jsonBytes = Buffer.from(JSON.stringify(json));
  const pad = (4 - (jsonBytes.length % 4)) % 4;
  const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc(pad, 0x20)]);
  const total = 12 + 8 + jsonChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.writeUInt32LE(jsonChunk.length, 0);
  chunkHeader.writeUInt32LE(0x4e4f534a, 4);
  return Buffer.concat([header, chunkHeader, jsonChunk]);
}

function cube(min, max, node = {}) {
  return {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, ...node }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ componentType: 5126, count: 1, type: 'VEC3', min, max }],
  };
}

describe('glb size', () => {
  it('reads a cube, a moved and scaled node, a bad header, and a file without geometry', () => {
    assert.deepEqual(readGlbSize(glbFromJson(cube([0, 0, 0], [1, 0.5, 0.25]))), { x: 1000, y: 500, z: 250 });
    assert.deepEqual(
      readGlbSize(glbFromJson(cube([0, 0, 0], [1, 1, 1], { translation: [9, 0, 0], scale: [2, 3, 4] }))),
      { x: 2000, y: 3000, z: 4000 },
    );

    const broken = glbFromJson(cube([0, 0, 0], [1, 1, 1]));
    broken[0] = 0;
    assert.throws(() => readGlbSize(broken), { message: 'Not a GLB file' });
    assert.throws(
      () => readGlbSize(glbFromJson({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [] }] })),
      { message: 'Model has no geometry' },
    );
  });

  it('skips collider nodes and applies a node matrix', () => {
    const mixed = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0, 1] }],
      nodes: [{ name: 'Chair', mesh: 0 }, { name: 'COL_big', mesh: 1 }],
      meshes: [
        { primitives: [{ attributes: { POSITION: 0 } }] },
        { primitives: [{ attributes: { POSITION: 1 } }] },
      ],
      accessors: [
        { min: [0, 0, 0], max: [1, 1, 1] },
        { min: [0, 0, 0], max: [5, 5, 5] },
      ],
    };
    assert.deepEqual(readGlbSize(glbFromJson(mixed)), { x: 1000, y: 1000, z: 1000 });

    const hiddenChild = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ name: 'COL_group', children: [1] }, { mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ min: [0, 0, 0], max: [4, 4, 4] }],
    };
    assert.throws(() => readGlbSize(glbFromJson(hiddenChild)), { message: 'Model has no geometry' });

    const half = Math.sin(Math.PI / 4);
    const turned = cube([0, 0, 0], [2, 1, 0], { rotation: [0, 0, half, half] });
    assert.deepEqual(readGlbSize(glbFromJson(turned)), { x: 1000, y: 2000, z: 0 });
  });
});
