"""Modelo ORM espelhando exatamente a tabela `usuarios` de database/schema.sql.

A tabela é criada pelo schema.sql (não pelo SQLAlchemy). Os defaults ficam no
banco (server_default), então o Postgres continua sendo a fonte da verdade.
"""
import uuid
from datetime import datetime

from sqlalchemy import DateTime, String, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    id_usuario: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    nome_completo: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(150), nullable=False)
    perfil: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'Solicitante'")
    )
    identificacao_institucional: Mapped[str] = mapped_column(String(30), nullable=False)
    status_conta: Mapped[str] = mapped_column(
        String(30), nullable=False, server_default=text("'Ativo'")
    )
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("NOW()")
    )
