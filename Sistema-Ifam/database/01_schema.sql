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