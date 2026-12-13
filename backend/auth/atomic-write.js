import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

async function replaceFile(tmpPath, destPath) {
  try {
    await fs.promises.rename(tmpPath, destPath);
  } catch (err) {
    if (err.code !== 'EEXIST' && err.code !== 'EPERM' && err.code !== 'EACCES') {
      throw err;
    }
    await fs.promises.copyFile(tmpPath, destPath);
    await fs.promises.unlink(tmpPath).catch(() => {});
  }
}

export async function atomicWriteJson(filePath, value) {
  const dir = path.dirname(filePath);
  await fs.promises.mkdir(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(filePath)}.${randomBytes(8).toString('hex')}.tmp`,
  );
  const payload = `${JSON.stringify(value, null, 2)}\n`;
  const handle = await fs.promises.open(tmpPath, 'w');
  try {
    await handle.writeFile(payload, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  await replaceFile(tmpPath, filePath);
}

export async function readJsonFile(filePath, fallback) {
  try {
    const raw = await fs.promises.readFile(filePath, 'utf8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

export function createWriteQueue() {
  let chain = Promise.resolve();
  return function enqueue(task) {
    const run = chain.then(task, task);
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
}
