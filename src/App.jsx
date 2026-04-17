/* eslint-disable no-unused-vars */
// /* eslint-disable no-undef */
import { useEffect, useMemo, useRef, useState } from "react";
import { loadFirebaseClient } from "./firebaseClient";

const backendBaseUrl = "https://zidiflowke.onrender.com";
const successSoundPath = "/success.mp3";
const emptyMpesaSettings = {
  businessName: "",
  shortcode: "",
  consumerKey: "",
  consumerSecret: "",
  passkey: "",
  defaultAccountReference: "",
  defaultTransactionDesc: "",
  environment: "production",
};
const emptyMpesaSettingsMeta = {
  configured: false,
  hasConsumerSecret: false,
  hasPasskey: false,
  lastTestStatus: "idle",
  lastTestMessage: "",
  lastTestedAt: "",
};

const generateSessionId = () => {
  return Math.random().toString(36).substring(2) + Date.now();
};

function formatPhoneDisplay(phone) {
  if (!phone) return "—";

  const value = String(phone);

  if (value.length < 12) return value;

  return `+${value.slice(0, 5)}****${value.slice(-3)}`;
}

function formatAmount(amount) {
  if (amount === null || amount === undefined || amount === "") return "—";
  return new Intl.NumberFormat("en-KE").format(Number(amount));
}

