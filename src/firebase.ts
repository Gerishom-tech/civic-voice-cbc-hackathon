import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'

const firebaseConfig = {
  apiKey: "AIzaSyAJHeLpp5Cqt61HzmBhaxDfFpB5NaU9-0I",
  authDomain: "civic-voice-623fb.firebaseapp.com",
  projectId: "civic-voice-623fb",
  storageBucket: "civic-voice-623fb.firebasestorage.app",
  messagingSenderId: "33066192389",
  appId: "1:33066192389:web:085bf1c6ff986f0a58166c"
}

const app = initializeApp(firebaseConfig)
export const db = getFirestore(app)
export const auth = getAuth(app)