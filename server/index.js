import fs from 'node:fs';
import express from 'express';
import { config, OUTPUT_DIR, CLIENT_DIST } from './lib/config.js';
import { providerStatus, resolveProvider } from './lib/providers.js';
import { cleanupOutputs } from './lib/imaging.js';
import presets from '../client/src/data/designPresets.js';
import generateRoute from './routes/generate.js';
import removeBgRoute from './routes/removeBg.js';
import exportRoute from './routes/export.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Embedding: allow the studio to be iframed by a customizer (tighten in production).
app.use((req, res, next) => {
  const origins = process.env.FRAME_ANCESTORS || "'self' https://*.customily.com";
  res.set('Content-Security-Policy', `frame-ancestors ${origins}`);
  next();
});

app.get('/api/health', (_req, res) => {
  const active = resolveProvider();
  res.json({
    ok: true,
    canvas: presets.CANVAS_SPEC,
    activeProvider: active.id,
    demoMode: active.id === 'demo',
    providers: providerStatus(),
    serverRemoveBg: !!config.removeBgKey,
  });
});
app.get('/api/presets', (_req, res) => res.json(presets));

app.use('/api/generate', generateRoute);
app.use('/api/remove-bg', removeBgRoute);
app.use('/api/export', exportRoute);
app.use('/files', express.static(OUTPUT_DIR, { maxAge: '1h' }));

if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get(/^(?!\/api|\/files).*/, (_req, res) => res.sendFile('index.html', { root: CLIENT_DIST }));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

cleanupOutputs();
setInterval(cleanupOutputs, 3600 * 1000).unref();

app.listen(config.port, () => {
  const p = resolveProvider();
  console.log(`Blanket Studio API on http://localhost:${config.port}  (image provider: ${p.label})`);
});
