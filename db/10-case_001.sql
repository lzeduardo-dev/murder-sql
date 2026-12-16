-- Caso de EXEMPLO: o roubo do Museu da Cidade (troque pelos casos reais do jogo)
-- Solução: quem estava no museu sem álibi confirmado e deixou a digital na vitrine
CREATE SCHEMA IF NOT EXISTS case_001;

CREATE TABLE case_001.suspeitos (
    id        INTEGER PRIMARY KEY,
    nome      TEXT NOT NULL,
    profissao TEXT NOT NULL
);

CREATE TABLE case_001.alibis (
    suspeito_id INTEGER NOT NULL REFERENCES case_001.suspeitos (id),
    local       TEXT NOT NULL,
    confirmado  BOOLEAN NOT NULL
);

CREATE TABLE case_001.evidencias (
    id          INTEGER PRIMARY KEY,
    descricao   TEXT NOT NULL,
    suspeito_id INTEGER REFERENCES case_001.suspeitos (id)
);

INSERT INTO case_001.suspeitos (id, nome, profissao) VALUES
    (10001, 'Helena Prado', 'Curadora'),
    (10002, 'Marcos Lima', 'Segurança'),
    (10003, 'Rita Souza', 'Faxineira'),
    (10004, 'Otávio Reis', 'Colecionador');

INSERT INTO case_001.alibis (suspeito_id, local, confirmado) VALUES
    (10001, 'Museu', false),
    (10002, 'Museu', true),
    (10003, 'Casa', true),
    (10004, 'Museu', false);

INSERT INTO case_001.evidencias (id, descricao, suspeito_id) VALUES
    (1, 'Digital na vitrine', 10001),
    (2, 'Pegada na entrada lateral', NULL),
    (3, 'Ingresso do dia do roubo', 10004);

INSERT INTO system_schema.case_solutions (case_id, expected_culprit_id) VALUES ('case_001', 10001);
