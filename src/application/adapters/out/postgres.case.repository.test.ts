import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { Pool } from "pg";
import { PostgresCaseRepository } from "./postgres.case.repository.js";

// Teste de integração: precisa do banco criado pelos scripts do db/ (com o caso de exemplo)
const databaseUrl = process.env.TEST_DATABASE_URL;

describe("PostgresCaseRepository", { skip: databaseUrl ? false : "defina TEST_DATABASE_URL para rodar" }, () => {
  let pool: Pool;
  let repository: PostgresCaseRepository;

  before(() => {
    pool = new Pool({ connectionString: databaseUrl });
    repository = new PostgresCaseRepository(pool);
  });

  after(() => pool.end());

  it("devolve o gabarito do caso", async () => {
    assert.deepEqual(await repository.getCaseSolution("case_001"), { id: "case_001", expectedCulpritId: 10001 });
  });

  it("devolve null para caso inexistente", async () => {
    assert.equal(await repository.getCaseSolution("case_999"), null);
  });
});
