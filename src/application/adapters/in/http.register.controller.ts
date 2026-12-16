import type { Request, Response } from "express";
import { RegisterUserUseCase } from "../../use-cases/register.js";
import { DomainError } from "../../core/domain-error.js";

export class RegisterController {
  constructor(private readonly registerUser: RegisterUserUseCase) {}

  handle = async (req: Request, res: Response): Promise<void> => {
    const { name, email, password } = req.body ?? {};

    if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string" || !name || !email || !password) {
      res.status(400).json({ error: "Nome, email e senha são obrigatórios" });
      return;
    }

    try {
      await this.registerUser.execute(name, email, password);
      res.status(200).json({ message: "Usuário criado com sucesso" });
    } catch (error: any) {
      if (error instanceof DomainError) {
        res.status(400).json({ error: error.message });
        return;
      }
      console.error("Erro ao cadastrar usuário:", error);
      res.status(500).json({ error: "Erro ao cadastrar usuário." });
    }
  };
}
