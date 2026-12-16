// src/application/adapters/in/http.routes.ts

import { Router } from "express";
import { rateLimit } from "express-rate-limit";

// Importando as tipagens dos controllers e middleware que você já criou
import type { AuthController } from "./http.auth.controller.js";
import type { AuthMiddleware } from "./http.auth.middleware.js";
import type { InvestigationController } from "./http.investigation.controller.js";
import type { RefreshTokenController } from "./http.refresh.controller.js";
import type { RegisterController } from "./http.register.controller.js";

/**
 * Função que recebe as instâncias já montadas (Injeção de Dependências)
 * e retorna o roteador configurado.
 */
// Limites por IP: freiam força bruta no login e abuso do /investigate (cada chamada roda SQL)
function limiter(windowMs: number, limit: number, error: string) {
    return rateLimit({ windowMs, limit, standardHeaders: "draft-8", legacyHeaders: false, message: { error } });
}

export function setupRoutes(
    registerController: RegisterController,
    authController: AuthController,
    refreshController: RefreshTokenController,
    authMiddleware: AuthMiddleware,
    investigationController: InvestigationController
): Router {
    const router = Router();
    const authLimiter = limiter(15 * 60 * 1000, 20, "Muitas tentativas. Tente de novo em alguns minutos.");
    const investigateLimiter = limiter(60 * 1000, 60, "Muitas consultas. Espere um pouco antes de tentar de novo.");

    // ==========================================
    // ROTAS PÚBLICAS (Não exigem token)
    // ==========================================
    
    router.post("/register", authLimiter, registerController.handle);
    router.post("/login", authLimiter, authController.handle);
    router.post("/refresh", authLimiter, refreshController.handle);

    // ==========================================
    // MIDDLEWARE DE AUTENTICAÇÃO
    // ==========================================
    // Todas as rotas definidas a partir desta linha passarão obrigatoriamente
    // pela verificação do JWT. Se o token for inválido, a requisição morre aqui.
    router.use(authMiddleware.handle);

    // ==========================================
    // ROTAS PRIVADAS (Exigem token válido)
    // ==========================================
    
    // Rota onde o usuário envia o { caseId, sql }
    router.post("/investigate", investigateLimiter, investigationController.handle);
    
    // router.get("/profile", profileController.handle);
    // router.get("/cases", listCasesController.handle);

    return router;
}