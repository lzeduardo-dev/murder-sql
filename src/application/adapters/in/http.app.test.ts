import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, describe, it, mock } from "node:test";
import { Router } from "express";
import { createHttpApp } from "./http.app.js";

let healthy = true;
let server: Server;
let baseUrl: string;

before(async () => {
  const router = Router();
  router.post("/eco", (req, res) => {
    res.json(req.body);
  });
  router.get("/quebra", () => {
    throw new Error("bug inesperado");
  });

  const app = createHttpApp({
    router,
    healthCheck: async () => {
      if (!healthy) throw new Error("banco fora do ar");
    },
    corsOrigins: ["https://front.murdersql.test"],
  });

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  healthy = true;
  mock.restoreAll();
});

after(() => new Promise<void>((resolve) => server.close(() => resolve())));

const postRaw = (body: string) =>
  fetch(`${baseUrl}/api/eco`, { method: "POST", headers: { "Content-Type": "application/json" }, body });

describe("createHttpApp", () => {
  it("GET /health responde 200 quando o banco responde", async () => {
    const res = await fetch(`${baseUrl}/health`);

    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok" });
  });

  it("GET /health responde 503 quando o banco não responde", async () => {
    mock.method(console, "error", () => {});
    healthy = false;

    assert.equal((await fetch(`${baseUrl}/health`)).status, 503);
  });

  it("envia os cabeçalhos de segurança do helmet", async () => {
    const res = await fetch(`${baseUrl}/health`);

    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-powered-by"), null);
  });

  it("libera CORS só para as origens configuradas", async () => {
    const allowed = await fetch(`${baseUrl}/health`, { headers: { Origin: "https://front.murdersql.test" } });
    const other = await fetch(`${baseUrl}/health`, { headers: { Origin: "https://outro-site.test" } });

    assert.equal(allowed.headers.get("access-control-allow-origin"), "https://front.murdersql.test");
    assert.equal(other.headers.get("access-control-allow-origin"), null);
  });

  it("responde 404 em JSON para rota inexistente", async () => {
    const res = await fetch(`${baseUrl}/nao-existe`);

    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: "Rota não encontrada." });
  });

  it("responde 400 para JSON malformado", async () => {
    const res = await postRaw('{"email": ');

    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: "JSON inválido." });
  });

  it("responde 413 para body grande demais", async () => {
    assert.equal((await postRaw(JSON.stringify({ sql: "x".repeat(60_000) }))).status, 413);
  });

  it("responde 500 sem detalhes para erro não tratado", async () => {
    mock.method(console, "error", () => {});

    const res = await fetch(`${baseUrl}/api/quebra`);

    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { error: "Erro interno." });
  });
});
