import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcRoot = path.dirname(fileURLToPath(import.meta.url));

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.name.endsWith('.jsx')) files.push(full);
  }
  return files;
}

function rel(file) {
  return path.relative(srcRoot, file).replaceAll('\\', '/');
}

describe('admin styles', () => {
  it('keeps colors, radii and type sizes on tokens instead of local values', () => {
    const violations = [];

    for (const file of walk(srcRoot)) {
      const source = fs.readFileSync(file, 'utf8');
      const name = rel(file);
      const lines = source.split(/\r?\n/);

      lines.forEach((line, index) => {
        const at = `${name}:${index + 1}`;
        if (/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/.test(line)) {
          violations.push(`${at} has a hex color`);
        }
        if (line.includes('rounded-' + '[')) {
          violations.push(`${at} has a custom radius`);
        }
        if (/text-\[[^\]]*px\]/.test(line)) {
          violations.push(`${at} has a custom text size`);
        }
        if (/bg-\[#|text-\[#|border-\[#/.test(line)) {
          violations.push(`${at} has a local color class`);
        }
        if (line.includes('font-bold')) {
          const nearby = lines.slice(Math.max(0, index - 1), index + 2).join('\n');
          if (!nearby.includes('font-display')) {
            violations.push(`${at} has font-bold without font-display nearby`);
          }
        }
        if (/style=\{\{[^}]*?(color|background|fill|stroke|#)/.test(line)) {
          violations.push(`${at} has style={{ with a color`);
        }
      });

      if (/style=\{\{[\s\S]*?(color|background|fill|stroke|#)/.test(source) && !lines.some((line) => /style=\{\{/.test(line) && /color|background|fill|stroke|#/.test(line))) {
        if (/style=\{\{[\s\S]{0,200}?(color|background|fill|stroke|#)/.test(source)) {
          violations.push(`${name} has style={{ with a color`);
        }
      }
    }

    assert.equal(violations.length, 0, violations.join('\n'));
  });

  it('loads the shared tokens and controls', () => {
    const css = fs.readFileSync(path.join(srcRoot, 'index.css'), 'utf8');
    assert.match(css, /shared\/tokens\.css/);
    assert.match(css, /shared\/controls\.css/);
  });
});
