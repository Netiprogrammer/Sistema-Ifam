-- =====================================================================
-- Sistema IFAM - RF-CORE05: Gestão de Contas de Usuários
-- Banco: PostgreSQL (testado na versão 16)
-- Execute com:  psql -U postgres -d ifam_db -f database/schema.sql
-- O script pode ser executado mais de uma vez sem duplicar dados.
-- =====================================================================

-- Necessária para a função gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nome_completo VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL,
    perfil VARCHAR(20) NOT NULL DEFAULT 'Solicitante'
        CHECK (perfil IN ('Solicitante', 'Administrador')),
    identificacao_institucional VARCHAR(30) NOT NULL,
    status_conta VARCHAR(30) NOT NULL DEFAULT 'Ativo'
        CHECK (status_conta IN ('Ativo', 'Bloqueado_por_Atraso', 'Inativo')),
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- Dados iniciais para demonstração (só insere se o e-mail ainda não existir)
-- ---------------------------------------------------------------------
INSERT INTO usuarios (nome_completo, email, perfil, identificacao_institucional, status_conta)
SELECT v.nome_completo, v.email, v.perfil, v.identificacao_institucional, v.status_conta
FROM (VALUES
    ('Carlos Bento',  'carlos.bento@ifam.edu.br',  'Solicitante',   '123456', 'Ativo'),
    ('Ana Silva',     'ana.silva@ifam.edu.br',     'Administrador', '987654', 'Ativo'),
    ('Marcos Souza',  'marcos.souza@ifam.edu.br',  'Solicitante',   '112233', 'Bloqueado_por_Atraso')
) AS v(nome_completo, email, perfil, identificacao_institucional, status_conta)
WHERE NOT EXISTS (SELECT 1 FROM usuarios u WHERE u.email = v.email);

-- Conferência rápida
SELECT id_usuario, nome_completo, perfil, status_conta FROM usuarios ORDER BY nome_completo;
