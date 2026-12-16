import type { Request, Response } from "express";
import type { ExecuteInvestigationQuery } from "../../use-cases/execute-investigation-query.js";

const MAX_QUERY_LENGTH = 10_000;

export class InvestigationController {
    constructor(private readonly executeInvestigation: ExecuteInvestigationQuery
    ) {}

    handle = async (req: Request, res: Response): Promise<void> => {
        const { caseId, sql } = req.body ?? {};

        if (typeof caseId !== "string" || typeof sql !== "string" || !caseId || !sql.trim()) {
            res.status(400).json({ error: "O ID do caso e a string SQL são obrigatórios." });
            return;
        }

        if (sql.length > MAX_QUERY_LENGTH) {
            res.status(400).json({ error: "A consulta SQL é longa demais." });
            return;
        }

        try {
            // Se quiser salvar o progresso, req.user.id está disponível graças ao AuthMiddleware
            // const userId = req.user?.id; 

            const result = await this.executeInvestigation.execute(caseId, sql);
            
            res.status(200).json(result);
        } catch (error: any) {
            console.error("Erro ao processar a investigação:", error);
            res.status(500).json({ error: "Erro interno ao processar a investigação." });
        }
    }
}
