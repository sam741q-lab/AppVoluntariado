import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  runTransaction
} from 'firebase/firestore';
import {
  execute,
  field,
  variable,
  countAll,
  sum,
  documentMatches,
  score
} from 'firebase/firestore/pipelines';
import { auth, db, ALLOWED_ROOT_ADMINS } from '../firebase.js';

export const CATEGORIAS_OPCIONES = ['Ambiental', 'Educativo', 'Social', 'Salud'];
export const MODALIDADES_OPCIONES = ['Presencial', 'Virtual', 'Híbrido'];
export const ESTADOS_PROGRAMA = ['Activo', 'Pausado', 'Finalizado'];

export const FACULTADES_Y_ESCUELAS_UNAMAD = [
  {
    facultad: 'FACULTAD DE CIENCIAS DE LA SALUD Y BIOLÓGICAS',
    escuelas: [
      'Enfermería',
      'Medicina Veterinaria - Zootecnia',
      'Medicina Humana',
      'Biología'
    ]
  },
  {
    facultad: 'FACULTAD DE CIENCIAS EMPRESARIALES',
    escuelas: [
      'Administración y Negocios Internacionales',
      'Contabilidad y Finanzas',
      'Ecoturismo',
      'Economía'
    ]
  },
  {
    facultad: 'FACULTAD DE EDUCACIÓN',
    escuelas: [
      'Educación Especialidad Inicial y Especial',
      'Educación Especialidad Matemática y Computación',
      'Educación Especialidad Primaria e Informática',
      'Derecho y Ciencias Políticas'
    ]
  },
  {
    facultad: 'FACULTAD DE INGENIERÍA',
    escuelas: [
      'Ingeniería de Sistemas e Informática',
      'Ingeniería Agroindustrial',
      'Ingeniería Forestal y Medio Ambiente'
    ]
  }
];

export const ESCUELAS_UNAMAD = FACULTADES_Y_ESCUELAS_UNAMAD.flatMap((g) => g.escuelas);

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function getTodayLocalISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatProgramSchedule(fechaISO, hora24) {
  if (!fechaISO) return '';
  const [y, m, d] = fechaISO.split('-').map(Number);
  const mesTxt = MESES_CORTOS[(m || 1) - 1] || 'Ene';
  const diaTxt = String(d || 1).padStart(2, '0');
  if (!hora24) return `${diaTxt} ${mesTxt} ${y}`;

  const [hhRaw, mmRaw] = hora24.split(':').map(Number);
  const hh = Number.isFinite(hhRaw) ? hhRaw : 8;
  const mm = String(Number.isFinite(mmRaw) ? mmRaw : 0).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const hh12 = String(hh % 12 || 12).padStart(2, '0');
  return `${diaTxt} ${mesTxt} ${y} • ${hh12}:${mm} ${ampm}`;
}

export function parseProgramSchedule(fechaStr) {
  const fallback = { fechaDia: getTodayLocalISO(), horaInicio: '08:00' };
  if (!fechaStr) return fallback;

  const dateMatch = fechaStr.match(/(\d{1,2})\s+([A-Za-zÁÉÍÓÚáéíóú]{3})\s+(\d{4})/);
  let fechaDia = fallback.fechaDia;
  if (dateMatch) {
    const day = String(Number(dateMatch[1])).padStart(2, '0');
    const monIdx = MESES_CORTOS.findIndex(
      (m) => m.toLowerCase() === dateMatch[2].slice(0, 3).toLowerCase()
    );
    const year = dateMatch[3];
    if (monIdx >= 0) {
      fechaDia = `${year}-${String(monIdx + 1).padStart(2, '0')}-${day}`;
    }
  }

  const timeMatch = fechaStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  let horaInicio = '08:00';
  if (timeMatch) {
    let h = Number(timeMatch[1]);
    const min = String(Number(timeMatch[2])).padStart(2, '0');
    const mer = (timeMatch[3] || '').toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    horaInicio = `${String(h).padStart(2, '0')}:${min}`;
  }

  return { fechaDia, horaInicio };
}

