import type { Request, Response, NextFunction } from "express";
import type { ITokenGenerator } from "../../ports/token-generator.js";

// Isso permite acessar req.user nos Controllers protegidos
declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

export class AuthMiddleware {
  constructor(private readonly tokenGenerator: ITokenGenerator) {}

  handle = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      res.status(401).json({ error: "Token não fornecido, acesso negado" });
      return;
    }

    const parts = authHeader.split(" ");

    if (parts.length != 2 || parts[0] !== "Bearer") {
      res
        .status(401)
        .json({ error: "Token mal formatado. Use: Bearer <token>" });
      return;
    }

    const token = parts[1]!;

    try {
      const decodedPayload = this.tokenGenerator.compare(token);

      req.user = decodedPayload;

      next();
    } catch (error: any) {
      res.status(401).json({ error: "Token inválido ou expirado." });
    }
  };
}
