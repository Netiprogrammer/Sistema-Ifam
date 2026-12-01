"""API REST do Sistema IFAM - RF-CORE05 (Gestão de Contas de Usuários).

Rodar (dentro da pasta backend, com o venv ativo):
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload

Documentação interativa (Swagger): http://localhost:8000/docs
"""
from typing import List, Optional
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from database import get_db
from models import Usuario
from schemas import UsuarioCreate, UsuarioResponse, UsuarioUpdate

app = FastAPI(
    title="Sistema IFAM - API de Usuários",
    description="RF-CORE05: CRUD de usuários com inativação lógica (soft delete).",
    version="1.0.0",
)

# Libera o app (Expo Web, Expo Go no celular) a chamar a API de qualquer origem
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ----------------------------------------------------------------------
# Funções auxiliares
# ----------------------------------------------------------------------
def buscar_ou_404(db: Session, id_usuario: UUID) -> Usuario:
    usuario = db.get(Usuario, id_usuario)
    if usuario is None:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    return usuario


def verificar_duplicidade(
    db: Session,
    email: Optional[str],
    identificacao: Optional[str],
    ignorar_id: Optional[UUID] = None,
) -> None:
    """Lança 409 se já existir OUTRO usuário com o mesmo e-mail ou SIAPE/Matrícula."""
    if email:
        stmt = select(Usuario).where(func.lower(Usuario.email) == email.lower())
        if ignorar_id:
            stmt = stmt.where(Usuario.id_usuario != ignorar_id)
        if db.scalars(stmt).first():
            raise HTTPException(status_code=409, detail="Já existe um usuário com este e-mail.")

    if identificacao:
        stmt = select(Usuario).where(Usuario.identificacao_institucional == identificacao)
        if ignorar_id:
            stmt = stmt.where(Usuario.id_usuario != ignorar_id)
        if db.scalars(stmt).first():
            raise HTTPException(
                status_code=409, detail="Já existe um usuário com este SIAPE/Matrícula."
            )


def salvar(db: Session, usuario: Usuario) -> Usuario:
    """Faz commit e transforma erros do banco em respostas HTTP legíveis."""
    try:
        db.commit()
    except IntegrityError as erro:
        db.rollback()
        # Ex.: CHECK ou NOT NULL violado (útil depois de um ALTER TABLE ao vivo)
        raise HTTPException(status_code=400, detail=f"Dados recusados pelo banco: {erro.orig}")
    except SQLAlchemyError as erro:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Erro no banco de dados: {erro}")
    db.refresh(usuario)
    return usuario


# ----------------------------------------------------------------------
# Rotas
# ----------------------------------------------------------------------
@app.get("/", tags=["Status"])
def status_api(db: Session = Depends(get_db)):
    """Verifica se a API está no ar e se o banco responde."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "banco": "conectado"}


@app.get("/usuarios", response_model=List[UsuarioResponse], tags=["Usuários"])
def listar_usuarios(
    busca: Optional[str] = Query(None, description="Trecho do nome ou do SIAPE/Matrícula"),
    perfil: Optional[str] = Query(None, description="Solicitante, Administrador ou Todos"),
    status_conta: Optional[str] = Query(None, description="Ativo, Bloqueado_por_Atraso ou Inativo"),
    db: Session = Depends(get_db),
):
    stmt = select(Usuario)

    if busca and busca.strip():
        termo = f"%{busca.strip()}%"
        stmt = stmt.where(
            or_(
                Usuario.nome_completo.ilike(termo),
                Usuario.identificacao_institucional.ilike(termo),
            )
        )
    if perfil and perfil != "Todos":
        stmt = stmt.where(Usuario.perfil == perfil)
    if status_conta:
        stmt = stmt.where(Usuario.status_conta == status_conta)

    stmt = stmt.order_by(Usuario.nome_completo)
    return db.scalars(stmt).all()


@app.get("/usuarios/{id_usuario}", response_model=UsuarioResponse, tags=["Usuários"])
def obter_usuario(id_usuario: UUID, db: Session = Depends(get_db)):
    return buscar_ou_404(db, id_usuario)


@app.post(
    "/usuarios",
    response_model=UsuarioResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Usuários"],
)
def criar_usuario(dados: UsuarioCreate, db: Session = Depends(get_db)):
    payload = dados.model_dump()
    payload["nome_completo"] = payload["nome_completo"].strip()
    payload["email"] = payload["email"].strip().lower()
    payload["identificacao_institucional"] = payload["identificacao_institucional"].strip()

    verificar_duplicidade(db, payload["email"], payload["identificacao_institucional"])

    usuario = Usuario(**payload)
    db.add(usuario)
    return salvar(db, usuario)


@app.put("/usuarios/{id_usuario}", response_model=UsuarioResponse, tags=["Usuários"])
def atualizar_usuario(id_usuario: UUID, dados: UsuarioUpdate, db: Session = Depends(get_db)):
    usuario = buscar_ou_404(db, id_usuario)

    # exclude_unset=True: só altera os campos que vieram no corpo da requisição
    alteracoes = dados.model_dump(exclude_unset=True)
    if "email" in alteracoes and alteracoes["email"]:
        alteracoes["email"] = alteracoes["email"].strip().lower()
    if "identificacao_institucional" in alteracoes and alteracoes["identificacao_institucional"]:
        alteracoes["identificacao_institucional"] = alteracoes["identificacao_institucional"].strip()

    verificar_duplicidade(
        db,
        alteracoes.get("email"),
        alteracoes.get("identificacao_institucional"),
        ignorar_id=id_usuario,
    )

    for campo, valor in alteracoes.items():
        if valor is not None:
            setattr(usuario, campo, valor)

    return salvar(db, usuario)


@app.delete("/usuarios/{id_usuario}", response_model=UsuarioResponse, tags=["Usuários"])
def inativar_usuario(id_usuario: UUID, db: Session = Depends(get_db)):
    """Soft delete: não apaga a linha, apenas muda status_conta para 'Inativo'."""
    usuario = buscar_ou_404(db, id_usuario)
    usuario.status_conta = "Inativo"
    return salvar(db, usuario)