export const INITIAL_PROGRAMS = [
  {
    titulo: 'Reforestación en Tambopata',
    categoria: 'Ambiental',
    fecha: '15 Oct 2026',
    lugar: 'Reserva Nacional Tambopata',
    cuposTotales: 20,
    cupos: 20,
    horas: 8,
    organizador: 'Facultad de Ecoturismo',
    modalidad: 'Presencial',
    estado: 'Activo',
    requisitos: 'Ropa cómoda, gorra, repelente y botella de agua.',
    descripcion: 'Únete a la campaña de reforestación para restaurar áreas degradadas dentro de la reserva. Traer ropa cómoda, repelente y agua.'
  },
  {
    titulo: 'Limpieza de riberas del Río',
    categoria: 'Ambiental',
    fecha: '22 Oct 2026',
    lugar: 'Río Madre de Dios',
    cuposTotales: 15,
    cupos: 15,
    horas: 6,
    organizador: 'Ingeniería Forestal',
    modalidad: 'Presencial',
    estado: 'Activo',
    requisitos: 'Guantes reutilizables, bloqueador solar y calzado cerrado.',
    descripcion: 'Campaña de recolección de residuos sólidos en las riberas del río para preservar nuestro ecosistema acuático.'
  },
  {
    titulo: 'Alfabetización Digital',
    categoria: 'Educativo',
    fecha: '05 Nov 2026',
    lugar: 'Comunidad Nativa Infierno',
    cuposTotales: 10,
    cupos: 10,
    horas: 12,
    organizador: 'Ingeniería de Sistemas',
    modalidad: 'Presencial',
    estado: 'Activo',
    requisitos: 'Conocimientos básicos de ofimática y disposición pedagógica.',
    descripcion: 'Taller intensivo para enseñar habilidades informáticas básicas y uso de internet a niños y adultos de la comunidad.'
  },
  {
    titulo: 'Apoyo Escolar a Niños',
    categoria: 'Social',
    fecha: '12 Nov 2026',
    lugar: 'A.H. La Joya',
    cuposTotales: 12,
    cupos: 12,
    horas: 10,
    organizador: 'Facultad de Educación',
    modalidad: 'Presencial',
    estado: 'Activo',
    requisitos: 'Material didáctico básico y puntualidad.',
    descripcion: 'Programa de reforzamiento en matemáticas y comprensión lectora para niños de nivel primario.'
  },
  {
    titulo: 'Campaña Médica Preventiva',
    categoria: 'Salud',
    fecha: '20 Nov 2026',
    lugar: 'Mercado Modelo Pto. Maldonado',
    cuposTotales: 8,
    cupos: 8,
    horas: 8,
    organizador: 'Enfermería UNAMAD',
    modalidad: 'Presencial',
    estado: 'Activo',
    requisitos: 'Mandil blanco o uniforme institucional y carné universitario.',
    descripcion: 'Asistencia en el triaje, medición de presión arterial y charlas de nutrición para los comerciantes y público en general.'
  },
  {
    titulo: 'Cuidado en Albergue Animal',
    categoria: 'Social',
    fecha: '28 Nov 2026',
    lugar: 'Albergue Huellas de Amor',
    cuposTotales: 5,
    cupos: 5,
    horas: 6,
    organizador: 'Medicina Veterinaria',
    modalidad: 'Presencial',
    estado: 'Activo',
    requisitos: 'Ropa de trabajo y cariño por los animales.',
    descripcion: 'Apoyo en la alimentación, limpieza y paseo de los animales rescatados del albergue de la ciudad.'
  }
];

export function isStudentAuthEmail(email) {
  return Boolean(email && /^est\..*@voluntariado\.unamad\.edu\.pe$/i.test(email));
}

export async function verifyAndEnsureAdmin(user) {
  if (!user) return false;
  const email = (user.email || '').toLowerCase();
  if (isStudentAuthEmail(email)) {
    return false;
  }

  const adminRef = doc(db, 'administradores', user.uid);
  if (ALLOWED_ROOT_ADMINS.includes(email)) {
    const snap = await getDoc(adminRef);
    if (!snap.exists()) {
      await setDoc(adminRef, {
        uid: user.uid,
        email,
        nombre: user.displayName || 'Administrador DPSEU',
        rol: 'admin',
        creadoEn: Date.now()
      });
    }
    return true;
  }

  const snap = await getDoc(adminRef);
  return snap.exists();
}

export async function loginAdmin(email, password) {
  const cleanEmail = email.trim().toLowerCase();
  if (isStudentAuthEmail(cleanEmail)) {
    throw new Error('Esta cuenta pertenece a un estudiante. Ingresa con una cuenta de Administrador.');
  }
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  const ok = await verifyAndEnsureAdmin(cred.user);
  if (!ok) {
    await signOut(auth);
    throw new Error('Tu usuario no tiene permisos de Administrador en el sistema.');
  }
  return cred.user;
}

export async function registerInitialAdmin(email, password, nombre) {
  const cleanEmail = email.trim().toLowerCase();
  if (!ALLOWED_ROOT_ADMINS.includes(cleanEmail)) {
    throw new Error(
      `Solo los correos autorizados (${ALLOWED_ROOT_ADMINS.join(' o ')}) pueden registrarse como Administrador raíz.`
    );
  }
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  await setDoc(doc(db, 'administradores', cred.user.uid), {
    uid: cred.user.uid,
    email: cleanEmail,
    nombre: (nombre || 'Administrador DPSEU').trim(),
    rol: 'admin',
    creadoEn: Date.now()
  });
  return cred.user;
}

