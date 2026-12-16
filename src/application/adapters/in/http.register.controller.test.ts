import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import type { Request, Response } from "express";
import { DomainError } from "../../core/domain-error.js";
import type { RegisterUserUseCase } from "../../use-cases/register.js";
import { RegisterController } from "./http.register.controller.js";
import { mockResponse } from "./test-doubles.js";

const body = { name: "Luiz", email: "luiz@teste.com", password: "12345678" };

async function post(requestBody: unknown, execute: () => Promise<unknown>) {
  const { handle } = new RegisterController({ execute } as unknown as RegisterUserUseCase);
  const res = mockResponse();
  await handle({ body: requestBody } as Request, res as unknown as Response);
  return res;
}

afterEach(() => mock.restoreAll());

describe("RegisterController", () => {
  it("responde 200 quando o usuário é cadastrado", async () => {
    const res = await post(body, async () => ({}));

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { message: "Usuário criado com sucesso" });
  });

  it("responde 400 sem chamar o caso de uso quando os campos são inválidos", async () => {
    const execute = mock.fn(async () => ({}));

    assert.equal((await post(undefined, execute)).statusCode, 400);
    assert.equal((await post({ name: "Luiz", email: "luiz@teste.com" }, execute)).statusCode, 400);
    assert.equal((await post({ ...body, password: 12345678 }, execute)).statusCode, 400);
    assert.equal(execute.mock.callCount(), 0);
  });

  it("responde 400 com a mensagem da regra de cadastro", async () => {
    const res = await post(body, async () => {
      throw new DomainError("Email já cadastrado.");
    });

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { error: "Email já cadastrado." });
  });

  it("responde 500 sem detalhes quando o cadastro falha por outro motivo", async () => {
    mock.method(console, "error", () => {});

    const res = await post(body, async () => {
      throw new Error("duplicate key value violates unique constraint");
    });

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, { error: "Erro ao cadastrar usuário." });
  });
});
