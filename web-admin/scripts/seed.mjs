import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc
} from 'firebase/firestore';
import { execute, countAll, sum } from 'firebase/firestore/pipelines';
import { firebaseConfig, DATABASE_ID } from '../src/firebase.js';
import { INITIAL_PROGRAMS } from '../src/services/voluntariadoService.js';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@unamad.edu.pe';
const ADMIN_PASS = process.env.ADMIN_PASS;

if (!ADMIN_PASS) {
  console.error('Define la variable de entorno ADMIN_PASS antes de ejecutar el seed.');
  process.exit(1);
}

async function main() {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app, DATABASE_ID);

  console.log('1. Autenticando / creando cuenta de Administrador inicial...');
  let userCred;
  try {
    userCred = await createUserWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASS);
    console.log('   Cuenta creada:', ADMIN_EMAIL);
  } catch (err) {
    if (err.code === 'auth/email-already-in-use') {
      userCred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASS);
      console.log('   Sesión iniciada:', ADMIN_EMAIL);
    } else {
      throw err;
    }
  }

  const uid = userCred.user.uid;
  const adminRef = doc(db, 'administradores', uid);
  const adminSnap = await getDoc(adminRef);
  if (!adminSnap.exists()) {
    await setDoc(adminRef, {
      uid,
      email: ADMIN_EMAIL,
      nombre: 'Administrador DPSEU - UNAMAD',
      rol: 'admin',
      creadoEn: Date.now()
    });
    console.log('   Perfil /administradores registrado.');
  }

  console.log('2. Verificando programas existentes mediante Firestore Enterprise Pipeline...');
  const countSnap = await execute(
    db.pipeline()
      .collection('programas')
      .aggregate(countAll().as('total'))
  );
  const existingTotal = Number(countSnap.results[0]?.data()?.total || 0);

  if (existingTotal === 0) {
    console.log('   Insertando los 6 programas base de la UNAMAD en voluntariados-db...');
    const now = Date.now();
    let idx = 0;
    for (const prog of INITIAL_PROGRAMS) {
      const ts = now - idx * 1000;
      await addDoc(collection(db, 'programas'), {
        ...prog,
        creadoEn: ts,
        actualizadoEn: ts
      });
      idx += 1;
    }
  } else {
    console.log(`   Ya existen ${existingTotal} programas en voluntariados-db.`);
  }

  const verifySnap = await execute(
    db.pipeline()
      .collection('programas')
      .aggregate(
        countAll().as('totalProgramas'),
        sum('cupos').as('cuposTotalesDisponibles'),
        sum('horas').as('horasOfertadas')
      )
  );
  console.log('3. Resultado Pipeline verificación:', verifySnap.results[0]?.data());

  await signOut(auth);
  console.log('=== Seed y verificación contra Firestore Enterprise completados ===');
  process.exit(0);
}

main().catch((err) => {
  console.error('Error en seed:', err);
  process.exit(1);
});
