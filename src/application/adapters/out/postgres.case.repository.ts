import { Pool } from "pg";
import type {
  CaseSolution,
  ICaseRepository,
} from "../../ports/case-repository.js";

export class PostgresCaseRepository implements ICaseRepository {
  // Recebemos o mesmo pool de conexões que usamos no UserRepository
  constructor(private readonly pool: Pool) {}

  async getCaseSolution(caseId: string): Promise<CaseSolution | null> {
    // o gabarito (ID do culpado) fica no system_schema, que o usuário investigator não enxerga
    const result = await this.pool.query<{ expected_culprit_id: number }>(
      `SELECT expected_culprit_id FROM system_schema.case_solutions WHERE case_id = $1`,
      [caseId]
    );

    const row = result.rows[0];
    if (!row) return null;

    return {
      id: caseId,
      expectedCulpritId: row.expected_culprit_id,
    };
  }
}
