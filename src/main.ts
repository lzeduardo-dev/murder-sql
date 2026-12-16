import { JwtAdapter } from "./application/adapters/out/jwt-adapter.js";
import { BcryptPasswordAdapter } from "./application/adapters/out/password-hasher.js";
import { AuthMiddleware } from "./application/adapters/in/http.auth.middleware.js";
import { setupRoutes } from "./application/adapters/in/http.routes.js";
import { createHttpApp } from "./application/adapters/in/http.app.js";
import { PostgresRepository } from "./application/adapters/out/postgres.user.repository.js";
import { AuthenticateUserUseCase } from "./application/use-cases/authentication.js";
import { AuthController } from "./application/adapters/in/http.auth.controller.js";
import { RegisterController } from "./application/adapters/in/http.register.controller.js";
import { RegisterUserUseCase } from "./application/use-cases/register.js";
import { createInvestigatorPool, createPostgresPool } from "./application/adapters/out/postgres.connection.js";
import { PostgresRefreshTokenRepository } from "./application/adapters/out/postgres-refresh-token.repository.js";
import { RefreshSessionUseCase } from "./application/use-cases/refresh-token.use-case.js";
import { RefreshTokenController } from "./application/adapters/in/http.refresh.controller.js";
import { InvestigationController } from "./application/adapters/in/http.investigation.controller.js";
import { ExecuteInvestigationQuery } from "./application/use-cases/execute-investigation-query.js";
import { PostgresSqlExecutor } from "./application/adapters/out/postgres.sql.js";
import { PostgresCaseRepository } from "./application/adapters/out/postgres.case.repository.js";

async function bootstrap() {
    // 1. ADAPTADORES DE SAÍDA (Infraestrutura)
    const jwtAdapter = new JwtAdapter();

    const pool = createPostgresPool();
    const userRepository = new PostgresRepository(pool);
    const refreshTokenRepository = new PostgresRefreshTokenRepository(pool);
    const passwordHasher = new BcryptPasswordAdapter();
    const investigatorPool = createInvestigatorPool();
    const sqlExecutor = new PostgresSqlExecutor(investigatorPool);
    const caseRepository = new PostgresCaseRepository(pool);

    // 2. CASOS DE USO (Core)
    const authenticateUser = new AuthenticateUserUseCase(userRepository, passwordHasher, jwtAdapter, refreshTokenRepository);
    const refreshSession = new RefreshSessionUseCase(jwtAdapter, refreshTokenRepository);
    const registerUser = new RegisterUserUseCase(userRepository, passwordHasher);
    const executeInvestigationQuery = new ExecuteInvestigationQuery(sqlExecutor, caseRepository);

    // 3. ADAPTADORES DE ENTRADA (Infraestrutura)
    const authMiddleware = new AuthMiddleware(jwtAdapter);
    const authController = new AuthController(authenticateUser);
    const registerController = new RegisterController(registerUser);
    const refreshController = new RefreshTokenController(refreshSession);
    const investigationController = new InvestigationController(executeInvestigationQuery);

    
   
    const router = setupRoutes(
        registerController, 
        authController, 
        refreshController,
        authMiddleware, 
        investigationController
    );

    // 4. APLICAÇÃO HTTP (segurança, CORS, /health e rotas sob /api)
    const app = createHttpApp({
        router,
        healthCheck: async () => {
            await pool.query("SELECT 1");
        },
        corsOrigins: process.env.CORS_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean),
        trustProxy: Number(process.env.TRUST_PROXY) || undefined,
    });

    // 5. INICIALIZAÇÃO
    const PORT = Number(process.env.PORT) || 3000;
    const server = app.listen(PORT, () => {
        console.log(`Servidor rodando na porta ${PORT}`);
    });

    // Desligamento limpo: para de aceitar conexões e fecha os pools do banco
    const shutdown = (signal: string) => {
        console.log(`${signal} recebido, encerrando...`);
        setTimeout(() => process.exit(1), 10_000).unref();
        server.close(async () => {
            await Promise.all([pool.end(), investigatorPool.end()]);
            process.exit(0);
        });
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}

bootstrap().catch((error) => {
    console.error("Falha ao iniciar a API:", error);
    process.exit(1);
});