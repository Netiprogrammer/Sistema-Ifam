# Sistema IFAM — RF-CORE05: Gestão de Contas de Usuários

**Equipe 3:** João Neto e João Lucas · **Perfil:** Administrador

CRUD de usuários e gerenciamento de status de conta (`Ativo`, `Bloqueado_por_Atraso`, `Inativo`),
integrado de ponta a ponta: app Expo → API FastAPI → PostgreSQL.

## 1. Arquitetura

```
┌──────────────────────────┐   HTTP/JSON    ┌──────────────────────┐   SQL    ┌──────────────┐
│  frontend/ (Expo / RN)   │ ─────────────▶ │  backend/ (FastAPI)  │ ───────▶ │  PostgreSQL  │
│  Web, Android, iOS       │ ◀───────────── │  SQLAlchemy+psycopg2 │ ◀─────── │  ifam_db     │
└──────────────────────────┘   porta 8000   └──────────────────────┘  5432    └──────────────┘
```

```
Sistema-Ifam/
├── database/schema.sql            # Tabela usuarios + 3 usuários de demonstração
├── backend/
│   ├── main.py                    # Rotas da API (CRUD /usuarios)
│   ├── database.py                # Conexão (lê DATABASE_URL do .env)
│   ├── models.py                  # Modelo ORM da tabela usuarios
│   ├── schemas.py                 # Validação Pydantic (entrada/saída)
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── App.js                     # Abre direto na tela de Gestão de Usuários
│   ├── src/services/api.js        # URL da API + funções fetch  (⚠ IP_LOCAL aqui)
│   └── src/screens/crud_usuarios_screen.js
```

| Rota | O que faz |
|---|---|
| `GET /usuarios?busca=&perfil=` | Lista usuários (busca por nome ou SIAPE/Matrícula, filtro por perfil) |
| `GET /usuarios/{id}` | Detalhe de um usuário |
| `POST /usuarios` | Cria (201). E-mail ou SIAPE/Matrícula repetido → **409** |
| `PUT /usuarios/{id}` | Atualização parcial (só os campos enviados) |
| `DELETE /usuarios/{id}` | **Soft delete**: muda `status_conta` para `Inativo` (não apaga a linha) |

Documentação interativa (Swagger): **http://localhost:8000/docs**

## 2. Instalação e execução

Pré-requisitos: **PostgreSQL**, **Python 3.10+**, **Node.js 20+** e o app **Expo Go** no celular (opcional).

### 2.1 Banco de dados
```bash
psql -U postgres -c "CREATE DATABASE ifam_db;"
psql -U postgres -d ifam_db -f database/schema.sql
```
> Pode rodar o `schema.sql` mais de uma vez: ele não duplica a tabela nem os usuários de exemplo.
> No pgAdmin: crie o banco `ifam_db`, abra o Query Tool, cole o conteúdo de `schema.sql` e execute.

### 2.2 Back-end (terminal 1)
```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows (PowerShell/CMD)
# source venv/bin/activate       # Linux/macOS
pip install -r requirements.txt
copy .env.example .env           # Windows  (Linux/macOS: cp .env.example .env)
```
Abra `backend/.env` e troque `SUA_SENHA` pela senha do seu PostgreSQL. Depois:
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
Teste em http://localhost:8000 → deve aparecer `{"status":"ok","banco":"conectado"}`.

> PowerShell bloqueou o `activate`? Rode uma vez: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

### 2.3 Front-end (terminal 2)
```bash
cd frontend
npm install
npx expo start
```
- **Navegador:** tecle `w` (usa `http://localhost:8000` automaticamente).
- **Celular (Expo Go):** em `frontend/src/services/api.js`, troque `IP_LOCAL` pelo IPv4 do PC
  (`ipconfig` no Windows) e escaneie o QR Code. PC e celular na **mesma rede Wi-Fi**.
  Se não conectar, libere a porta 8000 no Firewall do Windows (ou use o navegador).

## 3. Roteiro da demonstração ao vivo

