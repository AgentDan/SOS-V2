import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const blocksRoot = path.join(projectRoot, 'admin', 'src', 'features', 'projects', 'blocks');

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(js|mjs|cjs|jsx)$/.test(entry.name)) files.push(full);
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

function resolveSpec(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const resolved = path.resolve(path.dirname(fromFile), spec);
  const candidates = [
    resolved,
    `${resolved}.js`,
    `${resolved}.jsx`,
    path.join(resolved, 'index.js'),
    path.join(resolved, 'index.jsx'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return resolved;
}

function blockNameOf(filePath) {
  const rel = path.relative(blocksRoot, filePath);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const parts = rel.split(path.sep);
  if (parts.length < 2) return null;
  const name = parts[0];
  if (!name || name === 'shared') return null;
  return name;
}

function isBlockIndex(filePath, blockName) {
  const rel = path.relative(blocksRoot, filePath).replaceAll('\\', '/');
  return rel === `${blockName}/index.js`;
}

describe('admin block isolation', () => {
  it('gives every block folder an index.js entry', () => {
    const folders = fs.readdirSync(blocksRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== 'shared')
      .map((entry) => entry.name);
    assert.ok(folders.length > 0);
    for (const folder of folders) {
      const indexPath = path.join(blocksRoot, folder, 'index.js');
      assert.equal(fs.existsSync(indexPath), true, `${folder} must have index.js`);
    }
  });

  it('keeps blocks from importing each other and lets the outside enter only through index.js', () => {
    const violations = [];
    const scanRoots = [
      path.join(projectRoot, 'backend'),
      path.join(projectRoot, 'admin'),
      path.join(projectRoot, 'client'),
    ];

    for (const root of scanRoots) {
      if (!fs.existsSync(root)) continue;
      for (const file of walk(root)) {
        const fromBlock = blockNameOf(file);
        const source = fs.readFileSync(file, 'utf8');
        for (const spec of collectImports(source)) {
          const target = resolveSpec(file, spec);
          if (!target) continue;
          const toBlock = blockNameOf(target);
          if (!toBlock) continue;

          const fromRel = path.relative(projectRoot, file).replaceAll('\\', '/');
          const toRel = path.relative(projectRoot, target).replaceAll('\\', '/');

          if (fromBlock && fromBlock !== toBlock) {
            violations.push(`${fromRel} must not import ${toRel}`);
            continue;
          }

          if (!fromBlock && !isBlockIndex(target, toBlock)) {
            violations.push(`${fromRel} must enter ${toBlock} through index.js, not ${toRel}`);
          }
        }
      }
    }

    assert.deepEqual(violations, []);
  });

  it('lets only the block list import block folders', () => {
    const listFile = path.join(blocksRoot, 'index.js');
    const violations = [];
    for (const file of walk(path.join(projectRoot, 'admin'))) {
      if (path.resolve(file) === path.resolve(listFile)) continue;
      const fromBlock = blockNameOf(file);
      const source = fs.readFileSync(file, 'utf8');
      for (const spec of collectImports(source)) {
        const target = resolveSpec(file, spec);
        if (!target) continue;
        const toBlock = blockNameOf(target);
        if (!toBlock) continue;
        if (fromBlock === toBlock) continue;
        const fromRel = path.relative(projectRoot, file).replaceAll('\\', '/');
        violations.push(`${fromRel} must not import block folder ${toBlock}`);
      }
    }
    assert.deepEqual(violations, []);
  });
});
