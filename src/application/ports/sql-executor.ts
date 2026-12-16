export interface QueryResult {
    columns: string[];
    rows: Record<string, unknown>[];
    executionTimeMs: number;
    // true quando a consulta trouxe mais linhas do que o limite devolvido
    truncated: boolean;
    error?: string;
}

export interface ISqlExecutor {
    executeReadOnly(query: string, schemaName: string): Promise<QueryResult>;
}
