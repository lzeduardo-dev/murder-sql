import type { Pool, PoolClient } from "pg";
import type { ISqlExecutor, QueryResult } from "../../ports/sql-executor.js";

// O pg 8 aceita queryMode, mas a tipagem ainda não declara
declare module "pg" {
  interface QueryConfig {
    queryMode?: "extended";
  }
}

export const MAX_ROWS = 500;

export class PostgresSqlExecutor implements ISqlExecutor {
  // Pool do usuário restrito apenas para leitura (ex: 'investigator'), criado em postgres.connection.ts
  constructor(private readonly pool: Pool) {}

  async executeReadOnly(
    userQuery: string,
    schemaName: string
  ): Promise<QueryResult> {
    let client: PoolClient | null = null;
    const start = performance.now();

    try {
      client = await this.pool.connect();
      await client.query("BEGIN READ ONLY");

      // Isola a execução no esquema (schema) específico do crime, só dentro desta transação
      await client.query(`SET LOCAL search_path TO ${client.escapeIdentifier(schemaName)}`);

      // A consulta do jogador vira uma subconsulta: só leitura e com limite de linhas.
      // O protocolo estendido recusa mais de um comando, então um ";" não encadeia outro
      const res = await client.query({
        text: `SELECT * FROM (\n${userQuery.trim().replace(/;+$/, "")}\n) AS consulta LIMIT ${MAX_ROWS + 1}`,
        queryMode: "extended",
      });
      const executionTimeMs = performance.now() - start;

      return {
        columns: res.fields.map((field) => field.name),
        rows: res.rows.slice(0, MAX_ROWS),
        truncated: res.rows.length > MAX_ROWS,
        executionTimeMs: Math.round(executionTimeMs),
      };
    } catch (error: any) {
      return {
        columns: [],
        rows: [],
        truncated: false,
        executionTimeMs: Math.round(performance.now() - start),
        error: error.message || "Erro de sintaxe ou execução SQL.",
      };
    } finally {
      if (client) {
        await client.query("ROLLBACK").catch(() => {});
        client.release();
      }
    }
  }
}
