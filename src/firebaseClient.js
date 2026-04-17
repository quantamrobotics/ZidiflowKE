const firebaseConfig = {
  apiKey: "AIzaSyB3ih9iKWYvV5slfMGTn4zvN_mENKnEWU4",
  authDomain: "zidiflowke.firebaseapp.com",
  projectId: "zidiflowke",
  storageBucket: "zidiflowke.firebasestorage.app",
  messagingSenderId: "367516689185",
  appId: "1:367516689185:web:8486692ba5fa74a95c1460",
};

let firebaseClientPromise;

export function loadFirebaseClient() {
  if (!firebaseClientPromise) {
    firebaseClientPromise = Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
      import("firebase/firestore"),
    ]).then(([appModule, authModule, firestoreModule]) => {
      const firebaseApp = appModule.initializeApp(firebaseConfig);
      const auth = authModule.getAuth(firebaseApp);
      const db = firestoreModule.getFirestore(firebaseApp);

      return {
        auth,
        db,
        authModule,
        firestoreModule,
      };
    });
  }

  return firebaseClientPromise;
}
