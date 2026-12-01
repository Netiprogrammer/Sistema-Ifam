import React, { useState, useEffect, useCallback, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, SafeAreaView, StatusBar, FlatList, Modal, ScrollView, Platform, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { listarUsuarios, criarUsuario, atualizarUsuario, inativarUsuario } from '../services/api';

const COLORS = {
  greenIF: '#2F9E41',
  redAccent: '#CD191E',
  warningYellow: '#FFC107',
  black: '#000000',
  white: '#FFFFFF',
  neutralFundo: '#F5F5F5',
  neutralBorda: '#E0E0E0',
  neutralTexto: '#757575',
};

// --- Mensagens compatíveis com Web (window.alert/confirm) e Mobile (Alert.alert) ---
const mostrarMensagem = (titulo, mensagem) => {
  if (Platform.OS === 'web') {
    window.alert(`${titulo}\n\n${mensagem}`);
  } else {
    Alert.alert(titulo, mensagem);
  }
};

const confirmarAcao = (titulo, mensagem, textoConfirmar, onConfirmar) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${titulo}\n\n${mensagem}`)) onConfirmar();
  } else {
    Alert.alert(titulo, mensagem, [
      { text: 'Cancelar', style: 'cancel' },
      { text: textoConfirmar, onPress: onConfirmar, style: 'destructive' },
    ]);
  }
};

export default function CrudUsuariosScreen({ onBackToMenu }) {

  // Dados vindos da API (GET /usuarios)
  const [usuarios, setUsuarios] = useState([]);
  const [carregando, setCarregando] = useState(true);   // carregamento inicial
  const [atualizando, setAtualizando] = useState(false); // "puxar para atualizar"
  const [salvando, setSalvando] = useState(false);       // POST/PUT em andamento
  const [erroCarregamento, setErroCarregamento] = useState(null);

  // --- ESTADOS DE PESQUISA E FILTRO ---
  const [busca, setBusca] = useState('');
  const [filtroPerfil, setFiltroPerfil] = useState('Todos'); // 'Todos', 'Administrador' ou 'Solicitante'
  
  // Controle do Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  // Estados do Formulário
  const [idAtual, setIdAtual] = useState(null);
  const [nomeCompleto, setNomeCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [identificacao, setIdentificacao] = useState('');
  const [perfil, setPerfil] = useState('Solicitante');
  const [statusConta, setStatusConta] = useState('Ativo');

  const opcoesPerfil = ['Solicitante', 'Administrador'];
  const opcoesStatus = ['Ativo', 'Bloqueado_por_Atraso', 'Inativo'];

  // --- CARREGAMENTO DA API (filtros aplicados no back-end) ---
  const filtrosRef = useRef({ busca, filtroPerfil });
  filtrosRef.current = { busca, filtroPerfil };

  const carregarUsuarios = useCallback(async ({ puxou = false } = {}) => {
    if (puxou) setAtualizando(true);
    try {
      const { busca: b, filtroPerfil: p } = filtrosRef.current;
      const dados = await listarUsuarios({ busca: b, perfil: p });
      setUsuarios(dados);
      setErroCarregamento(null);
    } catch (erro) {
      setErroCarregamento(erro.message);
      if (puxou) mostrarMensagem('Erro ao carregar', erro.message);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  // Recarrega ao abrir a tela e sempre que a busca/filtro mudar (com pequeno atraso ao digitar)
  useEffect(() => {
    const timer = setTimeout(() => carregarUsuarios(), busca ? 350 : 0);
    return () => clearTimeout(timer);
  }, [busca, filtroPerfil, carregarUsuarios]);

  const usuariosFiltrados = usuarios;

  const handleOpenCreate = () => {
    setIsEditing(false);
    setIdAtual(null);
    setNomeCompleto('');
    setEmail('');
    setIdentificacao('');
    setPerfil('Solicitante');
    setStatusConta('Ativo');
    setModalVisible(true);
  };

  const handleOpenEdit = (usuario) => {
    setIsEditing(true);
    setIdAtual(usuario.id_usuario);
    setNomeCompleto(usuario.nome_completo);
    setEmail(usuario.email);
    setIdentificacao(usuario.identificacao_institucional);
    setPerfil(usuario.perfil);
    setStatusConta(usuario.status_conta);
    setModalVisible(true);
  };

  // POST /usuarios (novo) ou PUT /usuarios/{id} (edição)
  const handleSave = async () => {
    if (!nomeCompleto.trim() || !email.trim() || !identificacao.trim()) {
      mostrarMensagem('Campos obrigatórios', 'Por favor, preencha nome, e-mail e SIAPE/Matrícula.');
      return;
    }

    const payload = {
      nome_completo: nomeCompleto.trim(),
      email: email.trim(),
      perfil: perfil,
      identificacao_institucional: identificacao.trim(),
      status_conta: statusConta,
    };

    setSalvando(true);
    try {
      if (isEditing) {
        await atualizarUsuario(idAtual, payload);
      } else {
        await criarUsuario(payload);
      }
      setModalVisible(false);
      await carregarUsuarios();
      mostrarMensagem('Sucesso', isEditing ? 'Usuário atualizado com sucesso!' : 'Novo usuário cadastrado com sucesso!');
    } catch (erro) {
      mostrarMensagem('Não foi possível salvar', erro.message);
    } finally {
      setSalvando(false);
    }
  };

  // DELETE /usuarios/{id} -> soft delete (status_conta = 'Inativo')
  const handleDelete = (usuario) => {
    if (usuario.status_conta === 'Inativo') {
      mostrarMensagem('Usuário já inativo', `${usuario.nome_completo} já está inativo. Use "Editar" para reativar.`);
      return;
    }
    confirmarAcao(
      'Inativar Usuário',
      `Deseja inativar ${usuario.nome_completo}? O histórico será mantido e a conta poderá ser reativada pela edição.`,
      'Inativar',
      async () => {
        try {
          await inativarUsuario(usuario.id_usuario);
          await carregarUsuarios();
        } catch (erro) {
          mostrarMensagem('Não foi possível inativar', erro.message);
        }
      }
    );
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Ativo': return COLORS.greenIF;
      case 'Bloqueado_por_Atraso': return COLORS.warningYellow;
      case 'Inativo': return COLORS.redAccent;
      default: return COLORS.neutralTexto;
    }
  };

  const SelectorChips = ({ options, selectedValue, onSelect }) => (
    <View style={styles.chipContainer}>
      {options.map((option) => (
        <TouchableOpacity key={option} style={[styles.chip, selectedValue === option && styles.chipSelected]} onPress={() => onSelect(option)}>
          <Text style={[styles.chipText, selectedValue === option && styles.chipTextSelected]}>{option.replace(/_/g, ' ')}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.neutralFundo} />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={onBackToMenu} style={styles.backButton}>
          <Text style={styles.backButtonText}>◀ Menu Principal</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Gestão de Usuários</Text>
      </View>

      {/* --- BARRA DE PESQUISA E FILTROS --- */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Pesquisar nome, SIAPE ou Matrícula..."
            value={busca}
            onChangeText={setBusca}
          />
        </View>

        <View style={styles.roleFilters}>
          {['Todos', 'Administrador', 'Solicitante'].map((role) => (
            <TouchableOpacity 
              key={role} 
              style={[styles.roleChip, filtroPerfil === role && styles.roleChipActive]} 
              onPress={() => setFiltroPerfil(role)}
            >
              <Text style={[styles.roleChipText, filtroPerfil === role && styles.roleChipTextActive]}>{role}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* --- LISTA DE USUÁRIOS (VINDA DA API) --- */}
      {carregando ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={COLORS.greenIF} />
          <Text style={styles.loadingText}>Carregando usuários...</Text>
        </View>
      ) : (
      <FlatList
        data={usuariosFiltrados}
        keyExtractor={(item) => String(item.id_usuario)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => carregarUsuarios({ puxou: true })}
            colors={[COLORS.greenIF]}
            tintColor={COLORS.greenIF}
          />
        }
        ListEmptyComponent={
          erroCarregamento ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {erroCarregamento}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => { setCarregando(true); carregarUsuarios(); }}>
                <Text style={styles.retryButtonText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.emptyText}>Nenhum usuário encontrado.</Text>
          )
        }
        renderItem={({ item }) => (
          <View style={[styles.card, Platform.OS === 'ios' ? styles.cardShadowIOS : styles.cardShadowAndroid]}>
            <View style={styles.cardHeader}>
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{item.nome_completo}</Text>
                <Text style={styles.userRole}>{item.perfil}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: getStatusColor(item.status_conta) }]}>
                <Text style={[styles.badgeText, item.status_conta === 'Bloqueado_por_Atraso' && { color: COLORS.black }]}>
                  {item.status_conta === 'Bloqueado_por_Atraso' ? 'Bloqueado' : item.status_conta}
                </Text>
              </View>
            </View>

            <View style={styles.cardBody}>
              <Text style={styles.userDetail}>📧 {item.email}</Text>
              <Text style={styles.userDetail}>🆔 SIAPE/Matrícula: {item.identificacao_institucional}</Text>
            </View>

            <View style={styles.cardActions}>
              <TouchableOpacity style={styles.editButton} onPress={() => handleOpenEdit(item)}>
                <Text style={styles.editButtonText}>✏️ Editar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteButton} onPress={() => handleDelete(item)}>
                <Text style={styles.deleteButtonText}>🗑️ Inativar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
      )}

      <TouchableOpacity style={styles.fab} onPress={handleOpenCreate} activeOpacity={0.8}>
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>

      {/* --- MODAL DO FORMULÁRIO --- */}
      <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{isEditing ? 'Editar Usuário' : 'Novo Usuário'}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.closeIcon}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nome Completo</Text>
                <TextInput style={styles.input} placeholder="Ex: Carlos Bento" value={nomeCompleto} onChangeText={setNomeCompleto} />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>E-mail Institucional</Text>
                <TextInput style={styles.input} placeholder="Ex: carlos@ifam.edu.br" keyboardType="email-address" value={email} onChangeText={setEmail} autoCapitalize="none" />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Matrícula / SIAPE</Text>
                <TextInput style={styles.input} placeholder="Ex: 123456" keyboardType="numeric" value={identificacao} onChangeText={setIdentificacao} />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Perfil de Acesso</Text>
                <SelectorChips options={opcoesPerfil} selectedValue={perfil} onSelect={setPerfil} />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Status da Conta</Text>
                <SelectorChips options={opcoesStatus} selectedValue={statusConta} onSelect={setStatusConta} />
              </View>

              <TouchableOpacity style={[styles.saveButton, salvando && { opacity: 0.7 }]} onPress={handleSave} disabled={salvando}>
                {salvando ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.saveButtonText}>Salvar Usuário</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.neutralFundo },
  
  header: { paddingHorizontal: 20, paddingVertical: 16, backgroundColor: COLORS.neutralFundo },
  backButton: { marginBottom: 8 },
  backButtonText: { color: COLORS.greenIF, fontSize: 14, fontWeight: '600' },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: COLORS.black },

  // Estilos da Pesquisa e Filtros
  searchSection: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: COLORS.neutralBorda },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 8, borderWidth: 1, borderColor: COLORS.neutralBorda, paddingHorizontal: 12, marginBottom: 12 },
  searchIcon: { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: COLORS.black },
  
  roleFilters: { flexDirection: 'row', gap: 8 },
  roleChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.neutralBorda },
  roleChipActive: { backgroundColor: COLORS.greenIF, borderColor: COLORS.greenIF },
  roleChipText: { fontSize: 13, color: COLORS.neutralTexto, fontWeight: '500' },
  roleChipTextActive: { color: COLORS.white, fontWeight: 'bold' },
  emptyText: { textAlign: 'center', marginTop: 30, color: COLORS.neutralTexto, fontSize: 16 },

  // Estados de carregamento e erro de rede
  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: COLORS.neutralTexto, fontSize: 14 },
  errorBox: { alignItems: 'center', marginTop: 30, paddingHorizontal: 10 },
  errorText: { textAlign: 'center', color: COLORS.redAccent, fontSize: 14, marginBottom: 16 },
  retryButton: { backgroundColor: COLORS.greenIF, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  retryButtonText: { color: COLORS.white, fontWeight: 'bold' },

  listContent: { paddingHorizontal: 20, paddingVertical: 24, paddingBottom: 100 }, 
  
  card: { backgroundColor: COLORS.white, borderRadius: 8, borderWidth: 1, borderColor: COLORS.neutralBorda, marginBottom: 16, padding: 16 },
  cardShadowIOS: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4 },
  cardShadowAndroid: { elevation: 2 },
  
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.neutralFundo, paddingBottom: 8 },
  userInfo: { flex: 1 },
  userName: { fontSize: 18, fontWeight: 'bold', color: COLORS.black },
  userRole: { fontSize: 12, color: COLORS.neutralTexto, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 11, fontWeight: 'bold', color: COLORS.white },
  
  cardBody: { marginBottom: 16 },
  userDetail: { fontSize: 14, color: COLORS.black, marginBottom: 4 },
  
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', borderTopWidth: 1, borderTopColor: COLORS.neutralBorda, paddingTop: 12 },
  editButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6, backgroundColor: COLORS.neutralFundo, marginRight: 8, borderWidth: 1, borderColor: COLORS.neutralBorda },
  editButtonText: { color: COLORS.black, fontWeight: '600', fontSize: 14 },
  deleteButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6, backgroundColor: '#FFF0F0', borderWidth: 1, borderColor: '#FFD6D6' },
  deleteButtonText: { color: COLORS.redAccent, fontWeight: '600', fontSize: 14 },

  fab: { position: 'absolute', bottom: 24, right: 24, width: 60, height: 60, borderRadius: 30, backgroundColor: COLORS.greenIF, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 6 },
  fabIcon: { fontSize: 32, color: COLORS.white, fontWeight: 'bold', lineHeight: 34 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: COLORS.neutralBorda },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.black },
  closeIcon: { fontSize: 20, color: COLORS.neutralTexto, fontWeight: 'bold' },
  
  modalBody: { padding: 20, paddingBottom: 40 },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.black, marginBottom: 8 },
  input: { backgroundColor: COLORS.neutralFundo, borderWidth: 1, borderColor: COLORS.neutralBorda, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: COLORS.black },
  
  chipContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: COLORS.neutralFundo, borderWidth: 1, borderColor: COLORS.neutralBorda, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginRight: 8, marginBottom: 8 },
  chipSelected: { backgroundColor: COLORS.black, borderColor: COLORS.black },
  chipText: { fontSize: 13, color: COLORS.neutralTexto, fontWeight: '500' },
  chipTextSelected: { color: COLORS.white, fontWeight: 'bold' },

  saveButton: { backgroundColor: COLORS.greenIF, paddingVertical: 16, borderRadius: 8, alignItems: 'center', marginTop: 12 },
  saveButtonText: { color: COLORS.white, fontSize: 16, fontWeight: 'bold' },
});
