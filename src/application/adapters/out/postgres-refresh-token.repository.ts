import { createHash } from "node:crypto";
import { Pool } from "pg";
import type { IRefreshTokenRepository, RefreshTokenRecord } from "../../ports/refresh-token.repository.js";

// O banco guarda só o hash do refresh token: quem lê a tabela não consegue usar os tokens
function hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

type RefreshTokenRow = {
    user_id: string;
    expires_at: Date;
};

export class PostgresRefreshTokenRepository implements IRefreshTokenRepository {
    constructor(private readonly pool: Pool) {}

    // método que salva o refresh token no banco
    async save(record: RefreshTokenRecord): Promise<void> {
        await this.pool.query(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
            [record.userId, hashToken(record.token), record.expiresAt]
        );
    }

    async findByToken(token: string): Promise<RefreshTokenRecord | null> {
        const res = await this.pool.query<RefreshTokenRow>(
            `SELECT user_id, expires_at FROM refresh_tokens WHERE token_hash = $1`,
            [hashToken(token)]
        );
        const row = res.rows[0];
        if (!row) return null;

        return { userId: row.user_id, token, expiresAt: row.expires_at };
    }

    async deleteByToken(token: string): Promise<void> {
        await this.pool.query(`DELETE FROM refresh_tokens WHERE token_hash = $1`, [hashToken(token)]);
    }

    // DELETE ... RETURNING é atômico: em requisições simultâneas, só uma recebe a linha
    async consume(token: string): Promise<RefreshTokenRecord | null> {
        const res = await this.pool.query<RefreshTokenRow>(
            `DELETE FROM refresh_tokens WHERE token_hash = $1 RETURNING user_id, expires_at`,
            [hashToken(token)]
        );
        const row = res.rows[0];
        if (!row) return null;

        return { userId: row.user_id, token, expiresAt: row.expires_at };
    }
}
