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
    else if (/\.(js|mjs|jsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function collectImports(source) {
  const specs = [];
  const patterns = [
    /(?:import|export)\s+(?:[^'"\n]+from\s+)?['"]([^'"]+)['"]/g,
    /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(source))) specs.push(match[1]);
  }
  return specs;
}

function layerOf(filePath) {
  const rel = path.relative(srcRoot, filePath).replaceAll('\\', '/');
  if (rel.startsWith('shared/')) return { layer: 'shared', feature: null, rel };
  if (rel.startsWith('app/')) return { layer: 'app', feature: null, rel };
  if (rel.startsWith('features/')) {
    const feature = rel.split('/')[1];
    return { layer: 'features', feature, rel };
  }
  return { layer: 'root', feature: null, rel };
}

function resolveSpec(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const resolved = path.resolve(path.dirname(fromFile), spec);
  const candidates = [resolved, `${resolved}.js`, `${resolved}.jsx`, path.join(resolved, 'index.js'), path.join(resolved, 'index.jsx')];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return resolved;
}

function isFeatureIndex(targetPath, featureName) {
  const rel = path.relative(srcRoot, targetPath).replaceAll('\\', '/');
  return (
    rel === `features/${featureName}/index.js` ||
    rel === `features/${featureName}/index` ||
    rel === `features/${featureName}`
  );
}

describe('admin import boundaries', () => {
  it('keeps shared, features and app imports inside the allowed layers', () => {
    const violations = [];
    for (const file of walk(srcRoot)) {
      const from = layerOf(file);
      if (from.layer === 'root') continue;
      const source = fs.readFileSync(file, 'utf8');
      for (const spec of collectImports(source)) {
        const target = resolveSpec(file, spec);
        if (!target) continue;
        const to = layerOf(target);
        const fromRel = from.rel;
        const toRel = to.rel;

        if (from.layer === 'shared' && to.layer !== 'shared' && to.layer !== 'root') {
          if (!toRel.endsWith('.css') && to.layer !== 'shared') {
            violations.push(`${fromRel} must not import ${spec} (${toRel})`);
          }
        }

        if (from.layer === 'shared' && (to.layer === 'features' || to.layer === 'app')) {
          violations.push(`${fromRel} may import only shared/, but imports ${spec}`);
        }

        if (from.layer === 'features') {
          if (to.layer === 'app') {
            violations.push(`${fromRel} must not import app/ (${spec})`);
          }
          if (to.layer === 'features' && to.feature !== from.feature) {
            violations.push(`${fromRel} must not import another feature (${spec})`);
          }
        }

        if (from.layer === 'app' && to.layer === 'features') {
          if (!isFeatureIndex(target, to.feature)) {
            violations.push(`${fromRel} may import features only through index (${spec})`);
          }
        }
      }
    }

    assert.equal(violations.length, 0, violations.join('\n'));
  });
});