export async function logoutAdmin() {
  await signOut(auth);
}

/**
 * PIPELINE 1 (Firestore Enterprise Native Pipeline):
 * Server-side aggregation of KPI metrics across collections.
 */
export async function fetchGlobalKpisPipeline() {
  const [progSnap, userSnap, inscSnap] = await Promise.all([
    execute(
      db.pipeline()
        .collection('programas')
        .aggregate(
          countAll().as('totalProgramas'),
          sum('cupos').as('cuposDisponibles'),
          sum('cuposTotales').as('cuposTotales')
        )
    ),
    execute(
      db.pipeline()
        .collection('usuarios')
        .aggregate(countAll().as('totalUsuarios'))
    ),
    execute(
      db.pipeline()
        .collection('inscripciones')
        .aggregate(
          countAll().as('totalInscripciones'),
          sum('programaHoras').as('horasComprometidas')
        )
    )
  ]);

  const progData = progSnap.results[0]?.data() || {};
  const userData = userSnap.results[0]?.data() || {};
  const inscData = inscSnap.results[0]?.data() || {};

  return {
    totalProgramas: Number(progData.totalProgramas || 0),
    cuposDisponibles: Number(progData.cuposDisponibles || 0),
    cuposTotales: Number(progData.cuposTotales || 0),
    totalUsuarios: Number(userData.totalUsuarios || 0),
    totalInscripciones: Number(inscData.totalInscripciones || 0),
    horasComprometidas: Number(inscData.horasComprometidas || 0)
  };
}

/**
 * PIPELINE 2 (Firestore Enterprise Native Pipeline):
 * Relational join: fetches enrollments for a given program and joins each student's
 * profile document from `usuarios` on the server via `.define()` + `.addFields()` + `.toScalarExpression()`.
 */
export async function fetchParticipantsByProgramPipeline(programaId) {
  const p = db
    .pipeline()
    .collection('inscripciones')
    .where(field('programaId').equal(programaId))
    .define(field('uid').as('student_uid'))
    .addFields(
      db
        .pipeline()
        .collection('usuarios')
        .where(field('uid').equal(variable('student_uid')))
        .select(
          field('codigoEstudiante'),
          field('nombres'),
          field('escuelaProfesional'),
          field('ciclo'),
          field('telefono'),
          field('correoContacto'),
          field('creadoEn')
        )
        .toScalarExpression()
        .as('perfilEstudiante')
    )
    .sort(field('inscritoEn').descending());

  const snapshot = await execute(p);
  return snapshot.results.map((res) => ({
    id: res.id,
    ...res.data()
  }));
}

/**
 * PIPELINE 3 (Firestore Enterprise Native Pipeline):
 * Relational join & aggregation: fetches all registered students in `usuarios` and
 * attaches server-aggregated stats + array of enrolled programs from `inscripciones`.
 */
export async function fetchUsersDirectoryPipeline() {
  const p = db
    .pipeline()
    .collection('usuarios')
    .define(field('uid').as('u_id'))
    .addFields(
      db
        .pipeline()
        .collection('inscripciones')
        .where(field('uid').equal(variable('u_id')))
        .aggregate(
          countAll().as('totalInscritos'),
          sum('programaHoras').as('totalHoras')
        )
        .toScalarExpression()
        .as('resumen'),
      db
        .pipeline()
        .collection('inscripciones')
        .where(field('uid').equal(variable('u_id')))
        .select(
          field('programaId'),
          field('programaTitulo'),
          field('programaCategoria'),
          field('programaHoras'),
          field('estadoParticipacion'),
          field('horasAcreditadas'),
          field('inscritoEn')
        )
        .toArrayExpression()
        .as('programasInscritos')
    )
    .sort(field('creadoEn').descending());

  const snapshot = await execute(p);
  return snapshot.results.map((res) => ({
    id: res.id,
    ...res.data()
  }));
}

/**
 * PIPELINE 4 (Firestore Enterprise Native Pipeline):
 * Full-text search on `programas` using `.search()` when query text is provided.
 */
export async function searchProgramsPipeline(queryText) {
  const trimmed = (queryText || '').trim();
  if (!trimmed) return null;
  const p = db
    .pipeline()
    .collection('programas')
    .search({
      query: documentMatches(trimmed),
      sort: [score().descending()]
    })
    .limit(50);
  const snapshot = await execute(p);
  return snapshot.results.map((res) => ({
    id: res.id,
    ...res.data()
  }));
}

