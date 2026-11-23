/* DATA LAYER — Firebase bootstrap. The ONLY file that initialises Firebase. */
(function () {
  const config = {
    apiKey: "AIzaSyCuzpw8gDmGazGRmPJFVw1mYbf-1TJnt9w",
    authDomain: "pnr-connect.firebaseapp.com",
    projectId: "pnr-connect",
    storageBucket: "pnr-connect.firebasestorage.app",
    messagingSenderId: "393668308108",
    appId: "1:393668308108:web:3cfca8254a58731aebdfa9",
    measurementId: "G-ZE1S40PVSZ"
  };
  if (!firebase.apps.length) firebase.initializeApp(config);

  const auth = firebase.auth();
  // Session-only sign-in; every sign-in call awaits `ready` first (unchanged behaviour).
  const ready = auth.setPersistence(firebase.auth.Auth.Persistence.SESSION)
    .catch((err) => console.warn("Could not set session persistence:", err));
  const db = firebase.firestore();
  db.settings({ experimentalAutoDetectLongPolling: true });

  window.BA = window.BA || {};
  BA.core = { auth, db, ready, FieldValue: firebase.firestore.FieldValue };
})();