function formatDateTimeLabel(value) {
  if (!value) return "Never tested";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function statusClasses(status) {
  if (status === "Complete") {
    return "border-emerald-400/30 bg-emerald-400/15 text-emerald-200";
  }

  if (status === "Cancelled") {
    return "border-red-400/30 bg-red-400/15 text-red-200";
  }

  return "border-amber-300/30 bg-amber-300/15 text-amber-100";
}

function Spinner() {
  return (
    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-900/30 border-t-slate-900" />
  );
}

function getFriendlyFirebaseError(error, mode = "general") {
  const code = error?.code || "";

  const messages = {
    "auth/invalid-credential":
      "Invalid Email or Password, Please check and try again.",
    "auth/invalid-email": "Invalid Email address, Please check and try again.",
    "auth/user-not-found":
      "No account exists with that Email address. Please Sign Up first.",
    "auth/wrong-password":
      "Invalid Email or Password, Please check and try again.",
    "auth/email-already-in-use":
      "Email already in use, Please Log in or Sign Up with a different Email address.",
    "auth/weak-password":
      "Password is too weak. Please use a stronger password.",
    "auth/missing-password": "Please enter your Password.",
    "auth/missing-email": "Please enter your Email address.",
    "auth/too-many-requests":
      "Too many attempts. Please wait a moment and try again.",
    "auth/network-request-failed":
      "Network error. Please check your internet connection and try again.",
  };

  if (messages[code]) {
    return messages[code];
  }

  if (mode === "login") {
    return "Unable to Log in right now. Please try again.";
  }

  if (mode === "signup") {
    return "Unable to Create account right now. Please try again.";
  }

  return "Something went wrong. Please try again.";
}

export default function MpesaDemoLanding() {
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("Ready.");
  const [messageType, setMessageType] = useState("idle");
  const [transactions, setTransactions] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState({
    visible: false,
    text: "",
    type: "success",
  });
  const [authLoading, setAuthLoading] = useState(false);

  const [user, setUser] = useState(null);
  const [selectedFilter, setSelectedFilter] = useState("Total");
  const [selectedDate, setSelectedDate] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mpesaSettings, setMpesaSettings] = useState(emptyMpesaSettings);
  const [mpesaSettingsMeta, setMpesaSettingsMeta] = useState(
    emptyMpesaSettingsMeta,
  );
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsTesting, setSettingsTesting] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  const pollingRef = useRef(null);
  const toastTimeoutRef = useRef(null);
  const successAudioRef = useRef(null);
  const historyRef = useRef(null);
  const sessionMismatchHandledRef = useRef(false);
  const firebaseClientRef = useRef(null);
  const firebaseClientPromiseRef = useRef(null);

  const getFirebaseClient = async () => {
    if (!firebaseClientPromiseRef.current) {
      firebaseClientPromiseRef.current = loadFirebaseClient();
    }

    const client = await firebaseClientPromiseRef.current;
    firebaseClientRef.current = client;
    return client;
  };

  const getCurrentAuthUser = () => firebaseClientRef.current?.auth?.currentUser ?? null;

  const showToast = (text, type = "success") => {
    setToast({
      visible: true,
      text,
      type,
    });

    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    toastTimeoutRef.current = setTimeout(() => {
      setToast({
        visible: false,
        text: "",
        type: "success",
      });
    }, 5500);
  };

  const claimSessionLock = async (currentUser) => {
    const { db, firestoreModule } = await getFirebaseClient();
    const sessionId = getOrCreateDeviceSessionId();
    const userRef = firestoreModule.doc(db, "users", currentUser.uid);

    await firestoreModule.setDoc(
      userRef,
      {
        email: currentUser.email || null,
        activeSession: sessionId,
      },
      { merge: true },
    );

    sessionMismatchHandledRef.current = false;
  };

  const clearSessionLock = async (currentUser) => {
    if (!currentUser?.uid) return;

    const { db, firestoreModule } = await getFirebaseClient();
    const currentSessionId = localStorage.getItem("deviceSessionId");
    if (!currentSessionId) return;

    const userRef = firestoreModule.doc(db, "users", currentUser.uid);
    const userSnap = await firestoreModule.getDoc(userRef);

    if (!userSnap.exists()) return;

    const data = userSnap.data();

    if (data.activeSession === currentSessionId) {
      await firestoreModule.updateDoc(userRef, {
        activeSession: firestoreModule.deleteField(),
      });
    }
  };

  const scrollToHistory = () => {
    const yOffset = -20; // tweak if needed
    const y =
      historyRef.current.getBoundingClientRect().top +
      window.pageYOffset +
      yOffset;

    window.scrollTo({ top: y, behavior: "smooth" });
  };

  const getOrCreateDeviceSessionId = () => {
    const existingSessionId = localStorage.getItem("deviceSessionId");

    if (existingSessionId) {
      return existingSessionId;
    }

    const newSessionId = generateSessionId();
    localStorage.setItem("deviceSessionId", newSessionId);
    return newSessionId;
  };

  const passwordMismatch =
    authMode === "signup" &&
    confirmPassword.length > 0 &&
    password !== confirmPassword;
  const hasSavedSecrets =
    mpesaSettingsMeta.hasConsumerSecret && mpesaSettingsMeta.hasPasskey;
  const hasPaymentConfig = mpesaSettingsMeta.configured;

  const hasAnyMpesaInput = Object.values(mpesaSettings).some((value) =>
    String(value || "").trim(),
  );

  const updateMpesaField = (field, value) => {
    setMpesaSettings((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const getMpesaPayload = () => ({
    businessName: mpesaSettings.businessName.trim(),
    shortcode: mpesaSettings.shortcode.trim(),
    consumerKey: mpesaSettings.consumerKey.trim(),
    consumerSecret: mpesaSettings.consumerSecret.trim(),
    passkey: mpesaSettings.passkey.trim(),
    defaultAccountReference: mpesaSettings.defaultAccountReference.trim(),
    defaultTransactionDesc: mpesaSettings.defaultTransactionDesc.trim(),
    environment: mpesaSettings.environment,
  });

  const validateMpesaPayload = ({ allowStoredSecrets = false } = {}) => {
    const payload = getMpesaPayload();

    if (!payload.businessName) {
      return "Business name is required.";
    }

    if (!payload.shortcode) {
      return "Shortcode is required.";
    }

    if (!payload.consumerKey) {
      return "Consumer Key is required.";
    }

    if (!payload.consumerSecret && !(allowStoredSecrets && hasSavedSecrets)) {
      return "Consumer Secret is required.";
    }

    if (!payload.passkey && !(allowStoredSecrets && hasSavedSecrets)) {
      return "Passkey is required.";
    }

    return "";
  };

  const createAuthorizedHeaders = async (currentUser = getCurrentAuthUser()) => {
    if (!currentUser) {
      throw new Error("You must be logged in to manage payment settings.");
    }

    const token = await currentUser.getIdToken();

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  const applyLoadedMpesaSettings = (settings) => {
    if (!settings) return;

    setMpesaSettings((current) => ({
      ...current,
      businessName: settings.businessName || "",
      shortcode: settings.shortcode || "",
      consumerKey: settings.consumerKey || "",
      consumerSecret: "",
      passkey: "",
      defaultAccountReference: settings.defaultAccountReference || "",
      defaultTransactionDesc: settings.defaultTransactionDesc || "",
      environment: settings.environment || "production",
    }));
    setMpesaSettingsMeta({
      configured: Boolean(settings.configured),
      hasConsumerSecret: Boolean(settings.hasConsumerSecret),
      hasPasskey: Boolean(settings.hasPasskey),
      lastTestStatus: settings.lastTestStatus || "idle",
      lastTestMessage: settings.lastTestMessage || "",
      lastTestedAt: settings.lastTestedAt || "",
    });
  };

  const loadMpesaSettings = async (currentUser = getCurrentAuthUser()) => {
    if (!currentUser) return;

    try {
      setSettingsLoading(true);
      const headers = await createAuthorizedHeaders(currentUser);
      const response = await fetch(`${backendBaseUrl}/settings/mpesa`, {
        headers,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Unable to load payment settings.");
      }

      applyLoadedMpesaSettings(data.settings);
      setSettingsMessage("");
    } catch (error) {
      setSettingsMessage(error.message || "Unable to load payment settings.");
    } finally {
      setSettingsLoading(false);
    }
  };

  const saveMpesaSettings = async (
    currentUser = getCurrentAuthUser(),
    { showSuccessToast: shouldShowSuccessToast = true } = {},
  ) => {
    const validationError = validateMpesaPayload({
      allowStoredSecrets: currentUser?.uid === user?.uid,
    });

    if (validationError) {
      throw new Error(validationError);
    }

    const headers = await createAuthorizedHeaders(currentUser);
    const response = await fetch(`${backendBaseUrl}/settings/mpesa`, {
      method: "POST",
      headers,
      body: JSON.stringify(getMpesaPayload()),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.details || data?.error || "Unable to save payment settings.",
      );
    }

    applyLoadedMpesaSettings(data.settings);
    setSettingsMessage(data.message || "Payment settings saved.");

    if (shouldShowSuccessToast) {
      showToast("M-Pesa settings saved successfully.", "success");
    }

    return data;
  };

  const testMpesaSettings = async (
    currentUser = getCurrentAuthUser(),
    { showSuccessToast: shouldShowSuccessToast = true } = {},
  ) => {
    const validationError = validateMpesaPayload({
      allowStoredSecrets: currentUser?.uid === user?.uid,
    });

    if (validationError) {
      throw new Error(validationError);
    }

    const headers = await createAuthorizedHeaders(currentUser);
    const response = await fetch(`${backendBaseUrl}/settings/mpesa/test`, {
      method: "POST",
      headers,
      body: JSON.stringify(getMpesaPayload()),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.details || data?.error || "Unable to test payment settings.",
      );
    }

    await loadMpesaSettings(currentUser);
    setSettingsMessage(data.message || "Connection successful.");

    if (shouldShowSuccessToast) {
      showToast(data.message || "M-Pesa connection successful.", "success");
    }

    return data;
  };

  const handleSaveSettings = async () => {
    try {
      setSettingsSaving(true);
      setSettingsMessage("");
      await saveMpesaSettings(getCurrentAuthUser());
    } catch (error) {
      const messageText =
        error.message || "Unable to save payment settings right now.";
      setSettingsMessage(messageText);
      showToast(messageText, "error");
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleTestSettings = async () => {
    try {
      setSettingsTesting(true);
      setSettingsMessage("");
      await testMpesaSettings(getCurrentAuthUser());
    } catch (error) {
      const messageText =
        error.message || "Unable to test payment settings right now.";
      setSettingsMessage(messageText);
      showToast(messageText, "error");
    } finally {
      setSettingsTesting(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();

    if (!email || !password) {
      showToast("Please enter both email and password.", "error");
      return;
    }

    if (password !== confirmPassword) {
      showToast("Passwords do not match.", "error");
      return;
    }

    if (hasAnyMpesaInput) {
      const paymentValidationError = validateMpesaPayload();

      if (paymentValidationError) {
        showToast(paymentValidationError, "error");
        return;
      }
    }

    try {
      setAuthLoading(true);

      const { auth, authModule } = await getFirebaseClient();
      const userCredential = await authModule.createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );

      let paymentSetupMessage = "";

      if (hasAnyMpesaInput) {
        try {
          await saveMpesaSettings(userCredential.user, {
            showSuccessToast: false,
          });
          const testResult = await testMpesaSettings(userCredential.user, {
            showSuccessToast: false,
          });
          paymentSetupMessage = testResult.message;
        } catch (paymentError) {
          paymentSetupMessage = `Account created, but payment connection needs review: ${
            paymentError.message || "connection test failed"
          }`;
        }
      }

      await authModule.sendEmailVerification(userCredential.user);

      await authModule.signOut(auth);

      setAuthMode("login");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setAuthMessage(
        paymentSetupMessage
          ? `Verify your email, then log in to continue. ${paymentSetupMessage}`
          : "",
      );

      showToast(
        "Account created. Please check your email and verify before logging in.",
        "success",
      );
    } catch (error) {
      const friendlyMessage = error?.code
        ? getFriendlyFirebaseError(error, "signup")
        : error.message || "Unable to Create account right now. Please try again.";
      setAuthMessage(friendlyMessage);
      showToast(friendlyMessage, "error");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!email || !password) {
      showToast("Please enter both email and password.", "error");
      return;
    }

    try {
      setAuthLoading(true);

      const deviceSessionId = getOrCreateDeviceSessionId();

      const sessionCheckResponse = await fetch(
        `${backendBaseUrl}/auth/check-session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            deviceSessionId,
          }),
        },
      );

      const sessionCheckData = await sessionCheckResponse.json();

      if (!sessionCheckResponse.ok) {
        throw new Error(sessionCheckData?.error || "Unable to verify session.");
      }

      if (!sessionCheckData.exists) {
        showToast(
          "No account exists with that email. Please sign up first.",
          "error",
        );
        return;
      }

      if (sessionCheckData.blocked) {
        showToast(
          "User is already Logged in into another device, please log out and try again.",
          "error",
        );
        return;
      }

      const { auth, authModule } = await getFirebaseClient();
      const userCredential = await authModule.signInWithEmailAndPassword(
        auth,
        email,
        password,
      );

      if (!userCredential.user.emailVerified) {
        await authModule.signOut(auth);
        showToast(
          "Please verify your email address before logging in.",
          "error",
        );
        return;
      }

      await claimSessionLock(userCredential.user);
      await loadMpesaSettings(userCredential.user);
      setAuthMessage("");
      showToast("Logged in successfully.", "success");
    } catch (error) {
      const friendlyMessage = getFriendlyFirebaseError(error, "login");
      showToast(friendlyMessage, "error");
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    const startAuthListener = async () => {
      try {
        const { auth, authModule } = await getFirebaseClient();

        if (!active) {
          return;
        }

        unsubscribe = authModule.onAuthStateChanged(auth, (currentUser) => {
          setUser(currentUser || null);
          setAuthReady(true);
          setHistoryLoading(false);

          if (!currentUser) {
            sessionMismatchHandledRef.current = false;
            setMpesaSettings(emptyMpesaSettings);
            setMpesaSettingsMeta(emptyMpesaSettingsMeta);
            setSettingsMessage("");
            setShowSettingsPanel(false);
          }
        });
      } catch (error) {
        if (active) {
          setAuthReady(true);
          setHistoryLoading(false);
          showToast("Unable to initialize secure services. Please refresh and try again.", "error");
        }
      }
    };

    startAuthListener();

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user?.uid) return undefined;

    let unsubscribe = () => {};
    let active = true;

    const watchUserSession = async () => {
      const { auth, authModule, db, firestoreModule } = await getFirebaseClient();

      if (!active) {
        return;
      }

      const userRef = firestoreModule.doc(db, "users", user.uid);

      unsubscribe = firestoreModule.onSnapshot(userRef, (userSnap) => {
        if (!userSnap.exists()) return;

        const data = userSnap.data();
        const currentSessionId = localStorage.getItem("deviceSessionId");

        if (
          data.activeSession &&
          currentSessionId &&
          data.activeSession !== currentSessionId &&
          !sessionMismatchHandledRef.current
        ) {
          sessionMismatchHandledRef.current = true;

          showToast(
            "User is already Logged in into another device, please log out and try again.",
            "error",
          );

          localStorage.removeItem("deviceSessionId");
          setTransactions([]);
          setAuthMessage("");

          setTimeout(() => {
            authModule.signOut(auth).catch(() => {});
          }, 1200);
        }
      });
    };

    watchUserSession().catch(() => {});

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user]);

  const handleDelete = async (id) => {
    try {
      const { db, firestoreModule } = await getFirebaseClient();
      await firestoreModule.deleteDoc(firestoreModule.doc(db, "transactions", id));
      showDeleteToast();
    } catch (error) {
      console.error("Delete error:", error);
      showToast(error.message || "Unable to delete transaction.", "error");
    }
  };

  const unlockSuccessAudio = async () => {
    try {
      if (!successAudioRef.current) return;

      successAudioRef.current.muted = true;
      await successAudioRef.current?.play()?.catch(() => {});
      successAudioRef.current.pause();
      successAudioRef.current.currentTime = 0;
      successAudioRef.current.muted = false;
    } catch (error) {
      // ignore unlock errors
    }
  };

  const handleLogout = async () => {
    try {
      setAuthLoading(true);

      await clearSessionLock(user);
      localStorage.removeItem("deviceSessionId");
      const { auth, authModule } = await getFirebaseClient();
      await authModule.signOut(auth);
      setTransactions([]);
      setHistoryError("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setAuthMessage("");
      showToast("Logged out successfully.", "success");
    } catch (error) {
      showToast("Unable to Sign out right now. Please try again.", "error");
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    if (!authReady) return undefined;

    if (!user?.uid) {
      setTransactions([]);
      setHistoryLoading(false);
      return undefined;
    }

    let unsubscribe = () => {};
    let active = true;

    setHistoryLoading(true);

    const watchTransactions = async () => {
      const { db, firestoreModule } = await getFirebaseClient();

      if (!active) {
        return;
      }

      const transactionsQuery = firestoreModule.query(
        firestoreModule.collection(db, "transactions"),
        firestoreModule.where("uid", "==", user.uid),
        firestoreModule.orderBy("date", "desc"),
        firestoreModule.orderBy("time", "desc"),
        firestoreModule.limit(50),
      );

      unsubscribe = firestoreModule.onSnapshot(
        transactionsQuery,
        (snapshot) => {
          const rows = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));

          setTransactions(rows);
          setHistoryError("");
          setHistoryLoading(false);
        },
        (error) => {
          setHistoryLoading(false);
          setHistoryError(error.message || "Unable to load transaction history.");
        },
      );
    };

    watchTransactions().catch((error) => {
      if (active) {
        setHistoryLoading(false);
        setHistoryError(error.message || "Unable to load transaction history.");
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user?.uid) return;

    let cancelled = false;

    const syncSettings = async () => {
      try {
        setSettingsLoading(true);
        const token = await user.getIdToken();
        const response = await fetch(`${backendBaseUrl}/settings/mpesa`, {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error || "Unable to load payment settings.");
        }

        if (!cancelled) {
          applyLoadedMpesaSettings(data.settings);
          setSettingsMessage("");
        }
      } catch (error) {
        if (!cancelled) {
          setSettingsMessage(
            error.message || "Unable to load payment settings.",
          );
        }
      } finally {
        if (!cancelled) {
          setSettingsLoading(false);
        }
      }
    };

    syncSettings();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  useEffect(() => {
    successAudioRef.current = new Audio(successSoundPath);
    successAudioRef.current.preload = "none";

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const showSuccessToast = (payload) => {
    const toastText = `${payload.mpesaCode || "Payment"} Confirmed You have received Ksh.${formatAmount(payload.amount)} from account ${payload.phone} ✅`;

    showToast(toastText, "success");

    if (successAudioRef.current) {
      successAudioRef.current.currentTime = 0;
      successAudioRef.current.play().catch((error) => {
        console.error("Audio play failed:", error);
      });
    }
  };

  const showDeleteToast = () => {
    showToast("⛔ Transaction Deleted ⛔", "delete");
  };

  const summary = useMemo(() => {
    const total = transactions.length;
    const completed = transactions.filter(
      (item) => item.status === "Complete",
    ).length;
    const cancelled = transactions.filter(
      (item) => item.status === "Cancelled",
    ).length;

    return { total, completed, cancelled };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    let filtered = transactions;

    if (selectedFilter === "Complete") {
      filtered = filtered.filter((item) => item.status === "Complete");
    } else if (selectedFilter === "Cancelled") {
      filtered = filtered.filter((item) => item.status === "Cancelled");
    }

    if (selectedDate) {
      filtered = filtered.filter((item) => item.date === selectedDate);
    }

    return filtered;
  }, [transactions, selectedFilter, selectedDate]);

  const isSettingsCollapsed = Boolean(user) && !showSettingsPanel;

  const handleSubmit = async (e) => {
    e.preventDefault();
    await unlockSuccessAudio();

    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    setMessageType("idle");
    setMessage("");

    if (!phone || !amount) {
      setMessageType("error");
      setMessage("Please enter both phone number and amount.");
      return;
    }

    try {
      setLoading(true);
      setMessage("Sending payment prompt...");

      if (!user?.uid) {
        setMessageType("error");
        setMessage("You must be logged in to send a payment prompt.");
        return;
      }

      if (!hasPaymentConfig) {
        setMessageType("error");
        setMessage("Complete setup and test your connection first.");
        return;
      }

      const headers = await createAuthorizedHeaders(user);

      const response = await fetch(`${backendBaseUrl}/stkpush`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          phone,
          amount: Number(amount),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.details?.errorMessage ||
            data?.details?.error ||
            data?.error ||
            "Failed to send payment prompt.",
        );
      }

      const checkoutRequestID = data.checkoutRequestID;

      setMessageType("idle");
      setMessage("Waiting for confirmation...");

      pollingRef.current = setInterval(async () => {
        try {
          const statusResponse = await fetch(
            `${backendBaseUrl}/status/${checkoutRequestID}`,
            { headers },
          );

          const statusData = await statusResponse.json();

          if (!statusResponse.ok) {
            throw new Error(
              statusData?.error || "Failed to fetch payment status.",
            );
          }

          if (statusData.status === "Pending") {
            setMessageType("idle");
            setMessage("Waiting for confirmation...");
            return;
          }

          if (statusData.status === "Complete") {
            clearInterval(pollingRef.current);
            setLoading(false);
            setMessageType("success");
            setMessage(
              `Payment complete. Receipt: ${statusData.mpesaCode || "N/A"}`,
            );
            showSuccessToast(statusData);
            setPhone("");
            setAmount("");
            return;
          }

          if (statusData.status === "Cancelled") {
            clearInterval(pollingRef.current);
            setLoading(false);
            setMessageType("error");
            setMessage("Payment cancelled.");
          }
        } catch (err) {
          clearInterval(pollingRef.current);
          setLoading(false);
          setMessageType("error");
          setMessage(err.message || "Unable to check payment status.");
        }
      }, 3000);
    } catch (error) {
      setLoading(false);
      setMessageType("error");
      setMessage(error.message || "Something went wrong.");
    }
  };

  return (
    <div className="min-h-screen select-none bg-[radial-gradient(circle_at_top,_rgba(34,197,94,0.18),_transparent_35%),linear-gradient(135deg,#04130a_0%,#071d10_45%,#0c2a18_100%)] text-white">
      <div
        className={`pointer-events-none fixed left-1/2 top-4 z-50 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 transition-all duration-500 ${
          toast.visible
            ? "translate-y-0 opacity-100"
            : "-translate-y-6 opacity-0"
        }`}
      >
        <div
          className={`rounded-3xl border px-4 py-4 shadow-2xl shadow-black/30 backdrop-blur-xl sm:px-5 ${
            toast.type === "delete"
              ? "border-red-400/30 bg-red-500/20"
              : toast.type === "error"
                ? "border-red-400/30 bg-red-500/15"
                : "border-white/20 bg-white/10"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-lg text-emerald-100">
              {toast.type === "delete"
                ? "⛔"
                : toast.type === "error"
                  ? "⚠️"
                  : "✅"}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-100/80">
                {toast.type === "delete"
                  ? "Deleted"
                  : toast.type === "error"
                    ? "Error"
                    : "SUCCESS"}
              </p>
              <p className="mt-1 text-sm leading-6 text-white/90">
                {toast.text}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
        <header className="mb-10 flex flex-col items-center gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full text-center lg:w-auto lg:text-left">
            <div className="inline-flex items-center justify-center mx-auto gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200 backdrop-blur-xl">
              ZidiFLow
            </div>
          </div>
        </header>
        <div className="flex flex-col items-center justify-center gap-4 px-0 py-4 sm:p-8">
          {user ? (
            <>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <div className="max-w-full break-all rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-center text-sm text-white/80 backdrop-blur-xl">
                  {user.email}
                </div>
              </div>
              <button
                onClick={handleLogout}
                disabled={authLoading}
                className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {authLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <Spinner />
                    Log out
                  </span>
                ) : (
                  "Log out"
                )}
              </button>
            </>
          ) : (
            <div className="flex w-full max-w-md flex-col gap-3">
              <div className="flex rounded-2xl border border-white/20 bg-white/10 p-1 backdrop-blur-xl">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => {
                    setAuthMode("login");
                    setEmail("");
                    setPassword("");
                    setConfirmPassword("");
                    setShowPassword(false);
                    setAuthMessage("");
                  }}
                  className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-70 ${
                    authMode === "login"
                      ? "bg-white text-slate-900"
                      : "text-white/75"
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => {
                    setAuthMode("signup");
                    setEmail("");
                    setPassword("");
                    setConfirmPassword("");
                    setShowPassword(false);
                    setAuthMessage("");
                  }}
                  className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-70 ${
                    authMode === "signup"
                      ? "bg-white text-slate-900"
                      : "text-white/75"
                  }`}
                >
                  Sign up
                </button>
              </div>

              <form
                onSubmit={authMode === "signup" ? handleSignUp : handleLogin}
                className="flex flex-col gap-3"
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  disabled={authLoading}
                  className="select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none backdrop-blur-xl disabled:cursor-not-allowed disabled:opacity-70"
                />

                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    disabled={authLoading}
                    className={`w-full select-text rounded-2xl bg-white/10 px-4 py-3 pr-12 text-sm text-white placeholder:text-white/40 outline-none backdrop-blur-xl disabled:cursor-not-allowed disabled:opacity-70 ${
                      passwordMismatch
                        ? "border border-red-400/60 focus:border-red-400"
                        : "border border-white/20 focus:border-emerald-400/40"
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 transition hover:text-white"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          d="M1.5 12s4-7.5 10.5-7.5S22.5 12 22.5 12s-4 7.5-10.5 7.5S1.5 12 1.5 12Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                        />
                      </svg>
                    ) : (
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          d="M2 2l20 20"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        <path
                          d="M10.7 6.3A9.7 9.7 0 0 1 12 6c6.5 0 10.5 6 10.5 6a17.7 17.7 0 0 1-4.2 4.7"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                        />
                        <path
                          d="M6.1 6.1A17.7 17.7 0 0 0 1.5 12s4 7.5 10.5 7.5c1.5 0 2.9-.3 4.1-.8"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                        />
                      </svg>
                    )}
                  </button>
                </div>

                {authMode === "signup" && (
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      disabled={authLoading}
                      className={`w-full select-text rounded-2xl bg-white/10 px-4 py-3 pr-12 text-sm text-white placeholder:text-white/40 outline-none backdrop-blur-xl disabled:cursor-not-allowed disabled:opacity-70 ${
                        passwordMismatch
                          ? "border border-red-400/60 focus:border-red-400"
                          : "border border-white/20 focus:border-emerald-400/40"
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 transition hover:text-white"
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <path
                            d="M1.5 12s4-7.5 10.5-7.5S22.5 12 22.5 12s-4 7.5-10.5 7.5S1.5 12 1.5 12Z"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          />
                        </svg>
                      ) : (
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <path
                            d="M2 2l20 20"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                          />
                          <path
                            d="M10.7 6.3A9.7 9.7 0 0 1 12 6c6.5 0 10.5 6 10.5 6a17.7 17.7 0 0 1-4.2 4.7"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          />
                          <path
                            d="M6.1 6.1A17.7 17.7 0 0 0 1.5 12s4 7.5 10.5 7.5c1.5 0 2.9-.3 4.1-.8"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          />
                        </svg>
                      )}
                    </button>
                  </div>
                )}

                {authMode === "signup" && passwordMismatch && (
                  <p className="text-sm text-red-300">
                    Passwords do not match.
                  </p>
                )}

                {authMode === "signup" && (
                  <div className="space-y-4 rounded-[1.6rem] border border-white/15 bg-black/20 p-4 backdrop-blur-xl">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200/80">
                          Live Payments Setup
                        </p>
                        <h3 className="mt-1 text-base font-semibold text-white">
                          Configure M-Pesa during sign up
                        </h3>
                      </div>
                      <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-white/60">
                        Optional
                      </span>
                    </div>

                    <p className="text-sm leading-6 text-white/70">
                      Add your credentials now or finish this later in
                      Settings.
                    </p>

                    <input
                      type="text"
                      value={mpesaSettings.businessName}
                      onChange={(e) =>
                        updateMpesaField("businessName", e.target.value)
                      }
                      placeholder="Business name"
                      disabled={authLoading}
                      className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40"
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                      <select
                        value={mpesaSettings.environment}
                        onChange={(e) =>
                          updateMpesaField("environment", e.target.value)
                        }
                        disabled={authLoading}
                        className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white outline-none transition focus:border-emerald-400/40"
                      >
                        <option value="production" className="bg-slate-950">
                          Production (Live)
                        </option>
                        <option value="sandbox" className="bg-slate-950">
                          Sandbox (Test)
                        </option>
                      </select>

                      <input
                        type="text"
                        value={mpesaSettings.shortcode}
                        onChange={(e) =>
                          updateMpesaField("shortcode", e.target.value)
                        }
                        placeholder="PayBill / Till shortcode"
                        disabled={authLoading}
                        className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40"
                      />
                    </div>

                    <input
                      type="text"
                      value={mpesaSettings.consumerKey}
                      onChange={(e) =>
                        updateMpesaField("consumerKey", e.target.value)
                      }
                      placeholder="Consumer Key"
                      disabled={authLoading}
                      className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40"
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="password"
                        value={mpesaSettings.consumerSecret}
                        onChange={(e) =>
                          updateMpesaField("consumerSecret", e.target.value)
                        }
                        placeholder="Consumer Secret"
                        disabled={authLoading}
                        className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40"
                      />

                      <input
                        type="password"
                        value={mpesaSettings.passkey}
                        onChange={(e) =>
                          updateMpesaField("passkey", e.target.value)
                        }
                        placeholder="LNM Passkey"
                        disabled={authLoading}
                        className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={mpesaSettings.defaultAccountReference}
                        onChange={(e) =>
                          updateMpesaField(
                            "defaultAccountReference",
                            e.target.value,
                          )
                        }
                        placeholder="Default account reference"
                        disabled={authLoading}
                        className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40"
                      />

                      <input
                        type="text"
                        value={mpesaSettings.defaultTransactionDesc}
                        onChange={(e) =>
                          updateMpesaField(
                            "defaultTransactionDesc",
                            e.target.value,
                          )
                        }
                        placeholder="Default transaction description"
                        disabled={authLoading}
                        className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400/40"
                      />
                    </div>

                    <p className="text-xs leading-5 text-white/55">
                      Get these values from Daraja. Secrets are stored
                      encrypted.
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {authLoading ? (
                    <span className="inline-flex items-center gap-2">
                      <Spinner />
                      {authMode === "signup"
                        ? "Creating account..."
                        : "Logging in..."}
                    </span>
                  ) : authMode === "signup" ? (
                    "Create account"
                  ) : (
                    "Log in"
                  )}
                </button>
              </form>

              {authMessage && (
                <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white/80 backdrop-blur-xl">
                  {authMessage}
                </div>
              )}
            </div>
          )}
        </div>

        <div
          className={`grid gap-6 lg:gap-8 ${
            isSettingsCollapsed
              ? "xl:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]"
              : "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
          }`}
        >
          <section className="min-w-0 rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7">
            <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-medium text-emerald-200">Settings</p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  Payment setup
                </h2>
              </div>
              <div
                className={`w-full rounded-2xl border px-3 py-2 text-xs font-medium sm:w-auto ${
                  hasPaymentConfig
                    ? "border-emerald-300/20 bg-emerald-400/10 text-emerald-100"
                    : "border-amber-300/20 bg-amber-400/10 text-amber-100"
                }`}
              >
                <div className="flex flex-col items-center gap-2 sm:items-end">
                  <span>{hasPaymentConfig ? "Configured" : "Needs setup"}</span>
                  {user && (
                    <button
                      type="button"
                      onClick={() => setShowSettingsPanel((current) => !current)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white/15 sm:w-auto"
                      title={
                        showSettingsPanel
                          ? "Hide payment settings"
                          : "Open payment settings"
                      }
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className="shrink-0"
                      >
                        <path
                          d="M10.3 2.8h3.4l.5 2.1a7.6 7.6 0 0 1 1.7.7l1.9-1.1 2.4 2.4-1.1 1.9c.3.6.5 1.1.7 1.7l2.1.5v3.4l-2.1.5a7.6 7.6 0 0 1-.7 1.7l1.1 1.9-2.4 2.4-1.9-1.1a7.6 7.6 0 0 1-1.7.7l-.5 2.1h-3.4l-.5-2.1a7.6 7.6 0 0 1-1.7-.7l-1.9 1.1-2.4-2.4 1.1-1.9a7.6 7.6 0 0 1-.7-1.7l-2.1-.5v-3.4l2.1-.5c.2-.6.4-1.1.7-1.7L3.9 6.9l2.4-2.4 1.9 1.1c.6-.3 1.1-.5 1.7-.7l.4-2.1Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                        <circle
                          cx="12"
                          cy="12"
                          r="3"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                      </svg>
                      {showSettingsPanel ? "Hide settings" : "Show settings"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {user ? (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                      Last test
                    </p>
                    <p className="mt-2 text-sm text-white/85">
                      {formatDateTimeLabel(mpesaSettingsMeta.lastTestedAt)}
                    </p>
                    <p
                      className={`mt-2 text-sm ${
                        mpesaSettingsMeta.lastTestStatus === "success"
                          ? "text-emerald-300"
                          : mpesaSettingsMeta.lastTestStatus === "error"
                            ? "text-red-300"
                            : "text-white/55"
                      }`}
                    >
                      {mpesaSettingsMeta.lastTestMessage ||
                        "Run a test after saving your credentials."}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                      Security
                    </p>
                    <p className="mt-2 text-sm leading-6 text-white/80">
                      Secrets stay hidden in the UI and encrypted on the server.
                    </p>
                  </div>
                </div>

                {!showSettingsPanel && (
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/75">
                    Settings are hidden. Open them only when you need to update
                    Daraja credentials.
                  </div>
                )}

                {showSettingsPanel && (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="mb-2 block text-sm font-medium text-white/85">
                          Business Name
                        </label>
                        <input
                          type="text"
                          value={mpesaSettings.businessName}
                          onChange={(e) =>
                            updateMpesaField("businessName", e.target.value)
                          }
                          disabled={
                            settingsLoading || settingsSaving || settingsTesting
                          }
                          placeholder="ZidiFlow Limited"
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-white/85">
                          Environment
                        </label>
                        <select
                          value={mpesaSettings.environment}
                          onChange={(e) =>
                            updateMpesaField("environment", e.target.value)
                          }
                          disabled={
                            settingsLoading || settingsSaving || settingsTesting
                          }
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        >
                          <option value="production" className="bg-slate-950">
                            Production (Live)
                          </option>
                          <option value="sandbox" className="bg-slate-950">
                            Sandbox (Test)
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-white/85">
                          Shortcode
                        </label>
                        <input
                          type="text"
                          value={mpesaSettings.shortcode}
                          onChange={(e) =>
                            updateMpesaField("shortcode", e.target.value)
                          }
                          disabled={
                            settingsLoading || settingsSaving || settingsTesting
                          }
                          placeholder="174379"
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-white/85">
                          Consumer Key
                        </label>
                        <input
                          type="text"
                          value={mpesaSettings.consumerKey}
                          onChange={(e) =>
                            updateMpesaField("consumerKey", e.target.value)
                          }
                          disabled={
                            settingsLoading || settingsSaving || settingsTesting
                          }
                          placeholder="Consumer Key"
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-white/85">
                          Consumer Secret
                        </label>
                        <input
                          type="password"
                          value={mpesaSettings.consumerSecret}
                          onChange={(e) =>
                            updateMpesaField("consumerSecret", e.target.value)
                          }
                          disabled={
                            settingsLoading || settingsSaving || settingsTesting
                          }
                          placeholder={
                            mpesaSettingsMeta.hasConsumerSecret
                              ? "Saved securely. Enter only to replace."
                              : "Consumer Secret"
                          }
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-white/85">
                          LNM Passkey
                        </label>
                        <input
                          type="password"
                          value={mpesaSettings.passkey}
                          onChange={(e) =>
                            updateMpesaField("passkey", e.target.value)
                          }
                          disabled={
                            settingsLoading || settingsSaving || settingsTesting
                          }
                          placeholder={
                            mpesaSettingsMeta.hasPasskey
                              ? "Saved securely. Enter only to replace."
                              : "LNM Passkey"
                          }
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-white/85">
                          Default Account Reference
                        </label>
                        <input
                          type="text"
                          value={mpesaSettings.defaultAccountReference}
                          onChange={(e) =>
                            updateMpesaField(
                              "defaultAccountReference",
                              e.target.value,
                            )
                          }
                          disabled={
                            settingsLoading || settingsSaving || settingsTesting
                          }
                          placeholder="Invoice / Business reference"
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-medium text-white/85">
                          Default Transaction Description
                        </label>
                        <input
                          type="text"
                          value={mpesaSettings.defaultTransactionDesc}
                          onChange={(e) =>
                            updateMpesaField(
                              "defaultTransactionDesc",
                              e.target.value,
                            )
                          }
                          disabled={
                            settingsLoading || settingsSaving || settingsTesting
                          }
                          placeholder="Customer payment"
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/75">
                      Paste your Daraja app credentials here. Use `Production`
                      for live money and `Sandbox` while testing.
                    </div>

                    {settingsMessage && (
                      <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80">
                        {settingsMessage}
                      </div>
                    )}

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={handleSaveSettings}
                        disabled={
                          settingsLoading || settingsSaving || settingsTesting
                        }
                        className="flex-1 rounded-2xl bg-white px-4 py-4 text-sm font-semibold text-slate-900 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {settingsSaving ? (
                          <span className="inline-flex items-center gap-2">
                            <Spinner />
                            Saving...
                          </span>
                        ) : (
                          "Save Settings"
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleTestSettings}
                        disabled={
                          settingsLoading || settingsSaving || settingsTesting
                        }
                        className="flex-1 rounded-2xl border border-white/20 bg-white/10 px-4 py-4 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {settingsTesting ? (
                          <span className="inline-flex items-center gap-2">
                            <Spinner />
                            Testing...
                          </span>
                        ) : (
                          "Test Connection"
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-black/20 p-5 text-sm leading-7 text-white/75">
                Log in to save and test your M-Pesa credentials.
              </div>
            )}
          </section>

          <section className="min-w-0 rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7">
            <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-medium text-emerald-200">
                  Payments
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  Request payment
                </h2>
              </div>
              <div className="w-full rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-center text-xs font-medium text-emerald-100 sm:w-auto">
                Ready
              </div>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit}>
              <div>
                <label className="mb-2 block text-sm font-medium text-white/85">
                  M-Pesa Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="254712345678"
                  className="w-full select-text rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-white/85">
                  Payment Amount (KES)
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="100"
                  className="w-full select-text rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !user || !hasPaymentConfig}
                className="mt-3 flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-400 to-green-500 px-4 py-4 text-base font-semibold text-slate-950 transition hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? "Processing..." : "Request Payment"}
              </button>
            </form>

            <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-4">
              {!hasPaymentConfig && (
                <p className="mb-3 text-sm leading-6 text-amber-200">
                  Complete setup before requesting payment.
                </p>
              )}
              <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                Status
              </p>
              <p
                className={`mt-2 text-sm leading-6 ${
                  messageType === "error"
                    ? "text-red-300"
                    : messageType === "success"
                      ? "text-emerald-300"
                      : "text-white/80"
                }`}
              >
                {message}
              </p>
            </div>
          </section>

          <section
            ref={historyRef}
            className="min-w-0 rounded-[2rem] border border-white/20 bg-white/10 p-5 shadow-[0_10px_40px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-6 xl:col-span-2"
          >
            <div className="mb-6 flex flex-col gap-3">
              <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                <div className="text-center sm:text-left">
                  <p className="text-sm font-medium text-emerald-200">
                    Recent activity
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold text-white">
                    History
                  </h2>
                </div>
                <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white/80">
                  {historyLoading
                    ? "Loading..."
                    : historyError
                      ? "History unavailable"
                      : `${filteredTransactions.length} records`}
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="w-full sm:w-auto">
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                      Filter by status
                    </label>
                    <select
                      value={selectedFilter}
                      onChange={(e) => setSelectedFilter(e.target.value)}
                      className="w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xl transition focus:border-emerald-400/40 sm:w-[180px]"
                    >
                      <option value="Total" className="bg-slate-900 text-white">
                        Total
                      </option>
                      <option
                        value="Complete"
                        className="bg-slate-900 text-white"
                      >
                        Complete
                      </option>
                      <option
                        value="Cancelled"
                        className="bg-slate-900 text-white"
                      >
                        Cancelled
                      </option>
                    </select>
                  </div>

                  <div className="w-full sm:w-auto">
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                      Filter by date
                    </label>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-full select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xl transition focus:border-emerald-400/40 sm:w-[220px]"
                    />
                  </div>
                </div>

                {(selectedDate || selectedFilter !== "Total") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate("");
                      setSelectedFilter("Total");
                    }}
                    className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/15"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-white/20 bg-white/10 shadow-xl backdrop-blur-xl">
              <div className="hidden lg:grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr] gap-2 border-b border-white/15 bg-white/10 px-4 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                <div>Date</div>
                <div>Time</div>
                <div>Phone</div>
                <div>Amount</div>
                <div>M-Pesa Code</div>
                <div>Status</div>
              </div>

              <div className="max-h-[480px] overflow-y-auto">
                {historyLoading ? (
                  <div className="p-6 text-sm text-white/60">
                    Loading history...
                  </div>
                ) : historyError ? (
                  <div className="p-6 text-sm text-red-200">{historyError}</div>
                ) : filteredTransactions.length === 0 ? (
                  <div className="p-6 text-sm text-white/60">
                    No transactions found.
                  </div>
                ) : (
                  <>
                    <div className="hidden lg:block">
                      {filteredTransactions.map((item) => (
                        <div
                          key={item.id}
                          className="grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr] gap-3 border-b border-white/5 px-4 py-4 text-sm text-white/85"
                        >
                          <div className="text-white/70">
                            {item.date || "—"}
                          </div>
                          <div className="text-white/70">
                            {item.time || "—"}
                          </div>
                          <div>{formatPhoneDisplay(item.phone)}</div>
                          <div>KES {formatAmount(item.amount)}</div>
                          <div className="font-medium text-emerald-100">
                            {item.mpesaCode || "—"}
                          </div>
                          <div>
                            <span
                              className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${statusClasses(item.status)}`}
                            >
                              {item.status || "Pending"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3 lg:hidden p-2">
                      {filteredTransactions.map((item) => (
                        <article
                          key={item.id}
                          className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm"
                        >
                          <div className="mb-1 text-xs uppercase tracking-wide text-white/50">
                            {item.date || "—"} • {item.time || "—"}
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-white/85">
                            <div className="text-[11px] text-white/60">
                              Phone
                            </div>
                            <div>{formatPhoneDisplay(item.phone)}</div>
                            <div className="text-[11px] text-white/60">
                              Amount
                            </div>
                            <div>KES {formatAmount(item.amount)}</div>
                            <div className="text-[11px] text-white/60">
                              M-Pesa Code
                            </div>
                            <div className="font-medium text-emerald-100">
                              {item.mpesaCode || "—"}
                            </div>
                            <div className="text-[11px] text-white/60">
                              Status
                            </div>
                            <div>
                              <span
                                className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${statusClasses(item.status)}`}
                              >
                                {item.status || "Pending"}
                              </span>
                            </div>
                            <div className="col-span-2 mt-2 flex justify-end">
                              <button
                                onClick={() => handleDelete(item.id)}
                                className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60 hover:bg-red-500/20 hover:text-red-300 transition"
                              >
                                🗑 Delete
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
