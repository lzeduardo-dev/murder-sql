import type { Request, Response } from "express";
import { AuthenticateUserUseCase } from "../../use-cases/authentication.js";
import { DomainError } from "../../core/domain-error.js";

export class AuthController {
  constructor(private readonly authenticateUser: AuthenticateUserUseCase) {}

  handle = async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      res.status(400).json({ error: "Email e senha são obrigatorios" });
      return;
    }

    try {
      const tokens = await this.authenticateUser.execute(email, password);
      res.status(200).json(tokens);
    } catch (error: any) {
      if (error instanceof DomainError) {
        res.status(401).json({ error: error.message });
        return;
      }
      console.error("Erro no login:", error);
      res.status(500).json({ error: "Erro interno." });
    }
  };
}
