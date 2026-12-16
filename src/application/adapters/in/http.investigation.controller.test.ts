import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import type { Request, Response } from "express";
import type { ExecuteInvestigationQuery, InvestigationResult } from "../../use-cases/execute-investigation-query.js";
import { InvestigationController } from "./http.investigation.controller.js";
import { mockResponse } from "./test-doubles.js";

function setup(execute: () => Promise<InvestigationResult>) {
  const calls: [string, string][] = [];
  const useCase = {
    execute: (caseId: string, sql: string) => {
      calls.push([caseId, sql]);
      return execute();
    },
  };
  const { handle } = new InvestigationController(useCase as unknown as ExecuteInvestigationQuery);

  const post = async (body: unknown) => {
    const res = mockResponse();
    await handle({ body } as Request, res as unknown as Response);
    return res;
  };

  return { calls, post };
}

const notFound: InvestigationResult = { success: false, error: "Caso não encontrado." };

afterEach(() => mock.restoreAll());

describe("InvestigationController", () => {
  it("responde 200 com o resultado do caso de uso", async () => {
    const { calls, post } = setup(async () => notFound);

    const res = await post({ caseId: "case_001", sql: "SELECT 1" });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, notFound);
    assert.deepEqual(calls, [["case_001", "SELECT 1"]]);
  });

  const invalid: [string, unknown][] = [
    ["sem body", undefined],
    ["sql que não é texto", { caseId: "case_001", sql: 123 }],
    ["caseId que não é texto", { caseId: ["case_001"], sql: "SELECT 1" }],
    ["sql em branco", { caseId: "case_001", sql: "   " }],
    ["consulta longa demais", { caseId: "case_001", sql: "SELECT " + "1".repeat(10_000) }],
  ];

  for (const [name, body] of invalid) {
    it(`responde 400 para ${name}`, async () => {
      const { calls, post } = setup(async () => notFound);

      assert.equal((await post(body)).statusCode, 400);
      assert.equal(calls.length, 0);
    });
  }

  it("responde 500 sem detalhes quando o caso de uso falha", async () => {
    mock.method(console, "error", () => {});
    const { post } = setup(async () => {
      throw new Error("connect ECONNREFUSED 10.0.0.5:5432");
    });

    const res = await post({ caseId: "case_001", sql: "SELECT 1" });

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { error: "Erro interno ao processar a investigação." });
  });
});
