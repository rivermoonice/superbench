# Benchmark Prompt

Build exactly what the brief describes. Do not add features. Do not ask questions. Make a defensible choice and move on.

## Repository workspace

You are working inside the benchmark repository, not returning a detached
folder in chat. You may inspect the repository, run local commands, start a
local server, and use temporary build tooling to test your work.

The operator creates your isolated target before you begin:

```
site/public/benchmarks/<benchmark-slug>/<model-slug>/
  index.html
  manifest.json
  css/
  js/
  assets/
  fonts/
```

Only edit files inside that target directory. Do not change the Astro app,
other benchmark runs, dependency manifests, or Git state. You may use a
temporary directory outside the target while testing, but do not leave build
tooling or temporary files in the final artifact.

The gallery opens the target's `index.html` directly. The final artifact has
no build step, so pre-compile anything that needs compiling before you finish.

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

- You may run commands and install or use tooling while working in the repo.
  The final target must open from `index.html` without a build step and must
  not contain `package.json`, lockfiles, `node_modules`, source maps, or
  temporary screenshots.
- No login. No analytics. No tracking.
- Honor `prefers-reduced-motion` and `prefers-color-scheme`.
- Keyboard-accessible.
- `lang="en"` on `<html>`.
- Plain English copy only. No fake testimonials, fake logos, fake quotes.

## Finish

Before you finish, run:

```bash
node benchmarks/scripts/run.mjs finalize \
  --benchmark <benchmark-slug> \
  --model <model-slug>
```

This updates the manifest size, validates the static artifact, and regenerates
the gallery registry. Report the command result and any deliberate omissions
in `manifest.json` under `warnings`.

Begin.
