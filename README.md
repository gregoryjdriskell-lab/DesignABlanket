# Blanket Studio

Makes print-ready artwork for **jacquard woven cotton blankets**. Every exported file is exactly
**2732 × 2050 px** (1366 × 1025 base canvas at 2x, 4:3), sRGB with an embedded ICC profile. Files are
ready for Customily or any print-on-demand pipeline.

- **Mode A: Upload Photo.** Upload a photo, remove the background automatically, then drag, scale or rotate the cutout. There are two ways to finish it:
  - **AI Blend:** the cutout and its exact placement go to an inpainting model, which paints a themed scene around the subject and matches the lighting.
  - **Background only:** the AI makes a themed background, and the cutout stays a separate layer you can move.
- **Mode B: Prompt Only.** Your prompt is combined with the theme's hidden modifiers, the art style, the design elements and the textile rules. The result is generated, then upscaled and cropped with `sharp` to exactly 2732 × 2050.
- **Layer system** (react-konva):
  - Crisp vector borders and corner flourishes in the theme's colours
  - A vector text/monogram layer, never drawn by the AI
  - Vignette, edge-fade and glow blend masks
- **Woven Loom Preview.** A preview-only layer, never exported. It reduces the design to a yarn palette (k-means) and draws it on a 2/2 twill thread grid. You can adjust thread density, number of yarn colours and strength.
- **Safe-zone guides.** These show the 0.75″ fringe/trim band and a 1.5″ safe zone you can change. Both scale to the blanket size you pick (60×45, 80×60 or 50×37.5 in).
- **Weave Readiness checks.** These warn when the subject or text crosses the safe zone, when text is too small to weave cleanly, when the art style is hard to weave, and how many yarn colours the design uses.

## Quick start

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run dev
```

This opens the studio at http://localhost:5173, with the API on :5174.

With **no keys**, the app runs in **Demo mode**: it draws procedural backgrounds in the theme's colours. That means you can test upload, cutout, layout, loom preview and the 2732 × 2050 export right away.

To run in production, use one server process that also serves the built UI:

```bash
npm run build && npm start
```

That serves everything on http://localhost:5174.

## Environment (`.env`)

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY` | `gpt-image-1` generation (1536×1024) and masked edits for AI Blend |
| `FAL_KEY` | Fal.ai Flux Pro 1.1 (native 4:3), plus Flux Pro Fill for AI Blend |
| `REPLICATE_API_TOKEN` | Replicate `flux-1.1-pro` / `flux-fill-pro` |
| `IMAGE_PROVIDER` | Forces `openai` \| `fal` \| `replicate` \| `demo`. If unset, the first configured provider is used. |
| `REMOVE_BG_API_KEY` | Background removal on the server via remove.bg. If unset, removal runs in the browser with `@imgly/background-removal`. |
| `EXPORT_DPI` | DPI tag written to exported files (default 300). The pixel size is always 2732×2050. |
| `FRAME_ANCESTORS` | CSP `frame-ancestors` setting for iframe embedding (default `'self' https://*.customily.com`) |
| `VITE_IMGLY_PUBLIC_PATH` | Optional. A self-hosted copy of the @imgly model files. By default they load from `staticimgly.com`. |

## Project layout

```
client/
  src/data/designPresets.js   ← single source of truth: themes, styles, elements, textile rules, fonts
  src/components/StudioCanvas.jsx  Konva stage: design layer (exported) + UI layer (loom, guides, handles)
  src/lib/overlayAssets.js    vector border/corner/mask SVGs rendered at 2732×2050
  src/lib/loom.js             woven-loom simulation
  src/lib/bgRemoval.js        remove.bg → @imgly fallback
  src/lib/manifest.js         design-state JSON manifest
server/
  routes/generate.js          POST /api/generate
  routes/removeBg.js          POST /api/remove-bg
  routes/export.js            POST /api/export
  lib/promptEngine.js         prompt enrichment (imports designPresets.js directly)
  lib/providers.js            OpenAI / Fal / Replicate / demo adapters
  lib/imaging.js              sharp: exact-size cover resize, export encoding, subject masks
```

The server imports `client/src/data/designPresets.js` directly, so a preset edit changes both the UI and the AI prompts.

## API

| Endpoint | Body | Returns |
|---|---|---|
| `GET /api/health` | – | active provider, demo flag, canvas spec |
| `GET /api/presets` | – | the whole preset library |
| `POST /api/generate` | multipart/JSON: `mode` (`text`\|`background`\|`composite`), `prompt`, `themeId`, `styleId`, `elementIds` (JSON), optional `subject` (PNG with transparency) and `placement` `{x,y,width,height}` in 2732×2050 px | `{ id, url, width:2732, height:2050, provider, prompt, negative }` |
| `POST /api/generate/preview-prompt` | same fields | the enriched prompt, without generating |
| `POST /api/remove-bg` | multipart `image` | transparent PNG cut to the subject's edges. Returns `501 {clientSide:true}` when no key is set. |
| `POST /api/export` | multipart `image` (flattened canvas), `format` (`png`\|`jpg`), `delivery` (`download`\|`url`), optional `manifest` | the file (always 2732×2050), or `{ exportedAssetUrl, manifestUrl }` |

How exports are encoded:
- **PNG:** lossless, compression level 9.
- **JPG:** quality 100, 4:4:4 chroma (no chroma subsampling), on a white background.
- **Both:** sRGB ICC profile and the DPI tag. The server checks the final size and returns an error if it is not 2732×2050.

### Embedding / Customily

- **Design manifest.** The studio keeps the whole design state as a JSON manifest: `canvasWidth`, `canvasHeight`, `mode`, `themeId`, `prompt`, `subjectLayer`, `overlayLayers`, `customText`, `exportedAssetUrl` and more. To view or download it, click **Manifest**.
- **Send to pipeline.** **Export → Send PNG to pipeline** saves the file and its manifest on the server. When the studio runs inside an iframe, it then posts this message to the parent page:

```js
{ type: 'blanket-studio:export', manifest, exportedAssetUrl, manifestUrl, width, height }
```

Generated files are kept in `server/output/` for 24 h. For production, swap `saveOutput()` for S3/GCS storage.

## Notes

- **AI Blend inputs.** The subject is sent as a 2732×2050 transparent layer, so rotation, flip and feathering are kept exactly. On the server it is mapped into each provider's working size with the same cover crop used for the final upscale, so the AI's subject lines up with your cutout. **Keep original cutout on top** puts your real pixels back over the AI's version so faces stay accurate.
- **Text is never AI-generated.** Every prompt tells the model not to draw letters. Names and dates go on the vector text layer, using Playfair Display, Great Vibes, Roboto Slab, Bebas Neue and Cinzel from Google Fonts.
