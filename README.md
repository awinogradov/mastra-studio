# Mastra Studio on Coolify

A minimal [Mastra](https://mastra.ai) app that serves **Mastra Studio** (the agent-building UI) plus
the REST API from a single Node server, packaged for self-hosting on [Coolify](https://coolify.io)
via the included `Dockerfile`. Ships with one example **Weather Agent** powered by **Claude**.

## What's inside

- `src/mastra/index.ts` — the Mastra instance. Binds to `0.0.0.0:4111` and stores state/memory/traces
  in LibSQL (`DATABASE_URL`, default `file:./mastra.db`).
- `src/mastra/agents/weather-agent.ts` — Claude agent via `@ai-sdk/anthropic`
  (`anthropic('claude-opus-4-8')`). Swap the model id to `claude-sonnet-4-6` or `claude-haiku-4-5`
  for lower cost.
- `src/mastra/tools/weather-tool.ts`, `src/mastra/workflows/weather-workflow.ts` — example tool +
  workflow (use the free Open-Meteo API, no key needed).
- `Dockerfile` — multi-stage build: `mastra build --studio` → `node .mastra/output/index.mjs`.

## Local development

```bash
npm install
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env   # required for the agent to chat (not to start)
npm run dev                                   # Studio at http://localhost:4111
```

## Build & run the production server locally

```bash
npm run build -- --studio                     # mastra build, bundling Studio into .mastra/output/studio
MASTRA_STUDIO_PATH=.mastra/output/studio node .mastra/output/index.mjs
# Studio at http://localhost:4111 · REST API under /api · health at /health
```

## Deploy on Coolify (Dockerfile build pack)

Point a Coolify Application at this repo (`build_pack=dockerfile`, expose port `4111`,
health check `GET /health`) and set:

| Env var | Value |
|---|---|
| `ANTHROPIC_API_KEY` | your Anthropic API key (secret) |
| `DATABASE_URL` | `file:/app/data/mastra.db` |
| `MASTRA_STUDIO_PATH` | `/app/.mastra/output/studio` |
| `NODE_ENV` | `production` |

Mount a persistent volume at `/app/data` so the LibSQL database survives redeploys. Studio has full
access to your agents/tools/API — protect it (e.g. Basic Auth at the proxy).
