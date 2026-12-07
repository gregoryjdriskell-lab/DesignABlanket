import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

// server/.env wins, then project-root .env
dotenv.config({ path: path.join(SERVER_ROOT, '.env') });
dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });

export const OUTPUT_DIR = path.join(SERVER_ROOT, 'output');
export const CLIENT_DIST = path.join(PROJECT_ROOT, 'client', 'dist');

export const config = {
  port: Number(process.env.PORT || 5174),
  exportDpi: Number(process.env.EXPORT_DPI || 300),
  openai: {
    key: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1',
    quality: process.env.OPENAI_IMAGE_QUALITY || 'high',
  },
  fal: { key: process.env.FAL_KEY || '', model: process.env.FAL_MODEL || 'fal-ai/flux-pro/v1.1' },
  replicate: { token: process.env.REPLICATE_API_TOKEN || '' },
  removeBgKey: process.env.REMOVE_BG_API_KEY || '',
  preferredProvider: (process.env.IMAGE_PROVIDER || '').toLowerCase(),
};
