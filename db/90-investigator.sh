#!/bin/sh
# Cria o usuário somente leitura que executa o SQL dos jogadores.
# Ele só lê os schemas dos casos (case_*): não enxerga users, refresh_tokens nem o gabarito.
# Roda depois dos .sql (ordem alfabética do /docker-entrypoint-initdb.d).
set -e

: "${DB_INVESTIGATOR_USER:?defina DB_INVESTIGATOR_USER}"
: "${DB_INVESTIGATOR_PASSWORD:?defina DB_INVESTIGATOR_PASSWORD}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v role="$DB_INVESTIGATOR_USER" -v password="$DB_INVESTIGATOR_PASSWORD" <<'SQL'
CREATE ROLE :"role" LOGIN PASSWORD :'password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;

-- Valem mesmo que a aplicação esqueça de configurar a conexão
ALTER ROLE :"role" SET default_transaction_read_only = on;
ALTER ROLE :"role" SET statement_timeout = '5s';

SELECT format('GRANT USAGE ON SCHEMA %I TO %I', nspname, :'role'),
       format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO %I', nspname, :'role')
FROM pg_namespace
WHERE nspname LIKE 'case\_%'
\gexec
SQL
