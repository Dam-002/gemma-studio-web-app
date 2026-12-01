# Gemma Studio

**Gemma Studio** is a mobile-first computational oncology web application deploying directly to Netlify with zero build step (vanilla HTML/CSS/JS frontend paired with zero-dependency Netlify Functions v2).

Gemma Studio implements a novel two-model oncology workflow:
1. **Conversational Research & Coding Brain — Amazon Ergo (`amazon/ergo-1.0`)**: Formulates therapeutic hypotheses, orchestrates agentic tool calls, interprets transcriptomic shifts, and outputs production-grade Python/Scanpy single-cell analysis code.
2. **Cancer Perturbation Simulator — Google DeepMind CellGemma (Gemma 4 E4B)**: A non-conversational foundation perturbation predictor modeling upregulated (`+GENE`) and downregulated (`-GENE`) transcriptomic shifts across small molecule drug perturbations (SciPlex-4, Tahoe, LINCS L1000, EmeraldBay) and CRISPR knockdowns (K562, Norman, VCC Perturb-seq).

---

## Key Features

- **Agentic CellGemma Tool Loop**: Amazon Ergo generates structured `<cellgemma_call>` tags when queried about drug molecules or CRISPR edits. The client intercepts the call, triggers the CellGemma perturbation predictor (`/api/cellgemma` or custom GPU endpoint), displays an interactive Volcano Plot and gene pills, and automatically sends predicted `+GENE` / `-GENE` shifts back to Amazon Ergo for mechanistic interpretation.
- **Oncology Target Unmasking (Panobinostat & GPNMB)**: Pre-configured benchmark for testing low-dose HDAC inhibition (0.5 µM Panobinostat) upregulating surface antigen `GPNMB` (+3.42 log₂FC) to sensitize tumor cells for CAR-T and antibody-drug conjugate (ADC) cytolysis.
- **CRISPR Knockdown Simulation (MYC in K562)**: Demonstrates transcriptomic shutdown of ribosomal biogenesis (`NPM1`, `DKC1`) and glycolytic pathways (`LDHA`) with concomitant `CDKN1A` / p21 cell-cycle checkpoint activation.
- **Interactive Single-Cell Volcano Visualizer**: SVG-based differential expression chart embedded directly inside perturbation cards, mapping log₂ fold changes against statistical significance thresholds.
- **Mobile-First 100dvh Layout**: Complete support for touch devices with dynamic viewport heights (`100dvh`), iOS/Android safe area insets (`env(safe-area-inset-top)` / `env(safe-area-inset-bottom)`), auto-growing composer, and instant starter chips.
- **Zero-Config Deployment**: Pure static frontend (`index.html`) with serverless Netlify Functions v2 (`/api/chat` and `/api/cellgemma`), fully operational out of the box with built-in high-precision oncology fallback and optional OpenRouter / Google AI Studio remote key support.

---

## Architecture & Directory Structure

```
├── index.html                   # Single-file mobile-first frontend (HTML/CSS/JS)
├── netlify.toml                 # Netlify deployment configuration
├── netlify/
│   └── functions/
│       ├── chat.mjs             # Netlify Function v2: Amazon Ergo OpenRouter / Google AI Studio route (/api/chat)
│       └── cellgemma.mjs        # Netlify Function v2: CellGemma Gemma 4 E4B Perturbation Predictor (/api/cellgemma)
├── README.md                    # Project documentation
├── AGENTS.md                    # Agentic architecture and developer notes
└── .netlify/
    └── results.md               # Deployment summary
```

---

## Environment Variables (Optional)

Configure these in the Netlify Dashboard (**Site configuration > Environment variables**) or directly in the in-app Settings modal:

| Variable | Description |
|---|---|
| `OPENROUTER_API_KEY` | OpenRouter API Key used to query `amazon/ergo-1.0` |
| `GOOGLE_AI_STUDIO_KEY` | Google AI Studio Key used for `gemma-4-31b-it` backup model |

*Note: If no API key is supplied, Gemma Studio automatically executes using its internal high-precision oncology simulation engine.*

---

## Local Development

Run the site locally with the Netlify CLI:

```bash
netlify dev --port 8889
```

Open `http://localhost:8889` in your mobile browser or emulator.
