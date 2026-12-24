# Cribbage Calculator

A quick browser-based cribbage hand calculator for comparing discard choices. It runs as a static page, so there is no install or build step.

![Cribbage Calculator screenshot](docs/screenshot.svg)

## What It Does

- Select 2, 3, or 4 players.
- Choose whether the crib is yours or another player's.
- Pick your dealt cards directly from the dealt-card slots.
- Use `Scan hand` to fill dealt cards from a camera/photo with a browser-side ONNX card detector.
- Use `Random Deal` to instantly deal a 6-card hand.
- Use `Cut Card` to flip a random remaining cut card.
- Compare all legal discard options by hand average, crib average, and net value.

## How To Use

Open [index.html](index.html) in a browser. For photo scanning, serve the folder over HTTP so the ONNX model can be fetched:

```sh
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

For a quick 2-player hand, click `Random Deal`, then review the discard table. Click `Cut Card` when you want to score against an exact cut card instead of averaging across all possible cuts.

To scan a real hand, click `Scan hand` and choose or capture a clear photo of the card faces. The scanner fills any cards it can read; any uncertain slots can still be adjusted manually.

The `Net` column accounts for crib ownership:

- Your crib: `hand average + crib average`
- Other crib: `hand average - crib average`

## Crib Weighting Model

Crib averages use a rank-odds approximation for intelligent discards rather than treating unseen crib fill cards as uniformly random (and without running a full opponent-hand simulation):

- Your own discarded cards stay fixed, and the starter/cut card stays uniformly random among all unseen cards.
- Other players' discards are weighted by rank (normalized around `1.0`, where values above `1.0` are discarded more often than uniform random and values below `1.0` are held back, such as keeping `5`s out of an opponent's crib while more readily discarding `K`, `Q`, or `A`). Every legal fill remains included with positive weight.
- Ownership changes the weights: a player throwing into their own crib is more willing to discard useful crib cards (`2`–`8`, `5`, `J`), while a player throwing into an opponent's crib discards defensively.
- Player counts follow the actual crib fill structure:
  - **2 players**: 2 opponent-discarded cards, weighted by rank plus pair-synergy modifiers (pairs, 15-sums, adjacent ranks, and 5-sums).
  - **3 players**: 2 other-player discards (weighted by rank and ownership) plus 1 card dealt uniformly off the pack.
  - **4 players**: 3 other-player discards (weighted by rank and ownership), with no extra pack card.

See `singleDiscardWeights`, `pairDiscardWeights`, and `pairDiscardModifiers` in [script.js](script.js) for the full tables.

## Deploy

There is no build step. A push to `main` runs [`.github/workflows/pages-deploy.yml`](.github/workflows/pages-deploy.yml), which tests the calculator and deploys the static files to the Cloudflare Pages project `cribbage-calc`.

The workflow needs two repository secrets:

- `CLOUDFLARE_API_TOKEN`: a token with Account, Cloudflare Pages, Edit
- `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID

## Files

- [index.html](index.html): App markup.
- [styles.css](styles.css): Layout and visual styling.
- [script.js](script.js): Cribbage scoring, weighted crib model, random deal/cut logic, and UI behavior.
- [test.js](test.js): Node verification checks for hand averages and weighted crib behavior.
- [docs/screenshot.svg](docs/screenshot.svg): README preview image.
- [models/README.md](models/README.md): Card detector source, export notes, and image processing pipeline.
