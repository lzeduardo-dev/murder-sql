import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { Pool } from "pg";
import { MAX_ROWS, PostgresSqlExecutor } from "./postgres.sql.js";

// Teste de integração com o usuário criado pelo db/90-investigator.sh, por exemplo
// TEST_INVESTIGATOR_DATABASE_URL=postgres://investigator:SENHA@localhost:5439/murdersql npm test
// O pool não tem nenhuma opção de propósito: somente leitura e timeout precisam valer
// pelo próprio usuário do banco.
const databaseUrl = process.env.TEST_INVESTIGATOR_DATABASE_URL;

describe("PostgresSqlExecutor", { skip: databaseUrl ? false : "defina TEST_INVESTIGATOR_DATABASE_URL para rodar" }, () => {
  let pool: Pool;
  let executor: PostgresSqlExecutor;

  before(() => {
    pool = new Pool({ connectionString: databaseUrl, max: 1 });
    executor = new PostgresSqlExecutor(pool);
  });

  after(() => pool.end());

  const run = (sql: string, schema = "case_001") => executor.executeReadOnly(sql, schema);
  const countSuspects = async () => (await run("SELECT count(*)::int AS total FROM suspeitos")).rows[0]?.total;

  it("executa a consulta no schema do caso", async () => {
    const result = await run("SELECT id, nome FROM suspeitos ORDER BY id;");

    assert.equal(result.error, undefined);
    assert.deepEqual(result.columns, ["id", "nome"]);
    assert.equal(result.rows.length, 4);
    assert.deepEqual(result.rows[0], { id: 10001, nome: "Helena Prado" });
  });

  for (const table of ["public.users", "public.refresh_tokens", "system_schema.case_solutions"]) {
    it(`não lê ${table}`, async () => {
      assert.match((await run(`SELECT * FROM ${table}`)).error ?? "", /permission denied/);
    });
  }

  it("não executa um segundo comando escondido depois de ';'", async () => {
    const result = await run("SELECT 1 AS id) AS x; DELETE FROM suspeitos; SELECT (1");

    assert.match(result.error ?? "", /multiple commands/);
    assert.equal(await countSuspects(), 4);
  });

  it("não altera dados nem com CTE de escrita", async () => {
    const result = await run("WITH apagados AS (DELETE FROM suspeitos RETURNING *) SELECT * FROM apagados");

    assert.ok(result.error);
    assert.equal(await countSuspects(), 4);
  });

  it("trata um nome de schema malicioso como simples nome", async () => {
    const result = await run("SELECT * FROM suspeitos", 'case_001"; SET ROLE postgres; --');

    assert.match(result.error ?? "", /does not exist/);
  });

  it("limita o número de linhas devolvidas", async () => {
    const result = await run("SELECT generate_series(1, 1000) AS n");

    assert.equal(result.rows.length, MAX_ROWS);
    assert.equal(result.truncated, true);
  });

  it("não deixa o search_path vazar para a próxima consulta na mesma conexão", async () => {
    await run("SELECT id FROM suspeitos");

    const { rows } = await pool.query<{ search_path: string }>("SHOW search_path");
    assert.equal(rows[0]?.search_path, '"$user", public');
  });

  it("interrompe consultas longas", async () => {
    assert.match((await run("SELECT pg_sleep(6)")).error ?? "", /statement timeout/);
  });
});
