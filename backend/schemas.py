"""Schemas Pydantic v2: validam a entrada e formatam a saída da API.

Os valores permitidos de `perfil` e `status_conta` repetem os CHECK do banco,
assim um valor inválido volta como erro 422 legível em vez de erro 500.
"""
from datetime import datetime
from typing import Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Perfil = Literal["Solicitante", "Administrador"]
StatusConta = Literal["Ativo", "Bloqueado_por_Atraso", "Inativo"]


class UsuarioBase(BaseModel):
    nome_completo: str = Field(min_length=3, max_length=150)
    email: EmailStr = Field(max_length=150)
    perfil: Perfil = "Solicitante"
    identificacao_institucional: str = Field(min_length=1, max_length=30)
    status_conta: StatusConta = "Ativo"


class UsuarioCreate(UsuarioBase):
    """Corpo do POST /usuarios."""


class UsuarioUpdate(BaseModel):
    """Corpo do PUT /usuarios/{id}: todos os campos opcionais (atualização parcial)."""

    nome_completo: Optional[str] = Field(default=None, min_length=3, max_length=150)
    email: Optional[EmailStr] = Field(default=None, max_length=150)
    perfil: Optional[Perfil] = None
    identificacao_institucional: Optional[str] = Field(default=None, min_length=1, max_length=30)
    status_conta: Optional[StatusConta] = None


class UsuarioResponse(BaseModel):
    """Formato devolvido pela API (lido direto do objeto ORM)."""

    model_config = ConfigDict(from_attributes=True)

    id_usuario: UUID
    nome_completo: str
    email: str
    perfil: str
    identificacao_institucional: str
    status_conta: str
    criado_em: Optional[datetime] = None
