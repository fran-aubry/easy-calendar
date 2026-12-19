import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyCbIc7-AZ5_eTxyjitRPe08J8GW_ePPWTo',
  authDomain: 'easy-calendar-atelier.firebaseapp.com',
  projectId: 'easy-calendar-atelier',
  storageBucket: 'easy-calendar-atelier.firebasestorage.app',
  messagingSenderId: '622578850420',
  appId: '1:622578850420:web:39ce55a02dbbfbd7cb8f21',
};

const RECAPTCHA_ENTERPRISE_SITE_KEY =
  import.meta.env.VITE_RECAPTCHA_SITE_KEY ||
  '6Ldwu0suAAAAAO2CAfGKQEz-waKhKk8m4M_XspNX';

export const firebaseApp = initializeApp(firebaseConfig);

if (typeof window !== 'undefined') {
  if (import.meta.env.DEV && import.meta.env.VITE_APPCHECK_DEBUG_TOKEN) {
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      import.meta.env.VITE_APPCHECK_DEBUG_TOKEN === 'true'
        ? true
        : import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
  }

  initializeAppCheck(firebaseApp, {
    provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
}

export const db = getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp);
