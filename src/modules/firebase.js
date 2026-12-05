import { initializeApp } from 'firebase/app';
import { getAnalytics } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  arrayUnion,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
  addDoc,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAUws3Ter92GVQPe5b-U4JUUcbOxXYK8cI',
  authDomain: 'ipl-pro-dccb5.firebaseapp.com',
  projectId: 'ipl-pro-dccb5',
  storageBucket: 'ipl-pro-dccb5.firebasestorage.app',
  messagingSenderId: '795875131955',
  appId: '1:795875131955:web:ee87c47ee73069c1391946',
  measurementId: 'G-9N3VGVXLCP',
};

const app = initializeApp(firebaseConfig);
let analytics = null;
try {
  analytics = getAnalytics(app);
} catch {
  // Analytics can fail in offline/sandboxed WebViews
}

const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

window.firebaseAuth = auth;
window.firebaseDb = db;
window.firebaseProviders = { google: googleProvider };
window.doc = doc;
window.setDoc = setDoc;
window.getDoc = getDoc;
window.updateDoc = updateDoc;
window.arrayUnion = arrayUnion;
window.collection = collection;
window.query = query;
window.orderBy = orderBy;
window.limit = limit;
window.getDocs = getDocs;
window.onSnapshot = onSnapshot;
window.serverTimestamp = serverTimestamp;
window.addDoc = addDoc;

export {
  app,
  analytics,
  auth,
  db,
  googleProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  arrayUnion,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
  addDoc,
};
