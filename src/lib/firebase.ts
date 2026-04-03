// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDLv7fa42o0TTrlIW611avGR2QU6Jyhjpo",
  authDomain: "adaptivelesson.firebaseapp.com",
  projectId: "adaptivelesson",
  storageBucket: "adaptivelesson.firebasestorage.app",
  messagingSenderId: "555158150614",
  appId: "1:555158150614:web:799cb007ae46cbe0201877"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
