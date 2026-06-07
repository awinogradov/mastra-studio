import { Mastra } from '@mastra/core/mastra';
import { MastraCompositeStore } from '@mastra/core/storage';
import { PinoLogger } from '@mastra/loggers';
import { LibSQLStore } from '@mastra/libsql';
import { DuckDBStore } from '@mastra/duckdb';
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
  server: {
    port: Number(process.env.PORT) || 4111,
    host: '0.0.0.0',
    // These are off by default in production builds — turn them on so the REST API is browsable.
    build: {
      openAPIDocs: true, // OpenAPI spec at /api/openapi.json
      swaggerUI: true,   // interactive API explorer at /swagger-ui (requires openAPIDocs)
    },
  },
  // Composite storage: LibSQL handles the default domains (state, memory, editor overrides);
  // DuckDB handles the `observability` domain. Relational stores (LibSQL/Postgres) can't store
  // metrics or list logs — DuckDB can. Both files live on the /app/data volume so they persist
  // across redeploys (set DATABASE_URL and OBSERVABILITY_DB_PATH to point there in production).
  storage: new MastraCompositeStore({
    id: 'composite-storage',
    default: new LibSQLStore({
      id: 'mastra-storage',
      url: process.env.DATABASE_URL ?? 'file:./mastra.db',
    }),
    domains: {
      observability: await new DuckDBStore({
        path: process.env.OBSERVABILITY_DB_PATH ?? './observability.duckdb',
      }).getStore('observability'),
    },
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
          new MastraStorageExporter(), // Persists traces/logs/metrics to the observability store (DuckDB)
        ],
        spanOutputProcessors: [
          new SensitiveDataFilter(), // Redacts sensitive data like passwords, tokens, keys
        ],
        // Route application logs through observability so Studio's Logs page can list them.
        logging: {
          enabled: true,
          level: 'info',
        },
      },
    },
  }),
});
