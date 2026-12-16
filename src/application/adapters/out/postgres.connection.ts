import { Pool } from 'pg';
import { requireEnv } from '../../../config/env.js';

export function createPostgresPool(): Pool {
    return new Pool({
        host: requireEnv('DB_HOST'),
        port: Number(requireEnv('DB_PORT')),
        user: requireEnv('DB_USER'),
        password: requireEnv('DB_PASSWORD'),
        database: requireEnv('DB_NAME'),
    });
}
// Conexão do usuário somente leitura que executa o SQL dos jogadores
export function createInvestigatorPool(): Pool {
    return new Pool({
        host: requireEnv('DB_HOST'),
        port: Number(requireEnv('DB_PORT')),
        user: requireEnv('DB_INVESTIGATOR_USER'),
        password: requireEnv('DB_INVESTIGATOR_PASSWORD'),
        database: requireEnv('DB_NAME'),
        // statement_timeout impede queries infinitas (ex: CROSS JOIN acidental)
        options: '-c statement_timeout=5000 -c default_transaction_read_only=on',
        max: 10,
    });
}
