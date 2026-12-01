import { Platform } from 'react-native';

// =====================================================================
// >>> TROQUE AQUI PELO IP DO PC QUE ESTÁ RODANDO O BACK-END <<<
// Windows: rode "ipconfig" e copie o "Endereço IPv4" (ex.: 192.168.0.15)
// O celular (Expo Go) e o PC precisam estar na MESMA rede Wi-Fi.
// =====================================================================
export const IP_LOCAL = '192.168.0.15';
export const PORTA_API = 8000;

// No navegador (Expo Web) a API está na própria máquina; no celular usa o IP da rede
export const API_URL =
  Platform.OS === 'web' ? `http://localhost:${PORTA_API}` : `http://${IP_LOCAL}:${PORTA_API}`;

const TIMEOUT_MS = 8000;

// Faz a requisição e devolve o JSON; em caso de erro lança uma mensagem legível
async function request(caminho, { method = 'GET', body } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (erro) {
    throw new Error(
      `Não foi possível conectar à API em ${API_URL}.\n` +
        'Verifique se o back-end está rodando (uvicorn) e se o IP_LOCAL em src/services/api.js está correto.'
    );
  } finally {
    clearTimeout(timer);
  }

  const texto = await resposta.text();
  let dados = null;
  try {
    dados = texto ? JSON.parse(texto) : null;
  } catch (_) {
    dados = texto;
  }

  if (!resposta.ok) {
    throw new Error(extrairMensagemErro(dados, resposta.status));
  }
  return dados;
}

// O FastAPI devolve { detail: "texto" } ou { detail: [ {loc, msg}, ... ] } (erro 422)
function extrairMensagemErro(dados, status) {
  const detail = dados && dados.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((e) => {
        const campo = Array.isArray(e.loc) ? e.loc[e.loc.length - 1] : 'campo';
        return `• ${campo}: ${e.msg}`;
      })
      .join('\n');
  }
  return `Erro ${status} ao comunicar com a API.`;
}

// ------------------------- USUÁRIOS (RF-CORE05) -------------------------
export function listarUsuarios({ busca, perfil } = {}) {
  const params = [];
  if (busca && busca.trim()) params.push(`busca=${encodeURIComponent(busca.trim())}`);
  if (perfil && perfil !== 'Todos') params.push(`perfil=${encodeURIComponent(perfil)}`);
  const query = params.length ? `?${params.join('&')}` : '';
  return request(`/usuarios${query}`);
}

export function criarUsuario(dados) {
  return request('/usuarios', { method: 'POST', body: dados });
}

export function atualizarUsuario(idUsuario, dados) {
  return request(`/usuarios/${idUsuario}`, { method: 'PUT', body: dados });
}

export function inativarUsuario(idUsuario) {
  return request(`/usuarios/${idUsuario}`, { method: 'DELETE' });
}
