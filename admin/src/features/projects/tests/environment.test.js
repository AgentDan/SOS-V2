import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cloneLighting,
  defaultExtraLight,
  defaultLighting,
  defaultSurroundings,
  environmentFileError,
  environmentUploadedLabel,
  formatEnvironmentDate,
  formatEnvironmentFileSize,
  formatEnvironmentSize,
} from '../model/environment.js';

describe('environment card', () => {
  it('formats size, file size, date, and the uploaded-by line', () => {
    assert.equal(formatEnvironmentSize({ x: 6000, y: 20, z: 6000 }), '6000 × 20 × 6000 mm');
    assert.equal(formatEnvironmentFileSize(0), '0.0 MB');
    assert.equal(formatEnvironmentFileSize(1.5 * 1024 * 1024), '1.5 MB');
    assert.equal(formatEnvironmentDate('2026-12-20T10:00:00.000Z').includes('2026'), true);
    assert.equal(
      environmentUploadedLabel({ uploadedBy: 'system', updatedAt: '2026-01-05T12:00:00.000Z' }),
      `Uploaded by system · ${formatEnvironmentDate('2026-01-05T12:00:00.000Z')}`,
    );
    assert.equal(environmentFileError({ name: 'floor.glb', size: 10 }), '');
    assert.equal(environmentFileError({ name: 'floor.gltf', size: 10 }), 'Choose a .glb file');
    assert.equal(environmentFileError({ name: 'floor.glb', size: 25 * 1024 * 1024 + 1 }), 'Model is too large (max 25 MB)');
    assert.equal(defaultLighting().ambient.intensity, 0.92);
    assert.equal(defaultSurroundings().background, '#e7eef3');
    assert.equal(cloneLighting(defaultLighting()).extras.length, 0);
    assert.equal(defaultExtraLight(0).type, 'point');
  });
});
