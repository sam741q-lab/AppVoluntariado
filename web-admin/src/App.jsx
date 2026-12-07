import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  LayoutDashboard,
  FolderKanban,
  Users,
  Plus,
  Search,
  Calendar,
  MapPin,
  Clock,
  Award,
  ShieldCheck,
  LogOut,
  Edit3,
  Trash2,
  Eye,
  RefreshCw,
  CheckCircle2,
  UserCheck,
  Sparkles,
  X,
  Lock,
  Smartphone,
  FileDown,
  FileText
} from 'lucide-react';
import { auth, ALLOWED_ROOT_ADMINS } from './firebase';
import { exportProgramReportPdf } from './utils/pdfReport';
import {
  CATEGORIAS_OPCIONES,
  MODALIDADES_OPCIONES,
  ESTADOS_PROGRAMA,
  FACULTADES_Y_ESCUELAS_UNAMAD,
  ESCUELAS_UNAMAD,
  getTodayLocalISO,
  formatProgramSchedule,
  parseProgramSchedule,
  verifyAndEnsureAdmin,
  loginAdmin,
  registerInitialAdmin,
  logoutAdmin,
  fetchGlobalKpisPipeline,
  fetchParticipantsByProgramPipeline,
  fetchUsersDirectoryPipeline,
  subscribeCollectionRealtime,
  createPrograma,
  updatePrograma,
  deletePrograma,
  seedDefaultProgramsIfNeeded,
  updateParticipantEnrollment,
  removeParticipantEnrollment,
  formatElapsedTime,
  formatDateTime
} from './services/voluntariadoService';

function createEmptyForm() {
  const fechaDia = getTodayLocalISO();
  const horaInicio = '08:00';
  return {
    titulo: '',
    categoria: 'Ambiental',
    fechaDia,
    horaInicio,
    fecha: formatProgramSchedule(fechaDia, horaInicio),
    lugar: '',
    cuposTotales: 20,
    cupos: 20,
    horas: 8,
    organizador: 'Ingeniería de Sistemas e Informática',
    modalidad: 'Presencial',
    estado: 'Activo',
    requisitos: '',
    descripcion: ''
  };
}

function getCategoryBadgeClass(cat) {
  switch (cat) {
    case 'Ambiental': return 'badge badge-ambiental';
    case 'Educativo': return 'badge badge-educativo';
    case 'Social': return 'badge badge-social';
    case 'Salud': return 'badge badge-salud';
    default: return 'badge badge-default';
  }
}

function getCategoryColorHex(cat) {
  switch (cat) {
    case 'Ambiental': return '#2E7D32';
    case 'Educativo': return '#1976D2';
    case 'Social': return '#7B1FA2';
    case 'Salud': return '#D32F2F';
    default: return '#C2185B';
  }
}

