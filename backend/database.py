"""Conexão com o PostgreSQL via SQLAlchemy.

A URL do banco vem da variável DATABASE_URL, lida do arquivo backend/.env.
"""
import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# Carrega o .env que fica na mesma pasta deste arquivo (funciona de qualquer diretório)
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL não definida. Copie backend/.env.example para backend/.env e ajuste a senha."
    )

# Força o driver psycopg2 (versões novas do SQLAlchemy usam o psycopg 3 por padrão
# para URLs "postgresql://", e ele não está no requirements.txt)
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg2://", 1)
elif DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg2://", 1)

# pool_pre_ping evita erro de conexão "morta" se o Postgres reiniciar durante a apresentação
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    """Dependência do FastAPI: abre uma sessão por requisição e fecha ao final."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
