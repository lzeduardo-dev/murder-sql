import type { ISqlExecutor, QueryResult } from "../ports/sql-executor.js";
import type { ICaseRepository, CaseSolution } from "../ports/case-repository.js";

// O id do caso vira nome de schema: só letras minúsculas, números e "_"
const CASE_ID = /^[a-z][a-z0-9_]{0,62}$/;

export type InvestigationResult =
  | { success: true; data: QueryResult; isSolved: boolean }
  | { success: false; error: string };

export class ExecuteInvestigationQuery {
  constructor(
    private readonly sqlExecutor: ISqlExecutor,
    private readonly caseRepository: ICaseRepository
  ) {}

  // Aceita só consultas de leitura (SELECT ou WITH). Quem garante de verdade é o banco:
  // usuário somente leitura, transação read only e um único comando por consulta
  private isReadQuery(query: string): boolean {
    const withoutComments = query.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, " ");
    return /^\s*(select|with)\b/i.test(withoutComments);
  }

  async execute(caseId: string, userQuery: string): Promise<InvestigationResult> {
    const solution = CASE_ID.test(caseId)
      ? await this.caseRepository.getCaseSolution(caseId)
      : null;

    if (!solution) {
      return { success: false, error: "Caso não encontrado." };
    }

    if (!this.isReadQuery(userQuery)) {
      return { success: false, error: "Apenas consultas SELECT são permitidas." };
    }

    const result = await this.sqlExecutor.executeReadOnly(userQuery, caseId);

    if (result.error) {
      return { success: false, error: result.error };
    }

    const isSolved = this.checkIfResultMatchesSolution(result, solution);
    return {
      success: true,
      data: result,
      isSolved,
    };
  }

  private checkIfResultMatchesSolution(
    result: QueryResult,
    solution: CaseSolution
  ): boolean {
    if (result.rows.length === 1) {
      const row = result.rows[0] as { id?: string | number };
      // Checa se o id existe e compara convertendo ambos para String.
      // evita bugs onde o banco retorna o ID numérico como "1" (texto) 
      if (
        row.id !== undefined &&
        String(row.id) === String(solution.expectedCulpritId)
      ) {
        return true;
      }
    }
    return false;
  }
}