O app abre direto na tela **Gestão de Usuários**. Deixe o pgAdmin/psql aberto ao lado para mostrar o banco mudando.

| # | Ação no app | Mostrar no banco |
|---|---|---|
| 1 | **Read:** a lista carrega os 3 usuários do `schema.sql`. Puxe a lista para baixo para recarregar. | `SELECT * FROM usuarios;` |
| 2 | **Busca/filtro:** digite `112233` ou clique em *Administrador* (o filtro roda na API). | — |
| 3 | **Create:** botão **+**, preencha e salve. | Nova linha com UUID e `criado_em` gerados pelo banco |
| 4 | **Validação:** tente cadastrar de novo com o mesmo e-mail → mensagem de duplicidade (409). | Nada foi inserido |
| 5 | **Update:** **Editar** → mude o perfil para *Administrador* e o status para *Bloqueado por Atraso*. | Linha atualizada |
| 6 | **Inativação:** **Inativar** → confirmar. O card fica com o selo vermelho *Inativo*. | A linha continua lá, com `status_conta = 'Inativo'` |
| 7 | **Reativar:** **Editar** → status *Ativo* → salvar. | Histórico preservado |

## 4. ALTER TABLE ao vivo em 3 passos (ex.: coluna `telefone`)

Com o `uvicorn --reload` rodando, a API reinicia sozinha a cada arquivo salvo. Os dados existentes não são perdidos.

**Passo 1 — Banco (psql/pgAdmin):**
```sql
ALTER TABLE usuarios ADD COLUMN telefone VARCHAR(20);
```

**Passo 2 — `backend/models.py`** (na classe `Usuario`, antes de `criado_em`):
```python
    telefone: Mapped[str | None] = mapped_column(String(20), nullable=True)
```

**Passo 3 — `backend/schemas.py`** (uma linha em cada classe):
```python
# em UsuarioBase e em UsuarioUpdate:
    telefone: Optional[str] = Field(default=None, max_length=20)
# em UsuarioResponse:
    telefone: Optional[str] = None
```

Pronto: abra http://localhost:8000/docs, faça um `PUT /usuarios/{id}` com `{"telefone": "(92) 99999-0000"}`
e mostre no banco. (Até o passo 2 a API continua funcionando normalmente, só ignorando a coluna nova.)

**Opcional — mostrar no app** (`frontend/src/screens/crud_usuarios_screen.js`): criar
`const [telefone, setTelefone] = useState('')`, preencher em `handleOpenCreate`/`handleOpenEdit`, adicionar
`telefone` ao `payload` de `handleSave`, copiar um bloco `inputGroup` do formulário e uma linha
`<Text style={styles.userDetail}>📞 {item.telefone}</Text>` no card.

**Cuidados com outros tipos de ALTER:**
- `NOT NULL` em coluna nova precisa de `DEFAULT` (senão falha porque já existem linhas):
  `ALTER TABLE usuarios ADD COLUMN ramal VARCHAR(10) NOT NULL DEFAULT '0000';`
- Renomear coluna (`ALTER TABLE usuarios RENAME COLUMN email TO email_institucional;`) exige trocar o nome
  no `models.py`, `schemas.py` **e** no front-end — evite durante a apresentação.
- Novo valor permitido em CHECK:
  ```sql
  ALTER TABLE usuarios DROP CONSTRAINT usuarios_perfil_check;
  ALTER TABLE usuarios ADD CONSTRAINT usuarios_perfil_check CHECK (perfil IN ('Solicitante','Administrador','Tecnico'));
  ```
  e incluir `"Tecnico"` no `Literal` de `Perfil` em `schemas.py` (e em `opcoesPerfil` na tela).

## 5. Integração com as outras equipes

O botão "◀ Menu Principal" da tela recebe a função `onBackToMenu`. Quando o app geral for montado,
basta importar `CrudUsuariosScreen` e passar a função que volta ao menu da outra equipe.
A API e a tabela `usuarios` podem ser reaproveitadas pelo login (RF-CORE01) e pelos demais módulos.
