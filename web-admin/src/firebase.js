import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  projectId: 'voluntariados-unamad',
  appId: '1:512322798502:web:60bdad1ad2111795c58567',
  storageBucket: 'voluntariados-unamad.firebasestorage.app',
  apiKey: 'AIzaSyDD1hBV2GDwo7BtDTnAFLRDbXfhB3iMiHA',
  authDomain: 'voluntariados-unamad.firebaseapp.com',
  messagingSenderId: '512322798502',
  measurementId: 'G-NZQVX9LD4J'
};

export const DATABASE_ID = 'voluntariados-db';

export const ALLOWED_ROOT_ADMINS = [
  'shubertgonzalescaller@gmail.com',
  'admin@unamad.edu.pe'
];

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, DATABASE_ID);
