/**
 * Background removal: server (remove.bg) when configured, otherwise fully
 * in-browser with @imgly/background-removal (model downloads once, then cached).
 */
import { removeBgServer } from './api.js';
import { downscaleBlob } from './imageUtils.js';

export async function removeBackground(file, { onProgress, preferServer = true } = {}) {
  const input = await downscaleBlob(file, 3000);

  if (preferServer) {
    try {
      onProgress?.({ stage: 'Removing background (server)…', pct: null });
      const blob = await removeBgServer(input);
      return { blob, engine: 'remove.bg' };
    } catch (err) {
      if (!err.clientSide) throw err;
    }
  }

  onProgress?.({ stage: 'Loading in-browser cutout model…', pct: 0 });
  const { removeBackground: imglyRemove } = await import('@imgly/background-removal');
  const publicPath = import.meta.env.VITE_IMGLY_PUBLIC_PATH; // optional self-hosted model files
  let blob;
  try {
   blob = await imglyRemove(input, {
    ...(publicPath ? { publicPath: new URL(publicPath, window.location.href).href } : {}),
    model: 'isnet_fp16',
    output: { format: 'image/png', quality: 1 },
    progress: (key, current, total) => {
      const pct = total ? Math.round((current / total) * 100) : null;
      const stage = key.startsWith('fetch') ? 'Downloading cutout model…' : 'Isolating subject…';
      onProgress?.({ stage, pct });
    },
   });
  } catch (err) {
    if (/fetch|network|resource/i.test(err.message)) {
      throw new Error(
        'could not download the in-browser cutout model (staticimgly.com unreachable). ' +
          'Set REMOVE_BG_API_KEY on the server, self-host the model via VITE_IMGLY_PUBLIC_PATH, ' +
          'or upload an already-transparent PNG.'
      );
    }
    throw err;
  }
  return { blob, engine: '@imgly/background-removal' };
}
