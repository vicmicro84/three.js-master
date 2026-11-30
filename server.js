import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const app = express();
const port = Number(process.env.PORT || 3000);
const apiKey = process.env.API_KEY;
const publicBaseUrl = (process.env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/$/, '');
const scenes = new Map();
const maxScenes = 500;
const maxObjects = 50;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isVector = (value, { min = -100, max = 100 } = {}) =>
  value && ['x', 'y', 'z'].every((key) => isFiniteNumber(value[key]) && value[key] >= min && value[key] <= max);
const validColor = (value) => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);

function validateScene(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Body must be a JSON object.';
  if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.length > 80) {
    return 'title must be a non-empty string of at most 80 characters.';
  }
  if (body.background !== undefined && !validColor(body.background)) return 'background must be a hex color such as #202030.';
  if (!Array.isArray(body.objects) || body.objects.length > maxObjects) {
    return `objects must be an array containing no more than ${maxObjects} items.`;
  }

  const types = new Set(['box', 'sphere', 'cone', 'cylinder', 'torus']);
  for (const [index, object] of body.objects.entries()) {
    if (!object || typeof object !== 'object' || !types.has(object.type)) {
      return `objects[${index}].type must be box, sphere, cone, cylinder, or torus.`;
    }
    if (!validColor(object.color)) return `objects[${index}].color must be a hex color.`;
    if (object.position !== undefined && !isVector(object.position)) return `objects[${index}].position must contain finite x, y, and z values between -100 and 100.`;
    if (object.rotation !== undefined && !isVector(object.rotation, { min: -6.284, max: 6.284 })) return `objects[${index}].rotation must contain finite radians x, y, and z between -6.284 and 6.284.`;
    if (object.scale !== undefined && !isVector(object.scale, { min: 0.01, max: 20 })) return `objects[${index}].scale must contain x, y, and z values between 0.01 and 20.`;
    if (object.size !== undefined && (!isFiniteNumber(object.size) || object.size <= 0 || object.size > 20)) return `objects[${index}].size must be greater than 0 and at most 20.`;
    if (object.radius !== undefined && (!isFiniteNumber(object.radius) || object.radius <= 0 || object.radius > 20)) return `objects[${index}].radius must be greater than 0 and at most 20.`;
    if (object.height !== undefined && (!isFiniteNumber(object.height) || object.height <= 0 || object.height > 40)) return `objects[${index}].height must be greater than 0 and at most 40.`;
    if (object.tube !== undefined && (!isFiniteNumber(object.tube) || object.tube <= 0 || object.tube > 5)) return `objects[${index}].tube must be greater than 0 and at most 5.`;
  }
  return null;
}

function requireApiKey(req, res, next) {
  if (!apiKey) return res.status(503).json({ error: 'Scene creation is not configured. Set API_KEY on the server.' });
  const authorization = req.get('authorization') || '';
  const supplied = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const expectedBuffer = Buffer.from(apiKey);
  const suppliedBuffer = Buffer.from(supplied);
  if (expectedBuffer.length !== suppliedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    return res.status(401).json({ error: 'A valid bearer API key is required.' });
  }
  next();
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/scenes', requireApiKey, (req, res) => {
  const error = validateScene(req.body);
  if (error) return res.status(400).json({ error });
  if (scenes.size >= maxScenes) scenes.delete(scenes.keys().next().value);

  const id = crypto.randomUUID();
  const scene = {
    id,
    title: req.body.title.trim(),
    background: req.body.background || '#151821',
    objects: req.body.objects.map((object) => ({
      type: object.type,
      color: object.color,
      position: object.position || { x: 0, y: 0, z: 0 },
      rotation: object.rotation || { x: 0, y: 0, z: 0 },
      scale: object.scale || { x: 1, y: 1, z: 1 },
      ...(object.size === undefined ? {} : { size: object.size }),
      ...(object.radius === undefined ? {} : { radius: object.radius }),
      ...(object.height === undefined ? {} : { height: object.height }),
      ...(object.tube === undefined ? {} : { tube: object.tube })
    }))
  };
  scenes.set(id, scene);
  res.status(201).json({ ...scene, viewerUrl: `${publicBaseUrl}/?scene=${encodeURIComponent(id)}` });
});

app.get('/api/scenes/:id', (req, res) => {
  const scene = scenes.get(req.params.id);
  if (!scene) return res.status(404).json({ error: 'Scene not found. Scenes are held in memory and may expire when the server restarts.' });
  res.json(scene);
});

app.listen(port, () => {
  console.log(`Three.js ChatGPT Action server listening on port ${port}`);
  if (!apiKey) console.warn('Set API_KEY to enable authenticated scene creation.');
});