function getStatusBadgeClass(estado) {
  switch (estado) {
    case 'Activo': return 'badge badge-status-activo';
    case 'Pausado': return 'badge badge-status-pausado';
    case 'Finalizado': return 'badge badge-status-finalizado';
    case 'Completado': return 'badge badge-status-completado';
    default: return 'badge badge-status-activo';
  }
}

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [adminUser, setAdminUser] = useState(null);

  // Login / Register Admin state
  const [authMode, setAuthMode] = useState('login');
  const [emailInput, setEmailInput] = useState('admin@unamad.edu.pe');
  const [passwordInput, setPasswordInput] = useState('');
  const [nombreAdminInput, setNombreAdminInput] = useState('Administrador DPSEU - UNAMAD');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Navigation & Live Clock (updates "tiempo que llevan" automatically)
  const [activeTab, setActiveTab] = useState('dashboard');
  const [nowTick, setNowTick] = useState(Date.now());

  // Data state
  const [programas, setProgramas] = useState([]);
  const [inscripcionesRealtime, setInscripcionesRealtime] = useState([]);
  const [usuariosDirectory, setUsuariosDirectory] = useState([]);
  const [kpis, setKpis] = useState({
    totalProgramas: 0,
    cuposDisponibles: 0,
    cuposTotales: 0,
    totalUsuarios: 0,
    totalInscripciones: 0,
    horasComprometidas: 0
  });
  const [syncingPipelines, setSyncingPipelines] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Filters
  const [searchProg, setSearchProg] = useState('');
  const [filterCat, setFilterCat] = useState('Todos');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [searchUser, setSearchUser] = useState('');

  // Modals
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [editingPrograma, setEditingPrograma] = useState(null);
  const [programForm, setProgramForm] = useState(createEmptyForm);
  const [savingProgram, setSavingProgram] = useState(false);
  const [formError, setFormError] = useState('');

  // Program Participants Detail Modal
  const [selectedProgramDetail, setSelectedProgramDetail] = useState(null);
  const [programParticipants, setProgramParticipants] = useState([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [exportingPdfId, setExportingPdfId] = useState(null);

  // Student Detail Modal
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  // Live clock for elapsed time
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAdminUser(null);
        setAuthLoading(false);
        return;
      }
      try {
        const ok = await verifyAndEnsureAdmin(user);
        setAdminUser(ok ? user : null);
      } catch (err) {
        console.error('Error verificando admin:', err);
        setAdminUser(null);
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const refreshPipelines = useCallback(async () => {
    if (!adminUser) return;
    setSyncingPipelines(true);
    try {
      const [kpiData, usersData] = await Promise.all([
        fetchGlobalKpisPipeline(),
        fetchUsersDirectoryPipeline()
      ]);
      setKpis(kpiData);
      setUsuariosDirectory(usersData);
    } catch (err) {
      console.error('Error ejecutando pipelines:', err);
    } finally {
      setSyncingPipelines(false);
    }
  }, [adminUser]);

  // Real-time listeners + auto-trigger server-side pipelines when collections change
  useEffect(() => {
    if (!adminUser) return;

    const unsubProg = subscribeCollectionRealtime('programas', (items) => {
      items.sort((a, b) => Number(b.creadoEn || 0) - Number(a.creadoEn || 0));
      setProgramas(items);
      refreshPipelines();
    });

    const unsubInsc = subscribeCollectionRealtime('inscripciones', (items) => {
      items.sort((a, b) => Number(b.inscritoEn || 0) - Number(a.inscritoEn || 0));
      setInscripcionesRealtime(items);
      refreshPipelines();
    });

    const unsubUsers = subscribeCollectionRealtime('usuarios', () => {
      refreshPipelines();
    });

    return () => {
      unsubProg();
      unsubInsc();
      unsubUsers();
    };
  }, [adminUser, refreshPipelines]);

  // Refresh open program participants modal when enrollments change
  const loadParticipantsForProgram = useCallback(async (prog) => {
    if (!prog) return;
    setLoadingParticipants(true);
    try {
      const list = await fetchParticipantsByProgramPipeline(prog.id);
      setProgramParticipants(list);
    } catch (err) {
      console.error('Error cargando inscritos del programa:', err);
    } finally {
      setLoadingParticipants(false);
    }
  }, []);

  useEffect(() => {
    if (selectedProgramDetail) {
      loadParticipantsForProgram(selectedProgramDetail);
    }
  }, [inscripcionesRealtime, selectedProgramDetail, loadParticipantsForProgram]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        await loginAdmin(emailInput, passwordInput);
      } else {
        await registerInitialAdmin(emailInput, passwordInput, nombreAdminInput);
      }
      setPasswordInput('');
    } catch (err) {
      let msg = err.message || 'Error de autenticación';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        msg = 'Credenciales inválidas. Si aún no creaste la cuenta de Administrador, usa la pestaña "Activar Administrador Inicial".';
      } else if (err.code === 'auth/email-already-in-use') {
        msg = 'Este correo de administrador ya está registrado. Inicia sesión en la pestaña "Iniciar Sesión".';
      } else if (err.code === 'auth/weak-password') {
        msg = 'La contraseña debe tener al menos 6 caracteres.';
      }
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSeedPrograms() {
    setSeeding(true);
    try {
      await seedDefaultProgramsIfNeeded(programas.length);
    } catch (err) {
      alert('Error al cargar programas iniciales: ' + err.message);
    } finally {
      setSeeding(false);
    }
  }

  function openCreateProgramModal() {
    setEditingPrograma(null);
    setProgramForm(createEmptyForm());
    setFormError('');
    setProgramModalOpen(true);
  }

  function openEditProgramModal(prog) {
    const parsed = parseProgramSchedule(prog.fecha || '');
    setEditingPrograma(prog);
    setProgramForm({
      titulo: prog.titulo || '',
      categoria: prog.categoria || 'Ambiental',
      fechaDia: parsed.fechaDia,
      horaInicio: parsed.horaInicio,
      fecha: formatProgramSchedule(parsed.fechaDia, parsed.horaInicio),
      lugar: prog.lugar || '',
      cuposTotales: prog.cuposTotales ?? prog.cupos ?? 20,
      cupos: prog.cupos ?? 20,
      horas: prog.horas ?? 8,
      organizador: prog.organizador || 'Ingeniería de Sistemas e Informática',
      modalidad: prog.modalidad || 'Presencial',
      estado: prog.estado || 'Activo',
      requisitos: prog.requisitos || '',
      descripcion: prog.descripcion || ''
    });
    setFormError('');
    setProgramModalOpen(true);
  }

  async function handleSaveProgram(e) {
    e.preventDefault();
    setFormError('');
    const computedFecha = formatProgramSchedule(programForm.fechaDia, programForm.horaInicio);
    if (
      !programForm.titulo.trim() ||
      !programForm.fechaDia ||
      !programForm.horaInicio ||
      !programForm.lugar.trim() ||
      !programForm.organizador.trim() ||
      !programForm.descripcion.trim()
    ) {
      setFormError('Por favor completa todos los campos obligatorios (incluyendo fecha y hora).');
      return;
    }
    const payload = {
      ...programForm,
      fecha: computedFecha
    };
    setSavingProgram(true);
    try {
      if (editingPrograma) {
        await updatePrograma(editingPrograma.id, payload);
      } else {
        await createPrograma(payload);
      }
      setProgramModalOpen(false);
    } catch (err) {
      setFormError('No se pudo guardar el programa: ' + err.message);
    } finally {
      setSavingProgram(false);
    }
  }

  async function handleDeleteProgram(prog) {
    if (!window.confirm(`¿Eliminar el programa "${prog.titulo}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    try {
      await deletePrograma(prog.id);
    } catch (err) {
      alert('Error al eliminar programa: ' + err.message);
    }
  }

  async function openProgramParticipants(prog) {
    setSelectedProgramDetail(prog);
    await loadParticipantsForProgram(prog);
  }

  async function handleExportProgramPdf(prog, existingParticipants = null) {
    if (!prog) return;
    setExportingPdfId(prog.id);
    try {
      const list = existingParticipants ?? (await fetchParticipantsByProgramPipeline(prog.id));
      exportProgramReportPdf(prog, list, adminUser?.email || '');
    } catch (err) {
      alert('No se pudo generar el reporte PDF: ' + err.message);
    } finally {
      setExportingPdfId(null);
    }
  }

  async function handleToggleParticipantComplete(item) {
    const nextState = item.estadoParticipacion === 'Completado' ? 'Activo' : 'Completado';
    const horas = nextState === 'Completado'
      ? Number(item.programaHoras || selectedProgramDetail?.horas || 0)
      : 0;
    try {
      await updateParticipantEnrollment(item.id, nextState, horas);
      await loadParticipantsForProgram(selectedProgramDetail);
      await refreshPipelines();
    } catch (err) {
      alert('Error al actualizar estado del voluntario: ' + err.message);
    }
  }

  async function handleRemoveParticipant(item) {
    if (!window.confirm(`¿Retirar a ${item.perfilEstudiante?.nombres || item.estudianteNombre} de este programa y liberar su cupo?`)) {
      return;
    }
    try {
      await removeParticipantEnrollment(item.id, item.programaId);
      await loadParticipantsForProgram(selectedProgramDetail);
    } catch (err) {
      alert('Error al retirar participante: ' + err.message);
    }
  }

  const enrollmentCountByProgram = useMemo(() => {
    const map = {};
    for (const ins of inscripcionesRealtime) {
      map[ins.programaId] = (map[ins.programaId] || 0) + 1;
    }
    return map;
  }, [inscripcionesRealtime]);

  const filteredProgramas = useMemo(() => {
    const q = searchProg.trim().toLowerCase();
    return programas.filter((p) => {
      if (filterCat !== 'Todos' && p.categoria !== filterCat) return false;
      if (filterEstado !== 'Todos' && (p.estado || 'Activo') !== filterEstado) return false;
      if (!q) return true;
      return (
        (p.titulo || '').toLowerCase().includes(q) ||
        (p.organizador || '').toLowerCase().includes(q) ||
        (p.lugar || '').toLowerCase().includes(q) ||
        (p.descripcion || '').toLowerCase().includes(q)
      );
    });
  }, [programas, searchProg, filterCat, filterEstado]);

  const filteredUsers = useMemo(() => {
    const q = searchUser.trim().toLowerCase();
    if (!q) return usuariosDirectory;
    return usuariosDirectory.filter((u) => {
      return (
        (u.codigoEstudiante || '').toLowerCase().includes(q) ||
        (u.nombres || '').toLowerCase().includes(q) ||
        (u.escuelaProfesional || '').toLowerCase().includes(q)
      );
    });
  }, [usuariosDirectory, searchUser]);

  if (authLoading) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div className="auth-logo" style={{ margin: '0 auto 14px' }}>UN</div>
          <p style={{ fontWeight: 600 }}>Conectando con Firebase Voluntariados UNAMAD...</p>
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <div className="auth-logo">UN</div>
            <div>
              <div className="auth-title">DPSEU - UNAMAD</div>
              <div className="auth-subtitle">Panel Administrativo de Voluntariado Universitario</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 20, background: '#F1F5F9', padding: 4, borderRadius: 10 }}>
            <button
              type="button"
              onClick={() => { setAuthMode('login'); setAuthError(''); }}
              className="btn btn-sm"
              style={{
                flex: 1,
                background: authMode === 'login' ? '#fff' : 'transparent',
                boxShadow: authMode === 'login' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('register'); setAuthError(''); }}
              className="btn btn-sm"
              style={{
                flex: 1,
                background: authMode === 'register' ? '#fff' : 'transparent',
                boxShadow: authMode === 'register' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              Activar Admin Inicial
            </button>
          </div>

          {authError && <div className="alert-error">{authError}</div>}

          {authMode === 'register' && (
            <div className="alert-info">
              Crea tu credencial de administrador con <strong>{ALLOWED_ROOT_ADMINS[1]}</strong> o <strong>{ALLOWED_ROOT_ADMINS[0]}</strong>. La contraseña queda encriptada en Firebase Auth.
            </div>
          )}

          <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {authMode === 'register' && (
              <div className="form-group">
                <label className="form-label">Nombre del Administrador</label>
                <input
                  className="input"
                  type="text"
                  value={nombreAdminInput}
                  onChange={(e) => setNombreAdminInput(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Correo Institucional / Administrador</label>
              <input
                className="input"
                type="email"
                placeholder="admin@unamad.edu.pe"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Contraseña</label>
              <input
                className="input"
                type="password"
                placeholder="Mínimo 6 caracteres"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={authBusy} style={{ marginTop: 6, padding: '12px' }}>
              <ShieldCheck size={18} />
              {authBusy
                ? 'Verificando...'
                : authMode === 'login'
                ? 'Ingresar al Panel Web'
                : 'Registrar y Entrar al Panel'}
            </button>

            <button
              type="button"
              onClick={() => setTermsModalOpen(true)}
              className="btn btn-sm"
              style={{ background: 'transparent', color: '#64748B', marginTop: 2 }}
            >
              <FileText size={14} />
              Términos y Condiciones de Uso
            </button>
          </form>
        </div>

        {termsModalOpen && (
          <div className="modal-backdrop" onClick={() => setTermsModalOpen(false)}>
            <div className="modal-panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 style={{ fontSize: 18, fontWeight: 800 }}>Términos y Condiciones • UNAMAD</h2>
                <button className="btn btn-outline btn-sm" onClick={() => setTermsModalOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              <div className="modal-body" style={{ fontSize: 13.5, color: '#334155', display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div><strong>1. Uso institucional:</strong> Sistema exclusivo de la UNAMAD (DPSEU, facultades y escuelas) para gestionar e inscribir estudiantes en programas de voluntariado y proyección social.</div>
                <div><strong>2. Cuenta y veracidad:</strong> El acceso estudiantil requiere código universitario real y datos verídicos; el acceso administrativo es personal e intransferible.</div>
                <div><strong>3. Compromiso y gestión de cupos:</strong> Cada inscripción reserva un cupo oficial. El estudiante debe asistir puntualmente o cancelar con anticipación para liberar la vacante.</div>
                <div><strong>4. Acreditación de horas:</strong> Las horas de proyección social se acreditan tras la verificación de asistencia y cumplimiento por el responsable del programa.</div>
                <div><strong>5. Privacidad y seguridad:</strong> Los datos académicos se destinan únicamente a fines institucionales y reportes oficiales. Las contraseñas se almacenan encriptadas en Firebase Authentication y nunca son visibles.</div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-primary" onClick={() => setTermsModalOpen(false)}>
                  Entendido
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-badge">UN</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>DPSEU - UNAMAD</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>Gestión de Voluntariados</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={18} />
            Resumen General
          </button>
          <button
            className={`nav-btn ${activeTab === 'programas' ? 'active' : ''}`}
            onClick={() => setActiveTab('programas')}
          >
            <FolderKanban size={18} />
            Programas ({programas.length})
          </button>
          <button
            className={`nav-btn ${activeTab === 'usuarios' ? 'active' : ''}`}
            onClick={() => setActiveTab('usuarios')}
          >
            <Users size={18} />
            Estudiantes ({usuariosDirectory.length})
          </button>
        </nav>

        <div className="sidebar-footer">
          <a
            href="/VoluntariadosUNAMAD.apk"
            download="VoluntariadosUNAMAD.apk"
            className="btn btn-accent btn-sm"
            style={{ width: '100%', textDecoration: 'none' }}
          >
            <Smartphone size={15} />
            Descargar APK Android
          </a>
          <div className="admin-pill">
            <strong>{adminUser.email}</strong>
            <span>Administrador Verificado</span>
          </div>
          <button
            className="btn btn-sm"
            onClick={() => setTermsModalOpen(true)}
            style={{ width: '100%', background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.85)' }}
          >
            <FileText size={14} />
            Términos y Condiciones
          </button>
          <button className="btn btn-outline btn-sm" onClick={logoutAdmin} style={{ width: '100%' }}>
            <LogOut size={15} />
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-area">
        {activeTab === 'dashboard' && (
          <>
            <div className="page-header">
              <div>
                <h1 className="page-title">Panel de Control • Voluntariado UNAMAD</h1>
                <p className="page-subtitle">
                  Sincronizado en tiempo real con la App Móvil Android y Cloud Firestore Enterprise (`voluntariados-db`)
                </p>
              </div>
              <div className="toolbar">
                {programas.length === 0 && (
                  <button className="btn btn-accent" onClick={handleSeedPrograms} disabled={seeding}>
                    <Sparkles size={16} />
                    {seeding ? 'Cargando programas...' : 'Cargar 6 Programas Base UNAMAD'}
                  </button>
                )}
                <button className="btn btn-outline" onClick={refreshPipelines} disabled={syncingPipelines}>
                  <RefreshCw size={16} />
                  {syncingPipelines ? 'Actualizando...' : 'Actualizar Métricas'}
                </button>
                <button className="btn btn-primary" onClick={openCreateProgramModal}>
                  <Plus size={16} />
                  Nuevo Programa
                </button>
              </div>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-icon" style={{ background: '#FCE4EC', color: '#C2185B' }}>
                  <FolderKanban size={24} />
                </div>
                <div>
                  <div className="kpi-value">{kpis.totalProgramas}</div>
                  <div className="kpi-label">Programas Registrados</div>
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-icon" style={{ background: '#E3F2FD', color: '#1976D2' }}>
                  <Users size={24} />
                </div>
                <div>
                  <div className="kpi-value">{kpis.totalUsuarios}</div>
                  <div className="kpi-label">Estudiantes Registrados</div>
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-icon" style={{ background: '#E8F5E9', color: '#2E7D32' }}>
                  <UserCheck size={24} />
                </div>
                <div>
                  <div className="kpi-value">{kpis.totalInscripciones}</div>
                  <div className="kpi-label">Participaciones Activas</div>
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-icon" style={{ background: '#FFF3E0', color: '#F57C00' }}>
                  <Award size={24} />
                </div>
                <div>
                  <div className="kpi-value">{kpis.horasComprometidas} h</div>
                  <div className="kpi-label">Horas de Proyección</div>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 20 }}>
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Últimas Inscripciones desde la App Móvil</span>
                  <button className="btn btn-outline btn-sm" onClick={() => setActiveTab('programas')}>
                    Ver Programas
                  </button>
                </div>
                {inscripcionesRealtime.length === 0 ? (
                  <div className="empty-state">
                    Aún no hay inscripciones registradas. Cuando un estudiante se inscriba desde la app Android aparecerá aquí al instante.
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Código</th>
                          <th>Estudiante</th>
                          <th>Programa</th>
                          <th>Tiempo Inscrito</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inscripcionesRealtime.slice(0, 7).map((ins) => (
                          <tr key={ins.id}>
                            <td><span className="code-chip">{ins.codigoEstudiante || '—'}</span></td>
                            <td style={{ fontWeight: 600 }}>{ins.estudianteNombre || 'Estudiante'}</td>
                            <td>
                              <span className={getCategoryBadgeClass(ins.programaCategoria)}>
                                {ins.programaTitulo}
                              </span>
                            </td>
                            <td style={{ color: '#475569', fontWeight: 500 }}>
                              {formatElapsedTime(ins.inscritoEn, nowTick)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-header">
                  <span className="card-title">Ocupación por Programa</span>
                </div>
                {programas.length === 0 ? (
                  <div className="empty-state">
                    Haz clic en <strong>"Cargar 6 Programas Base UNAMAD"</strong> o crea un nuevo programa para comenzar.
                  </div>
                ) : (
                  <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {programas.slice(0, 6).map((prog) => {
                      const total = Number(prog.cuposTotales || prog.cupos || 1);
                      const disp = Number(prog.cupos || 0);
                      const ocupados = Math.max(0, total - disp);
                      const pct = Math.min(100, Math.round((ocupados / Math.max(1, total)) * 100));
                      return (
                        <div key={prog.id} style={{ cursor: 'pointer' }} onClick={() => openProgramParticipants(prog)}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 5 }}>
                            <span style={{ fontWeight: 600 }}>{prog.titulo}</span>
                            <span style={{ color: '#64748B' }}>
                              {enrollmentCountByProgram[prog.id] || ocupados} inscritos • {disp} libres
                            </span>
                          </div>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ width: `${pct}%`, background: getCategoryColorHex(prog.categoria) }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {activeTab === 'programas' && (
          <>
            <div className="page-header">
              <div>
                <h1 className="page-title">Programas de Voluntariado</h1>
                <p className="page-subtitle">
                  Registra nuevos programas, configura categorías, cupos y horas, e inspecciona quiénes están inscritos y cuánto tiempo llevan.
                </p>
              </div>
              <div className="toolbar">
                {programas.length === 0 && (
                  <button className="btn btn-accent" onClick={handleSeedPrograms} disabled={seeding}>
                    <Sparkles size={16} />
                    {seeding ? 'Cargando...' : 'Cargar 6 Programas Base'}
                  </button>
                )}
                <button className="btn btn-primary" onClick={openCreateProgramModal}>
                  <Plus size={16} />
                  Registrar Programa
                </button>
              </div>
            </div>

            <div className="card" style={{ marginBottom: 22, padding: 16 }}>
              <div className="toolbar">
                <div className="search-box" style={{ flex: 1 }}>
                  <Search size={16} />
                  <input
                    className="input"
                    placeholder="Buscar por título, facultad organizadora o lugar..."
                    value={searchProg}
                    onChange={(e) => setSearchProg(e.target.value)}
                  />
                </div>
                <select
                  className="select"
                  style={{ width: 180 }}
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                >
                  <option value="Todos">Todas las categorías</option>
                  {CATEGORIAS_OPCIONES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  className="select"
                  style={{ width: 165 }}
                  value={filterEstado}
                  onChange={(e) => setFilterEstado(e.target.value)}
                >
                  <option value="Todos">Todos los estados</option>
                  {ESTADOS_PROGRAMA.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {filteredProgramas.length === 0 ? (
              <div className="card empty-state">
                No se encontraron programas de voluntariado con esos filtros.
              </div>
            ) : (
              <div className="program-grid">
                {filteredProgramas.map((prog) => {
                  const total = Number(prog.cuposTotales || prog.cupos || 1);
                  const disp = Number(prog.cupos || 0);
                  const inscritosCount = enrollmentCountByProgram[prog.id] ?? Math.max(0, total - disp);
                  const pct = Math.min(100, Math.round(((total - disp) / Math.max(1, total)) * 100));

                  return (
                    <div key={prog.id} className="program-card">
                      <div
                        className="program-card-bar"
                        style={{ background: getCategoryColorHex(prog.categoria) }}
                      />
                      <div className="program-card-body">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span className={getCategoryBadgeClass(prog.categoria)}>{prog.categoria}</span>
                          <span className={getStatusBadgeClass(prog.estado || 'Activo')}>
                            {prog.estado || 'Activo'}
                          </span>
                        </div>

                        <div>
                          <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0F172A' }}>{prog.titulo}</h3>
                          <div style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>
                            Organiza: <strong>{prog.organizador}</strong> • {prog.modalidad || 'Presencial'}
                          </div>
                        </div>

                        <p style={{ fontSize: 13.5, color: '#475569', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {prog.descripcion}
                        </p>

                        <div className="program-meta">
                          <div className="program-meta-item">
                            <Calendar size={14} />
                            <span>{prog.fecha}</span>
                          </div>
                          <div className="program-meta-item">
                            <Clock size={14} />
                            <span><strong>{prog.horas} h</strong> Proyección</span>
                          </div>
                          <div className="program-meta-item" style={{ gridColumn: '1 / -1' }}>
                            <MapPin size={14} />
                            <span>{prog.lugar}</span>
                          </div>
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                            <span style={{ fontWeight: 700, color: '#1E293B' }}>
                              {inscritosCount} voluntario(s) inscrito(s)
                            </span>
                            <span style={{ color: disp === 0 ? '#DC2626' : '#15803D', fontWeight: 700 }}>
                              {disp === 0 ? 'AGOTADO' : `${disp} de ${total} cupos libres`}
                            </span>
                          </div>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ width: `${pct}%`, background: getCategoryColorHex(prog.categoria) }}
                            />
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
                          <button
                            className="btn btn-primary btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => openProgramParticipants(prog)}
                          >
                            <Eye size={14} />
                            Ver Inscritos ({inscritosCount})
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => handleExportProgramPdf(prog)}
                            disabled={exportingPdfId === prog.id}
                            title="Descargar reporte PDF del programa e inscritos"
                          >
                            <FileDown size={14} />
                            {exportingPdfId === prog.id ? '...' : 'PDF'}
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => openEditProgramModal(prog)}
                            title="Editar programa"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteProgram(prog)}
                            title="Eliminar programa"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'usuarios' && (
          <>
            <div className="page-header">
              <div>
                <h1 className="page-title">Directorio de Estudiantes Registrados</h1>
                <p className="page-subtitle">
                  Solo el código universitario y perfil académico son visibles; las contraseñas permanecen encriptadas en Firebase Authentication.
                </p>
              </div>
              <div className="toolbar">
                <button className="btn btn-outline" onClick={refreshPipelines} disabled={syncingPipelines}>
                  <RefreshCw size={16} />
                  Sincronizar Lista
                </button>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="search-box" style={{ minWidth: 320 }}>
                  <Search size={16} />
                  <input
                    className="input"
                    placeholder="Buscar por código de estudiante, nombre o escuela profesional..."
                    value={searchUser}
                    onChange={(e) => setSearchUser(e.target.value)}
                  />
                </div>
                <span style={{ fontSize: 13, color: '#64748B', fontWeight: 600 }}>
                  Total mostrados: {filteredUsers.length} estudiante(s)
                </span>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="empty-state">
                  No hay estudiantes registrados todavía. Regístrate desde la app móvil Android para ver el usuario reflejado aquí.
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Código Universitario</th>
                        <th>Estudiante</th>
                        <th>Escuela Profesional / Ciclo</th>
                        <th>Contraseña</th>
                        <th>Tiempo Registrado</th>
                        <th>Programas / Horas</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => {
                        const totalProg = Number(u.resumen?.totalInscritos || (u.programasInscritos || []).length || 0);
                        const totalHoras = Number(u.resumen?.totalHoras || 0);
                        return (
                          <tr key={u.id}>
                            <td>
                              <span className="code-chip">{u.codigoEstudiante}</span>
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, color: '#0F172A' }}>{u.nombres}</div>
                              <div style={{ fontSize: 12, color: '#64748B' }}>
                                {u.telefono ? `Tel: ${u.telefono}` : 'Sin teléfono'}
                                {u.correoContacto ? ` • ${u.correoContacto}` : ''}
                              </div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 500 }}>{u.escuelaProfesional}</div>
                              <div style={{ fontSize: 12, color: '#64748B' }}>{u.ciclo || 'Ciclo regular'}</div>
                            </td>
                            <td>
                              <span className="encrypted-chip" title="Encriptada con scrypt en Firebase Authentication; nunca visible en texto plano">
                                <Lock size={12} />
                                Encriptada
                              </span>
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{formatElapsedTime(u.creadoEn, nowTick)}</div>
                              <div style={{ fontSize: 11.5, color: '#64748B' }}>{formatDateTime(u.creadoEn)}</div>
                            </td>
                            <td>
                              <span className="badge badge-default">{totalProg} prog.</span>{' '}
                              <span className="badge badge-ambiental">{totalHoras} h</span>
                            </td>
                            <td>
                              <button
                                className="btn btn-outline btn-sm"
                                onClick={() => setSelectedStudentDetail(u)}
                              >
                                <Eye size={14} />
                                Ver Historial
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Modal: Crear / Editar Programa */}
      {programModalOpen && (
        <div className="modal-backdrop" onClick={() => setProgramModalOpen(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: 19, fontWeight: 800 }}>
                  {editingPrograma ? 'Editar Programa de Voluntariado' : 'Registrar Nuevo Programa de Voluntariado'}
                </h2>
                <p style={{ fontSize: 13, color: '#64748B' }}>
                  Se publicará en tiempo real en la aplicación móvil VoluntariadosApp.
                </p>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setProgramModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveProgram}>
              <div className="modal-body">
                {formError && <div className="alert-error">{formError}</div>}
                <div className="form-grid">
                  <div className="form-group full">
                    <label className="form-label">Título del Voluntariado *</label>
                    <input
                      className="input"
                      placeholder="Ej. Monitoreo de Biodiversidad en Tambopata"
                      value={programForm.titulo}
                      onChange={(e) => setProgramForm({ ...programForm, titulo: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Categoría *</label>
                    <select
                      className="select"
                      value={programForm.categoria}
                      onChange={(e) => setProgramForm({ ...programForm, categoria: e.target.value })}
                    >
                      {CATEGORIAS_OPCIONES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Estado del Programa *</label>
                    <select
                      className="select"
                      value={programForm.estado}
                      onChange={(e) => setProgramForm({ ...programForm, estado: e.target.value })}
                    >
                      {ESTADOS_PROGRAMA.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Organizador / Facultad o Escuela *</label>
                    <select
                      className="select"
                      value={programForm.organizador}
                      onChange={(e) => setProgramForm({ ...programForm, organizador: e.target.value })}
                      required
                    >
                      {!ESCUELAS_UNAMAD.includes(programForm.organizador) &&
                        ![
                          'DPSEU - UNAMAD',
                          'Facultad de Ciencias de la Salud y Biológicas',
                          'Facultad de Ciencias Empresariales',
                          'Facultad de Educación',
                          'Facultad de Ingeniería'
                        ].includes(programForm.organizador) &&
                        programForm.organizador && (
                          <option value={programForm.organizador}>{programForm.organizador}</option>
                        )}
                      {FACULTADES_Y_ESCUELAS_UNAMAD.map((grupo) => (
                        <optgroup key={grupo.facultad} label={grupo.facultad}>
                          {grupo.escuelas.map((esc) => (
                            <option key={esc} value={esc}>{esc}</option>
                          ))}
                        </optgroup>
                      ))}
                      <optgroup label="DIRECCIÓN Y FACULTADES GENERALES">
                        <option value="DPSEU - UNAMAD">DPSEU - UNAMAD</option>
                        <option value="Facultad de Ciencias de la Salud y Biológicas">Facultad de Ciencias de la Salud y Biológicas</option>
                        <option value="Facultad de Ciencias Empresariales">Facultad de Ciencias Empresariales</option>
                        <option value="Facultad de Educación">Facultad de Educación</option>
                        <option value="Facultad de Ingeniería">Facultad de Ingeniería</option>
                      </optgroup>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Modalidad</label>
                    <select
                      className="select"
                      value={programForm.modalidad}
                      onChange={(e) => setProgramForm({ ...programForm, modalidad: e.target.value })}
                    >
                      {MODALIDADES_OPCIONES.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Fecha del Voluntariado (Calendario) *</label>
                    <input
                      className="input"
                      type="date"
                      value={programForm.fechaDia}
                      onChange={(e) => {
                        const nextDia = e.target.value;
                        setProgramForm((prev) => ({
                          ...prev,
                          fechaDia: nextDia,
                          fecha: formatProgramSchedule(nextDia, prev.horaInicio)
                        }));
                      }}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Hora de Inicio *</label>
                    <input
                      className="input"
                      type="time"
                      value={programForm.horaInicio}
                      onChange={(e) => {
                        const nextHora = e.target.value;
                        setProgramForm((prev) => ({
                          ...prev,
                          horaInicio: nextHora,
                          fecha: formatProgramSchedule(prev.fechaDia, nextHora)
                        }));
                      }}
                      required
                    />
                  </div>

                  <div className="form-group full">
                    <div
                      style={{
                        background: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        borderRadius: 10,
                        padding: '8px 12px',
                        fontSize: 13,
                        color: '#334155',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                    >
                      <Calendar size={15} color="#C2185B" />
                      <span>
                        Cronograma visible en la app:{' '}
                        <strong>{formatProgramSchedule(programForm.fechaDia, programForm.horaInicio)}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="form-group full">
                    <label className="form-label">Lugar de Ejecución *</label>
                    <input
                      className="input"
                      placeholder="Ej. Ciudad Universitaria UNAMAD / Tambopata"
                      value={programForm.lugar}
                      onChange={(e) => setProgramForm({ ...programForm, lugar: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Cupos Totales *</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="1000"
                      value={programForm.cuposTotales}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setProgramForm((prev) => ({
                          ...prev,
                          cuposTotales: val,
                          cupos: editingPrograma ? Math.min(val, prev.cupos) : val
                        }));
                      }}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Cupos Disponibles Actuales *</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      max={programForm.cuposTotales}
                      value={programForm.cupos}
                      onChange={(e) => setProgramForm({ ...programForm, cupos: Number(e.target.value) })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Horas de Proyección Social *</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="500"
                      value={programForm.horas}
                      onChange={(e) => setProgramForm({ ...programForm, horas: Number(e.target.value) })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Requisitos / Implementos</label>
                    <input
                      className="input"
                      placeholder="Ej. Carné universitario, gorra, agua..."
                      value={programForm.requisitos}
                      onChange={(e) => setProgramForm({ ...programForm, requisitos: e.target.value })}
                    />
                  </div>

                  <div className="form-group full">
                    <label className="form-label">Descripción de la Actividad *</label>
                    <textarea
                      className="textarea"
                      rows={4}
                      placeholder="Describe las actividades, objetivos e instrucciones para los voluntarios..."
                      value={programForm.descripcion}
                      onChange={(e) => setProgramForm({ ...programForm, descripcion: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setProgramModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingProgram}>
                  {savingProgram ? 'Guardando...' : editingPrograma ? 'Guardar Cambios' : 'Publicar Voluntariado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Detalle de Inscritos dentro de un Programa */}
      {selectedProgramDetail && (
        <div className="modal-backdrop" onClick={() => setSelectedProgramDetail(null)}>
          <div className="modal-panel modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span className={getCategoryBadgeClass(selectedProgramDetail.categoria)}>
                    {selectedProgramDetail.categoria}
                  </span>
                  <span style={{ fontSize: 13, color: '#64748B' }}>
                    {selectedProgramDetail.fecha} • {selectedProgramDetail.lugar} • {selectedProgramDetail.horas} Horas
                  </span>
                </div>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>{selectedProgramDetail.titulo}</h2>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setSelectedProgramDetail(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ padding: 0 }}>
              {loadingParticipants ? (
                <div className="empty-state">Consultando voluntarios inscritos mediante Pipeline...</div>
              ) : programParticipants.length === 0 ? (
                <div className="empty-state">
                  Ningún estudiante se ha inscrito aún en este programa de voluntariado.
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Estudiante</th>
                        <th>Escuela / Ciclo</th>
                        <th>Fecha de Ingreso</th>
                        <th>Tiempo que lleva</th>
                        <th>Estado / Horas</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {programParticipants.map((p) => {
                        const perfil = p.perfilEstudiante || {};
                        const codigo = perfil.codigoEstudiante || p.codigoEstudiante || '—';
                        const nombre = perfil.nombres || p.estudianteNombre || 'Estudiante';
                        const escuela = perfil.escuelaProfesional || p.escuelaProfesional || '—';
                        const ciclo = perfil.ciclo || '';
                        const estado = p.estadoParticipacion || 'Activo';
                        return (
                          <tr key={p.id}>
                            <td><span className="code-chip">{codigo}</span></td>
                            <td>
                              <div style={{ fontWeight: 700 }}>{nombre}</div>
                              {perfil.telefono && (
                                <div style={{ fontSize: 12, color: '#64748B' }}>Tel: {perfil.telefono}</div>
                              )}
                            </td>
                            <td>
                              <div>{escuela}</div>
                              {ciclo && <div style={{ fontSize: 12, color: '#64748B' }}>{ciclo}</div>}
                            </td>
                            <td style={{ fontSize: 13, color: '#475569' }}>
                              {formatDateTime(p.inscritoEn)}
                            </td>
                            <td>
                              <span className="badge badge-educativo">
                                <Clock size={12} />
                                {formatElapsedTime(p.inscritoEn, nowTick)}
                              </span>
                            </td>
                            <td>
                              <span className={getStatusBadgeClass(estado)}>{estado}</span>
                              <div style={{ fontSize: 12, color: '#64748B', marginTop: 3 }}>
                                {p.horasAcreditadas ?? p.programaHoras ?? selectedProgramDetail.horas} h
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  className="btn btn-outline btn-sm"
                                  onClick={() => handleToggleParticipantComplete(p)}
                                  title={estado === 'Completado' ? 'Marcar como Activo' : 'Acreditar como Completado'}
                                >
                                  <CheckCircle2 size={14} />
                                  {estado === 'Completado' ? 'Reabrir' : 'Acreditar'}
                                </button>
                                <button
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleRemoveParticipant(p)}
                                  title="Retirar del programa"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                className="btn btn-accent"
                onClick={() => handleExportProgramPdf(selectedProgramDetail, programParticipants)}
                disabled={loadingParticipants || exportingPdfId === selectedProgramDetail.id}
              >
                <FileDown size={16} />
                {exportingPdfId === selectedProgramDetail.id
                  ? 'Generando PDF...'
                  : 'Descargar Reporte PDF'}
              </button>
              <button className="btn btn-outline" onClick={() => setSelectedProgramDetail(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Historial de un Estudiante */}
      {selectedStudentDetail && (
        <div className="modal-backdrop" onClick={() => setSelectedStudentDetail(null)}>
          <div className="modal-panel modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                  <span className="code-chip">Código: {selectedStudentDetail.codigoEstudiante}</span>
                  <span className="encrypted-chip"><Lock size={12} /> Contraseña Encriptada</span>
                </div>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>{selectedStudentDetail.nombres}</h2>
                <p style={{ fontSize: 13, color: '#64748B' }}>
                  {selectedStudentDetail.escuelaProfesional} • {selectedStudentDetail.ciclo || 'Ciclo regular'} • Registrado hace {formatElapsedTime(selectedStudentDetail.creadoEn, nowTick)}
                </p>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setSelectedStudentDetail(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ padding: 0 }}>
              {!(selectedStudentDetail.programasInscritos || []).length ? (
                <div className="empty-state">Este estudiante aún no registra inscripciones en programas.</div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Programa de Voluntariado</th>
                        <th>Categoría</th>
                        <th>Fecha de Inscripción</th>
                        <th>Tiempo en el Programa</th>
                        <th>Estado</th>
                        <th>Horas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedStudentDetail.programasInscritos || []).map((ins, idx) => (
                        <tr key={ins.programaId || idx}>
                          <td style={{ fontWeight: 700 }}>{ins.programaTitulo}</td>
                          <td>
                            <span className={getCategoryBadgeClass(ins.programaCategoria)}>
                              {ins.programaCategoria}
                            </span>
                          </td>
                          <td>{formatDateTime(ins.inscritoEn)}</td>
                          <td>
                            <span className="badge badge-educativo">
                              <Clock size={12} />
                              {formatElapsedTime(ins.inscritoEn, nowTick)}
                            </span>
                          </td>
                          <td>
                            <span className={getStatusBadgeClass(ins.estadoParticipacion || 'Activo')}>
                              {ins.estadoParticipacion || 'Activo'}
                            </span>
                          </td>
                          <td style={{ fontWeight: 700 }}>{ins.horasAcreditadas ?? ins.programaHoras} h</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setSelectedStudentDetail(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {termsModalOpen && (
        <div className="modal-backdrop" onClick={() => setTermsModalOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ fontSize: 18, fontWeight: 800 }}>Términos y Condiciones • UNAMAD</h2>
              <button className="btn btn-outline btn-sm" onClick={() => setTermsModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ fontSize: 13.5, color: '#334155', display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div><strong>1. Uso institucional:</strong> Sistema exclusivo de la UNAMAD (DPSEU, facultades y escuelas) para gestionar e inscribir estudiantes en programas de voluntariado y proyección social.</div>
              <div><strong>2. Cuenta y veracidad:</strong> El acceso estudiantil requiere código universitario real y datos verídicos; el acceso administrativo es personal e intransferible.</div>
              <div><strong>3. Compromiso y gestión de cupos:</strong> Cada inscripción reserva un cupo oficial. El estudiante debe asistir puntualmente o cancelar con anticipación para liberar la vacante.</div>
              <div><strong>4. Acreditación de horas:</strong> Las horas de proyección social se acreditan tras la verificación de asistencia y cumplimiento por el responsable del programa.</div>
              <div><strong>5. Privacidad y seguridad:</strong> Los datos académicos se destinan únicamente a fines institucionales y reportes oficiales. Las contraseñas se almacenan encriptadas en Firebase Authentication y nunca son visibles.</div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setTermsModalOpen(false)}>
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
