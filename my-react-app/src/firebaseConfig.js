/*
import { initializeApp, getApps } from "firebase/app";
import { initializeAuth, getAuth, browserSessionPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCffd7nkTnz66GvTnPiYRDfD698N5fpiio",
  authDomain: "test-d700e.firebaseapp.com",
  databaseURL: "https://test-d700e-default-rtdb.firebaseio.com",
  projectId: "test-d700e",
  storageBucket: "test-d700e.firebasestorage.app",
  messagingSenderId: "460503339668",
  appId: "1:460503339668:web:a8933ecf25572a946b9a81",
  measurementId: "G-BPC39MVXWD"
};

const app =
  getApps().find((a) => a.name === "[DEFAULT]") ||
  initializeApp(firebaseConfig);

// Per-tab session persistence (HMR / Fast Refresh safe)
function getTabAuth(targetApp) {
  try {
    return initializeAuth(targetApp, {
      persistence: browserSessionPersistence
    });
  } catch {
    return getAuth(targetApp);
  }
}

export const auth = getTabAuth(app);
export const db = getFirestore(app);

const secondaryApp =
  getApps().find((a) => a.name === "Secondary") ||
  initializeApp(firebaseConfig, "Secondary");

export const secondaryAuth = getTabAuth(secondaryApp);
*/

import { initializeApp, getApps } from "firebase/app";
import { initializeAuth, getAuth, browserSessionPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

const app =
  getApps().find((a) => a.name === "[DEFAULT]") ||
  initializeApp(firebaseConfig);

// Per-tab session persistence (HMR / Fast Refresh safe)
function getTabAuth(targetApp) {
  try {
    return initializeAuth(targetApp, {
      persistence: browserSessionPersistence
    });
  } catch {
    return getAuth(targetApp);
  }
}

export const auth = getTabAuth(app);
export const db = getFirestore(app);

const secondaryApp =
  getApps().find((a) => a.name === "Secondary") ||
  initializeApp(firebaseConfig, "Secondary");

export const secondaryAuth = getTabAuth(secondaryApp);
