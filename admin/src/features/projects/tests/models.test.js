import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatFileSize, modelFileError } from '../model/models.js';

describe('model file', () => {
  it('formats megabytes with one decimal and rejects a file before upload', () => {
    assert.equal(formatFileSize(0), '0.0 MB');
    assert.equal(formatFileSize(1024 * 1024), '1.0 MB');
    assert.equal(formatFileSize(1.5 * 1024 * 1024), '1.5 MB');
    assert.equal(modelFileError({ name: 'chair.GLB', size: 10 }), '');
    assert.equal(modelFileError({ name: 'chair.gltf', size: 10 }), 'Choose a .glb file');
    assert.equal(modelFileError({ name: 'chair.glb', size: 25 * 1024 * 1024 + 1 }), 'Model is too large (max 25 MB)');
    assert.equal(modelFileError(null), 'Choose a .glb file');
  });
});