/**
 * Real-time listeners (strictly for live synchronization when mobile students enroll/register).
 */
export function subscribeCollectionRealtime(colName, onData, onError) {
  return onSnapshot(
    collection(db, colName),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createPrograma(form) {
  const now = Date.now();
  const cuposTotales = Math.max(1, Number(form.cuposTotales) || 1);
  const cupos =
    form.cupos !== undefined && form.cupos !== ''
      ? Math.min(cuposTotales, Math.max(0, Number(form.cupos)))
      : cuposTotales;

  const payload = {
    titulo: form.titulo.trim(),
    categoria: form.categoria.trim(),
    fecha: form.fecha.trim(),
    lugar: form.lugar.trim(),
    cuposTotales,
    cupos,
    horas: Math.max(1, Number(form.horas) || 1),
    organizador: form.organizador.trim(),
    descripcion: form.descripcion.trim(),
    estado: form.estado || 'Activo',
    requisitos: (form.requisitos || '').trim(),
    modalidad: form.modalidad || 'Presencial',
    creadoEn: now,
    actualizadoEn: now
  };

  const docRef = await addDoc(collection(db, 'programas'), payload);
  return docRef.id;
}

export async function updatePrograma(programaId, form) {
  const now = Date.now();
  const cuposTotales = Math.max(1, Number(form.cuposTotales) || 1);
  const cupos = Math.min(cuposTotales, Math.max(0, Number(form.cupos)));

  await updateDoc(doc(db, 'programas', programaId), {
    titulo: form.titulo.trim(),
    categoria: form.categoria.trim(),
    fecha: form.fecha.trim(),
    lugar: form.lugar.trim(),
    cuposTotales,
    cupos,
    horas: Math.max(1, Number(form.horas) || 1),
    organizador: form.organizador.trim(),
    descripcion: form.descripcion.trim(),
    estado: form.estado || 'Activo',
    requisitos: (form.requisitos || '').trim(),
    modalidad: form.modalidad || 'Presencial',
    actualizadoEn: now
  });
}

export async function deletePrograma(programaId) {
  await deleteDoc(doc(db, 'programas', programaId));
}

export async function seedDefaultProgramsIfNeeded(existingCount = 0) {
  if (existingCount > 0) return 0;
  const baseNow = Date.now();
  let index = 0;
  for (const item of INITIAL_PROGRAMS) {
    const ts = baseNow - index * 1000;
    await addDoc(collection(db, 'programas'), {
      ...item,
      creadoEn: ts,
      actualizadoEn: ts
    });
    index += 1;
  }
  return INITIAL_PROGRAMS.length;
}

export async function updateParticipantEnrollment(inscripcionId, estadoParticipacion, horasAcreditadas) {
  await updateDoc(doc(db, 'inscripciones', inscripcionId), {
    estadoParticipacion,
    horasAcreditadas: Math.max(0, Number(horasAcreditadas) || 0),
    actualizadoEn: Date.now()
  });
}

export async function removeParticipantEnrollment(inscripcionId, programaId) {
  const progRef = doc(db, 'programas', programaId);
  const inscRef = doc(db, 'inscripciones', inscripcionId);

  await runTransaction(db, async (tx) => {
    const progSnap = await tx.get(progRef);
    const inscSnap = await tx.get(inscRef);
    if (!inscSnap.exists()) return;

    tx.delete(inscRef);
    if (progSnap.exists()) {
      const data = progSnap.data();
      const total = Number(data.cuposTotales || data.cupos || 0);
      const nextCupos = Math.min(total > 0 ? total : 999, Number(data.cupos || 0) + 1);
      tx.update(progRef, {
        cupos: nextCupos,
        actualizadoEn: Date.now()
      });
    }
  });
}

export function formatElapsedTime(timestampMs, nowMs = Date.now()) {
  if (!timestampMs) return 'Reciente';
  const diffSec = Math.max(0, Math.floor((nowMs - Number(timestampMs)) / 1000));
  if (diffSec < 60) return 'Hace unos segundos';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) {
    return remMins > 0 ? `${hours} h ${remMins} min` : `${hours} horas`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  if (days < 30) {
    return remHours > 0 ? `${days} días, ${remHours} h` : `${days} días`;
  }
  const months = Math.floor(days / 30);
  const remDays = days % 30;
  return remDays > 0 ? `${months} mes(es), ${remDays} d` : `${months} mes(es)`;
}

export function formatDateTime(timestampMs) {
  if (!timestampMs) return '—';
  try {
    return new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(Number(timestampMs)));
  } catch {
    return '—';
  }
}
