# AGENTS.md — Gemma Studio Developer & Architecture Guide

This document provides context for AI agents working on Gemma Studio in future sessions.

## 1. System Overview & Two-Model Pattern

Gemma Studio implements an asymmetric two-model oncology workflow:
1. **Conversational Brain (Amazon Ergo - `amazon/ergo-1.0`)**: Handles user intent, conversational memory, biological hypothesis framing, and Scanpy code authoring. Requires `max_tokens >= 8192` because Ergo reserves internal budget for extended reasoning tokens.
2. **Perturbation Predictor (Google DeepMind CellGemma - `google/cellgemma-e4b`)**: Non-conversational foundation model predicting transcriptomic fold shifts (`+GENE` / `-GENE`) across cancer perturbation datasets (`sciplex`, `tahoe`, `l1000`, `emeraldbay`, `k562`, `norman`, `vcc`).

### Tool Calling Flow via XML Tag
Communication between Ergo and CellGemma is mediated by the client via `<cellgemma_call>` tags:
```xml
<cellgemma_call>
{
  "type": "drug" | "crispr",
  "target": "string",
  "smiles": "string",
  "concentration": "string",
  "cell_line": "string",
  "dataset": "sciplex" | "tahoe" | "l1000" | "emeraldbay" | "k562" | "norman"
}
</cellgemma_call>
```
The frontend intercepts this tag, calls `/api/cellgemma` (or a user-supplied custom GPU endpoint), renders an interactive perturbation card with differential expression volcano plots, and feeds the output back into Ergo in a second conversational turn to obtain mechanistic insights and Python/Scanpy single-cell scripts.

## 2. Directory Layout & Runtime Expectations

```
├── index.html                   # Zero-build static frontend (single-file HTML, CSS, JS)
├── netlify.toml                 # Publish = ".", Functions = "netlify/functions"
├── netlify/
│   └── functions/
│       ├── chat.mjs             # Netlify Function v2 for /api/chat (OpenRouter, Google, or local engine)
│       └── cellgemma.mjs        # Netlify Function v2 for /api/cellgemma (Perturbation prediction engine)
├── README.md                    # User and project overview
└── AGENTS.md                    # Agent architecture and maintenance instructions
```

## 3. Conventions & Constraints

- **Zero-Build Architecture**: `index.html` has no bundler (no Vite, Webpack, Babel, or npm dependencies). All styling and JavaScript are contained within `index.html` to guarantee instant deployment without compilation failures or stale assets.
- **Netlify Functions v2**: Handlers are defined in `.mjs` ES modules using standard Web API Request/Response and `Netlify.env.get(...)`. Routing is defined with `export const config = { path: "/api/..." }`.
- **API Key Fallback**: The backend checks for Netlify environment variables (`OPENROUTER_API_KEY`, `GOOGLE_AI_STUDIO_KEY`), client request headers, or client body parameters. If no keys are present, the function does **not** fail with a 500 error; it gracefully serves biologically validated oncology simulations (Panobinostat, MYC CRISPR, Vorinostat, and dynamic perturbation generation) so deployments remain immediately functional during previews.
- **Ergo Token Budget**: Any calls to OpenRouter for `amazon/ergo-1.0` MUST specify `max_tokens >= 8192` to avoid truncation of reasoning and generation tokens.
- **Mobile First UX**: The UI must maintain full viewport height using `100dvh` and handle iOS/Android safe area insets via `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
