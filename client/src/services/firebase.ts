import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getAnalytics, isSupported } from 'firebase/analytics';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyB0YSz_HiZLbpRONuW6GnqXTFSlWXbQaFw',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'expensetracker-babf0.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'expensetracker-babf0',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'expensetracker-babf0.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '603624479473',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:603624479473:web:6bc480ae81a0ac9008e750',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-WWYYT09WQK',
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export let analytics: ReturnType<typeof getAnalytics> | null = null;
isSupported()
  .then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  })
  .catch(() => {
    // Ignore analytics errors when blocked by browser extensions
  });
