import React from 'react';
import CrudUsuariosScreen from './src/screens/crud_usuarios_screen';

// Equipe 3 - RF-CORE05: o app abre direto na tela de Gestão de Usuários.
// Na integração com as outras equipes, "onBackToMenu" passa a voltar para o menu principal.
export default function App() {
  return <CrudUsuariosScreen onBackToMenu={() => {}} />;
}
