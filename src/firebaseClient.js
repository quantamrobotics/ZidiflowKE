const firebaseConfig = {
  apiKey: "AIzaSyB3ih9iKWYvV5slfMGTn4zvN_mENKnEWU4",
  authDomain: "zidiflowke.firebaseapp.com",
  projectId: "zidiflowke",
  storageBucket: "zidiflowke.firebasestorage.app",
  messagingSenderId: "367516689185",
  appId: "1:367516689185:web:8486692ba5fa74a95c1460",
};

let firebaseClientPromise;
let firebaseAuthClientPromise;
let firebaseAppPromise;

function loadFirebaseApp() {
  if (!firebaseAppPromise) {
    firebaseAppPromise = import("firebase/app").then((appModule) => ({
      appModule,
      firebaseApp: appModule.getApps().length
        ? appModule.getApp()
        : appModule.initializeApp(firebaseConfig),
    }));
  }

  return firebaseAppPromise;
}

export function loadFirebaseAuthClient() {
  if (!firebaseAuthClientPromise) {
    firebaseAuthClientPromise = Promise.all([
      loadFirebaseApp(),
      import("firebase/auth"),
    ]).then(([{ firebaseApp }, authModule]) => {
      const auth = authModule.getAuth(firebaseApp);

      return {
        auth,
        authModule,
      };
    });
  }

  return firebaseAuthClientPromise;
}

export function loadFirebaseClient() {
  if (!firebaseClientPromise) {
    firebaseClientPromise = Promise.all([
      loadFirebaseAuthClient(),
      loadFirebaseApp(),
      import("firebase/firestore"),
    ]).then(([authClient, { firebaseApp }, firestoreModule]) => {
      let db;
      try {
        db = firestoreModule.initializeFirestore(firebaseApp, {
          localCache: firestoreModule.persistentLocalCache({
            tabManager: firestoreModule.persistentMultipleTabManager()
          })
        });
      } catch (e) {
        db = firestoreModule.getFirestore(firebaseApp);
      }

      return {
        ...authClient,
        db,
        firestoreModule,
      };
    });
  }

  return firebaseClientPromise;
}
