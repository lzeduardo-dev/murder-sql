import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CaseSolution, ICaseRepository } from "../ports/case-repository.js";
import type { ISqlExecutor, QueryResult } from "../ports/sql-executor.js";
import { ExecuteInvestigationQuery } from "./execute-investigation-query.js";

const solution: CaseSolution = { id: "case_001", expectedCulpritId: 10001 };

function queryResult(rows: Record<string, unknown>[], overrides: Partial<QueryResult> = {}): QueryResult {
  return { columns: Object.keys(rows[0] ?? {}), rows, executionTimeMs: 1, truncated: false, ...overrides };
}

function setup(result: QueryResult = queryResult([{ id: 10001 }])) {
  const executed: [string, string][] = [];
  const lookedUp: string[] = [];

  const executor: ISqlExecutor = {
    executeReadOnly: async (query, schemaName) => {
      executed.push([query, schemaName]);
      return result;
    },
  };
  const cases: ICaseRepository = {
    getCaseSolution: async (caseId) => {
      lookedUp.push(caseId);
      return caseId === solution.id ? solution : null;
    },
  };

  return { executed, lookedUp, investigation: new ExecuteInvestigationQuery(executor, cases) };
}

describe("ExecuteInvestigationQuery", () => {
  it("resolve o caso quando a consulta devolve só o culpado", async () => {
    const { executed, investigation } = setup();

    const result = await investigation.execute("case_001", "SELECT id FROM suspeitos WHERE id = 10001");

    assert.deepEqual(result, { success: true, data: queryResult([{ id: 10001 }]), isSolved: true });
    assert.deepEqual(executed, [["SELECT id FROM suspeitos WHERE id = 10001", "case_001"]]);
  });

  it("não resolve quando a consulta devolve mais de um suspeito", async () => {
    const { investigation } = setup(queryResult([{ id: 10001 }, { id: 10004 }]));

    const result = await investigation.execute("case_001", "SELECT id FROM suspeitos");

    assert.equal(result.success && result.isSolved, false);
  });

  it("não resolve quando o id devolvido é de outro suspeito", async () => {
    const { investigation } = setup(queryResult([{ id: 10004 }]));

    const result = await investigation.execute("case_001", "SELECT id FROM suspeitos WHERE id = 10004");

    assert.equal(result.success, true);
    assert.equal(result.success && result.isSolved, false);
  });

  it("aceita o id do culpado vindo como texto", async () => {
    const { investigation } = setup(queryResult([{ id: "10001" }]));

    const result = await investigation.execute("case_001", "SELECT id::text AS id FROM suspeitos");

    assert.equal(result.success && result.isSolved, true);
  });

  it("recusa caso inexistente sem executar a consulta", async () => {
    const { executed, investigation } = setup();

    const result = await investigation.execute("case_999", "SELECT 1");

    assert.deepEqual(result, { success: false, error: "Caso não encontrado." });
    assert.equal(executed.length, 0);
  });

  it("recusa id de caso que não é um nome de schema seguro", async () => {
    const { executed, lookedUp, investigation } = setup();

    const result = await investigation.execute('case_001"; DROP SCHEMA public; --', "SELECT 1");

    assert.deepEqual(result, { success: false, error: "Caso não encontrado." });
    assert.equal(lookedUp.length, 0);
    assert.equal(executed.length, 0);
  });

  it("recusa comandos que não são de leitura", async () => {
    const { executed, investigation } = setup();

    const result = await investigation.execute("case_001", "DELETE FROM suspeitos");

    assert.deepEqual(result, { success: false, error: "Apenas consultas SELECT são permitidas." });
    assert.equal(executed.length, 0);
  });

  it("aceita SELECT e WITH, inclusive depois de comentários", async () => {
    const { executed, investigation } = setup();

    await investigation.execute("case_001", "-- pista do porteiro\nselect id from suspeitos");
    await investigation.execute("case_001", "/* álibis */ WITH s AS (SELECT 10001 AS id) SELECT * FROM s");

    assert.equal(executed.length, 2);
  });

  it("devolve o erro do banco quando a consulta falha", async () => {
    const { investigation } = setup(queryResult([], { error: 'relation "pistas" does not exist' }));

    const result = await investigation.execute("case_001", "SELECT * FROM pistas");

    assert.deepEqual(result, { success: false, error: 'relation "pistas" does not exist' });
  });
});
