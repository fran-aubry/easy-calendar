import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCbIc7-AZ5_eTxyjitRPe08J8GW_ePPWTo',
  authDomain: 'easy-calendar-atelier.firebaseapp.com',
  projectId: 'easy-calendar-atelier',
  storageBucket: 'easy-calendar-atelier.firebasestorage.app',
  messagingSenderId: '622578850420',
  appId: '1:622578850420:web:39ce55a02dbbfbd7cb8f21',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp);
