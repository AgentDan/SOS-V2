import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const pictures = [
  path.resolve(testDir, '../../public/landing/watercolor-1440.jpg'),
  path.resolve(testDir, '../../public/landing/watercolor-2880.jpg'),
];

function missingMessage(filePath) {
  return `Landing picture is missing: ${filePath}. Put the two JPG files from the owner into client/public/landing/.`;
}

describe('landing assets', () => {
  for (const filePath of pictures) {
    it(`finds a JPEG at ${path.basename(filePath)}`, () => {
      assert.equal(fs.existsSync(filePath), true, missingMessage(filePath));
      const bytes = fs.readFileSync(filePath);
      assert.ok(bytes.length > 0, missingMessage(filePath));
      assert.equal(bytes[0], 0xff, `${filePath} is not a JPEG`);
      assert.equal(bytes[1], 0xd8, `${filePath} is not a JPEG`);
      assert.equal(bytes[2], 0xff, `${filePath} is not a JPEG`);
    });
  }
});
