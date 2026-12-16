import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../core/domain-error.js";
import { User } from "../core/user.entity.js";
import type { IPasswordHasher } from "../ports/password-hasher.js";
import type { IUserRepository } from "../ports/user.repository.js";
import { RegisterUserUseCase } from "./register.js";

const existing = new User("00000000-0000-4000-8000-000000000001", "Ana", "ana@teste.com", "hash:12345678");

function setup() {
  const saved: User[] = [];
  const users: IUserRepository = {
    save: async (user) => {
      saved.push(user);
    },
    findByEmail: async (email) => (email === existing.email ? existing : null),
  };
  const hasher: IPasswordHasher = {
    hash: async (text) => `hash:${text}`,
    compare: async () => false,
  };
  return { saved, register: new RegisterUserUseCase(users, hasher) };
}

// O erro precisa ser DomainError para o controller mostrar a mensagem ao cliente
const domainError = (message: RegExp) => (error: unknown) =>
  error instanceof DomainError && message.test(error.message);

describe("RegisterUserUseCase", () => {
  it("cadastra o usuário com a senha em hash", async () => {
    const { saved, register } = setup();

    const user = await register.execute("Luiz", "luiz@teste.com", "12345678");

    assert.equal(user.passwordHash, "hash:12345678");
    assert.deepEqual(saved, [user]);
  });

  const invalid: [string, [string, string, string], RegExp][] = [
    ["nome vazio", ["   ", "luiz@teste.com", "12345678"], /Nome obrigatório/],
    ["email inválido", ["Luiz", "luiz@", "12345678"], /Email inválido/],
    ["senha com menos de 8 caracteres", ["Luiz", "luiz@teste.com", "1234567"], /pelo menos 8/],
    // 37 caracteres, mas 74 bytes em UTF-8
    ["senha com mais de 72 bytes", ["Luiz", "luiz@teste.com", "ç".repeat(37)], /no máximo 72/],
    ["email já cadastrado", ["Ana", "ana@teste.com", "12345678"], /Email já cadastrado/],
  ];

  for (const [name, args, message] of invalid) {
    it(`recusa ${name}`, async () => {
      const { saved, register } = setup();

      await assert.rejects(register.execute(...args), domainError(message));
      assert.equal(saved.length, 0);
    });
  }
});
