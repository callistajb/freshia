import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApps, initializeApp } from "firebase/app";
import * as firebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { Platform } from "react-native";

// Konfigurasi publik Firebase Client SDK dibaca dari environment (.env / EAS Env)
// Keamanan akses data tetap ditegakkan melalui Firebase Auth ID Token & firestore.rules
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "build-placeholder",
  authDomain:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    "freshia-5.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "freshia-5",
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    "freshia-5.firebasestorage.app",
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "871076206639",
  appId:
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID ||
    "1:871076206639:web:299fdffd1c7b0447608eda",
  measurementId:
    process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-P4WPKLE1LF",
};

if (!process.env.EXPO_PUBLIC_FIREBASE_API_KEY) {
  console.warn(
    "[Firebase] EXPO_PUBLIC_FIREBASE_API_KEY belum diatur di .env (salin dari .env.example).",
  );
}

// Initialize Firebase (aman terhadap Fast Refresh)
const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

// Database Firestore
export const db = getFirestore(app);

// Authentication dengan persistence AsyncStorage di Native (Android/iOS) agar sesi login tidak hilang
let authInstance: firebaseAuth.Auth;
if (Platform.OS !== "web") {
  try {
    const getRNPersistence = (firebaseAuth as any).getReactNativePersistence;
    authInstance =
      typeof getRNPersistence === "function"
        ? firebaseAuth.initializeAuth(app, {
            persistence: getRNPersistence(AsyncStorage),
          })
        : firebaseAuth.getAuth(app);
  } catch {
    authInstance = firebaseAuth.getAuth(app);
  }
} else {
  authInstance = firebaseAuth.getAuth(app);
}
export const auth = authInstance;

// Storage
export const storage = getStorage(app);
