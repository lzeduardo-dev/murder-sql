CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY,
    name          VARCHAR(255) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Guarda só o hash SHA-256 do refresh token: um vazamento do banco não entrega tokens válidos
CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS refresh_tokens_user_id_idx ON refresh_tokens (user_id);

-- Gabarito dos casos: o usuário investigator não tem acesso a este schema
CREATE SCHEMA IF NOT EXISTS system_schema;

CREATE TABLE IF NOT EXISTS system_schema.case_solutions (
    case_id             TEXT PRIMARY KEY,
    expected_culprit_id INTEGER NOT NULL
);
