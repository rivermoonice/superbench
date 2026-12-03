# Benchmark Prompt

Build exactly what the brief describes. Do not add features. Do not ask questions. Make a defensible choice and move on.

## Output

Emit a folder of files:

```
<benchmark-slug>/
  index.html
  manifest.json
  css/
  js/
  assets/
  fonts/
```

The gallery opens `index.html` directly. No build step runs. Pre-compile anything that needs compiling.

### manifest.json

```json
{
  "benchmark": "<benchmark-slug>",
  "model": {
    "name": "Model Name",
    "provider": "Provider",
    "version": "1.0"
  },
  "run": {
    "id": "2026-07-09-xxxx",
    "date": "2026-07-09"
  },
  "entry": "index.html",
  "externalAssets": [],
  "size": { "files": 0, "bytes": 0 },
  "warnings": []
}
```

- `benchmark` matches the slug in the brief you received.
- `externalAssets`: list every URL fetched at runtime (CDN libraries, fonts). Empty if none.
- `size`: count files and total bytes after you finish.
- `warnings`: list anything you simplified or omitted.

## Rules

- Open `index.html` and it runs. No `package.json`, no `node_modules`.
- No login. No analytics. No tracking.
- Honor `prefers-reduced-motion` and `prefers-color-scheme`.
- Keyboard-accessible.
- `lang="en"` on `<html>`.
- Plain English copy only. No fake testimonials, fake logos, fake quotes.

## Folder tree

List the folder tree at the end of your response so the runner can verify file count.

Begin.
