import cors from "cors";
import express, { type ErrorRequestHandler, type Router } from "express";
import helmet from "helmet";

export type HttpAppOptions = {
  router: Router;
  // Checa as dependências (o banco) para o /health
  healthCheck: () => Promise<void>;
  // Origens liberadas no CORS; sem nenhuma, só a mesma origem acessa
  corsOrigins?: string[] | undefined;
  // Quantos proxies confiáveis ficam na frente da API (para o IP real no rate limit)
  trustProxy?: number | undefined;
};

export function createHttpApp({ router, healthCheck, corsOrigins = [], trustProxy }: HttpAppOptions) {
  const app = express();

  if (trustProxy) app.set("trust proxy", trustProxy);
  app.use(helmet());
  if (corsOrigins.length > 0) app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: "50kb" }));

  app.get("/health", async (_req, res) => {
    try {
      await healthCheck();
      res.status(200).json({ status: "ok" });
    } catch (error) {
      console.error("Health check falhou:", error);
      res.status(503).json({ status: "indisponível" });
    }
  });

  app.use("/api", router); // Todas as rotas ficarão sob o prefixo /api

  app.use((_req, res) => {
    res.status(404).json({ error: "Rota não encontrada." });
  });

  app.use(errorHandler);
  return app;
}

// Erros que escapam dos controllers: JSON malformado, body grande demais ou bugs
const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = error?.status >= 400 && error?.status < 500 ? error.status : 500;

  if (status === 500) {
    console.error("Erro não tratado:", error);
  }

  const message =
    error?.type === "entity.parse.failed" ? "JSON inválido."
    : status === 413 ? "Requisição grande demais."
    : status === 500 ? "Erro interno."
    : "Requisição inválida.";

  res.status(status).json({ error: message });
};
