import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { LibSQLStore } from '@mastra/libsql';
import { Observability, MastraStorageExporter, SensitiveDataFilter } from '@mastra/observability';
import { MastraEditor } from '@mastra/editor';
import { weatherWorkflow } from './workflows/weather-workflow';
import { weatherAgent } from './agents/weather-agent';

export const mastra = new Mastra({
  workflows: { weatherWorkflow },
  agents: { weatherAgent },
  // Studio editor: edit agent system prompts/tools from Studio. The default 'database' source
  // persists overrides in the LibSQL store (on the /app/data volume), so edits survive redeploys.
  editor: new MastraEditor(),
  // Bind to 0.0.0.0 so Coolify's Traefik proxy can reach the container. 4111 is Mastra's default port.
  server: {
    port: Number(process.env.PORT) || 4111,
    host: '0.0.0.0',
  },
  // Single LibSQL store for state, memory, and observability traces. In the container,
  // DATABASE_URL points at a file on the mounted volume (/app/data) so data survives redeploys;
  // locally it falls back to ./mastra.db.
  storage: new LibSQLStore({
    id: 'mastra-storage',
    url: process.env.DATABASE_URL ?? 'file:./mastra.db',
  }),
  logger: new PinoLogger({
    name: 'Mastra',
    level: 'info',
  }),
  observability: new Observability({
    configs: {
      default: {
        serviceName: 'mastra',
        exporters: [
          new MastraStorageExporter(), // Persists observability events to the LibSQL store (visible in Studio)
        ],
        spanOutputProcessors: [
          new SensitiveDataFilter(), // Redacts sensitive data like passwords, tokens, keys
        ],
      },
    },
  }),
});
