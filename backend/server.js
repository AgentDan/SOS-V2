import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index <= 0) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile(path.resolve(projectRoot, '.env'));

const clientDist = path.resolve(projectRoot, process.env.CLIENT_DIST || 'client/dist');
const indexFile = path.join(clientDist, 'index.html');

const app = express();
const parsedPort = Number(process.env.PORT);
const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort < 65536 ? parsedPort : 3000;
const host = process.env.HOST || '0.0.0.0';
const healthPath = process.env.HEALTH_PATH || '/api/health';

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.get(healthPath, (_req, res) => {
  res.json({ ok: true });
});

app.use(express.static(clientDist, { index: 'index.html' }));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path === healthPath || req.path.startsWith('/api/')) return next();
  if (path.extname(req.path)) return next();
  if (!fs.existsSync(indexFile)) return next();
  res.sendFile(indexFile);
});

function onListen() {
  console.log(`deskly listening on http://localhost:${port}`);
}

const server = !host || host === '0.0.0.0'
  ? app.listen(port, onListen)
  : app.listen(port, host, onListen);

server.on('error', (err) => {
  console.error(err.message);
  process.exit(1);
});
