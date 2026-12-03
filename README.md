# Superbench

Superbench is a visual benchmark suite for comparing how AI models turn the same creative brief into an interactive result. Every model receives the same prompt. The committed artifacts make the comparison inspectable instead of relying on a single score or a hand-picked screenshot.

The live showcase is available at [Superbash Learn](https://superbash.ai/benchmarks/).

## What's here

- `prompts/` — the nine canonical Markdown briefs.
- `BENCHMARK-PROMPT.md` — the suite-level brief and evaluation frame.
- `benchmarks/` — the published result for each prompt/model pair, including its `manifest.json` and rendered output when available.
- `benchmarks/art/` — the cover artwork used in the showcase.

The original five prompts and suite brief are in [versions/0.1](versions/0.1).

## Use the suite

1. Pick a brief from `prompts/`.
2. Give that exact brief to the model or product you want to evaluate.
3. Compare its output with the corresponding directories in `benchmarks/`.
4. Record the model, date, and any setup that materially changes the result.

The suite is intentionally artifact-first: it is useful for examining composition, interaction, completeness, and the tradeoffs a model made—not just checking a leaderboard number.

## Scope

This repository contains the public benchmark inputs and published results. It does not include the Superbash Learn application, private configuration, or internal production tooling.
