/* eslint-disable no-unused-vars */
// /* eslint-disable no-undef */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  History,
  Loader2,
  LogOut,
  Pencil,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  User,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { loadFirebaseAuthClient, loadFirebaseClient } from "./firebaseClient";

const backendBaseUrl =
  import.meta.env.VITE_BACKEND_BASE_URL?.replace(/\/$/, "");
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

function normalizeMpesaPhone(phone) {
  let cleaned = String(phone || "").replace(/\D/g, "");

  if (cleaned.startsWith("0")) {
    cleaned = `254${cleaned.substring(1)}`;
  } else if (cleaned.startsWith("7") || cleaned.startsWith("1")) {
    cleaned = `254${cleaned}`;
  }

  return cleaned;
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

function parseTransactionDate(value) {
  if (!value) return null;

  const [year, month, day] = String(value).split("-").map(Number);

  if (!year || !month || !day) return null;

  const date = new Date(year, month - 1, day);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateInputValue(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .split("T")[0];
}

function statusClasses(status) {
  if (status === "Complete") {
    return "border-emerald-400/30 bg-emerald-400/15 text-emerald-200";
  }

  if (status === "Cancelled") {
    return "border-red-400/30 bg-red-400/15 text-red-200";
  }

  if (status === "No Response") {
    return "border-slate-300/25 bg-slate-300/10 text-slate-200";
  }

  if (status === "Declined" || status === "Failed") {
    return "border-red-400/30 bg-red-400/15 text-red-200";
  }

  return "border-amber-300/30 bg-amber-300/15 text-amber-100";
}

function getFailedPaymentMessage(status) {
  if (status === "Cancelled") return "Payment Cancelled.";
  if (status === "No Response") return "No Response from Customer.";
  if (status === "Declined") return "Transaction declined.";
  if (status === "Failed") return "Transaction failed.";
  return "";
}

function Spinner({ className = "border-slate-900/30 border-t-slate-900" }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 ${className}`}
    />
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

function CalculatorModal({ onClose, onDone }) {
  const [display, setDisplay] = useState("0");
  const [expression, setExpression] = useState("");
  const [lastResult, setLastResult] = useState(null);

  const evaluateExpression = (expr) => {
    // Simple expression evaluator for basic operations
    // Replace operators with spaces for splitting
    const sanitized = expr.replace(/([+\-*/])/g, " $1 ");
    const tokens = sanitized.trim().split(/\s+/);

    let result = parseFloat(tokens[0]);
    for (let i = 1; i < tokens.length; i += 2) {
      const operator = tokens[i];
      const operand = parseFloat(tokens[i + 1]);

      switch (operator) {
        case "+":
          result += operand;
          break;
        case "-":
          result -= operand;
          break;
        case "*":
          result *= operand;
          break;
        case "/":
          if (operand === 0) throw new Error("Division by zero");
          result /= operand;
          break;
        default:
          throw new Error("Invalid operator");
      }
    }
    return result;
  };

  const handleEvaluate = useCallback(() => {
    try {
      const result = evaluateExpression(expression + display);
      setDisplay(result.toString());
      setLastResult(result);
      setExpression("");
      return result;
    } catch (error) {
      setDisplay("Error");
      setExpression("");
      return null;
    }
  }, [display, expression]);

  const handleButtonClick = useCallback(
    (value) => {
      if (value === "C") {
        setDisplay("0");
        setExpression("");
        setLastResult(null);
      } else if (value === "DEL") {
        // Delete last character
        if (display.length > 1) {
          setDisplay(display.slice(0, -1));
        } else {
          setDisplay("0");
        }
      } else if (value === "=") {
        handleEvaluate();
      } else if (value === "Done") {
        if (display !== "Error") {
          const hasOperator = /[+\-*/]/.test(expression + display);
          if (hasOperator) {
            const result = handleEvaluate();
            if (result !== null) {
              onDone(result.toString());
            }
          } else if (lastResult !== null) {
            onDone(lastResult.toString());
          } else {
            onDone(display);
          }
        }
      } else {
        if (display === "0" || display === "Error") {
          setDisplay(value);
        } else {
          setDisplay(display + value);
        }
      }
    },
    [expression, display, lastResult, onDone, handleEvaluate],
  );

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (event) => {
      const key = event.key;

      // Prevent default behavior for calculator keys
      if (
        [
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          "+",
          "-",
          "*",
          "/",
          ".",
          "=",
          "Enter",
          "Escape",
          "Backspace",
          "c",
          "C",
        ].includes(key)
      ) {
        event.preventDefault();
      }

      if (key >= "0" && key <= "9") {
        handleButtonClick(key);
      } else if (key === "+" || key === "-" || key === "*" || key === "/") {
        handleButtonClick(key);
      } else if (key === ".") {
        handleButtonClick(".");
      } else if (key === "Enter" || key === "=") {
        handleButtonClick("=");
      } else if (key === "Escape") {
        onClose();
      } else if (key === "Backspace") {
        // Clear last character
        if (display.length > 1) {
          setDisplay(display.slice(0, -1));
        } else {
          setDisplay("0");
        }
      } else if (key === "c" || key === "C") {
        handleButtonClick("C");
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [display, onClose, handleButtonClick]);

  const buttons = [
    "7",
    "8",
    "9",
    "/",
    "4",
    "5",
    "6",
    "*",
    "1",
    "2",
    "3",
    "-",
    "0",
    ".",
    "=",
    "+",
    "C",
    "DEL",
    "Done",
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calculator-title"
    >
      <div className="w-full max-w-sm rounded-[1.75rem] border border-white/15 bg-[#082014]/95 p-5 shadow-2xl shadow-black/40">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-100">
              <Calculator size={20} strokeWidth={1.8} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-200/75">
                Cost Calculator
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white/70 transition hover:bg-white/15 hover:text-white"
            aria-label="Close calculator"
          >
            <X size={18} strokeWidth={1.8} />
          </button>
        </div>

        <div className="mb-4 flex h-16 items-center justify-end overflow-hidden rounded-2xl border border-white/10 bg-black/20 px-4">
          <div
            className={`text-right font-mono text-white transition-all duration-200 ${
              display.length > 20
                ? "text-xs"
                : display.length > 16
                  ? "text-sm"
                  : display.length > 12
                    ? "text-lg"
                    : "text-2xl"
            }`}
          >
            {display}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {buttons.map((btn) => (
            <button
              key={btn}
              onClick={() => handleButtonClick(btn)}
              className={`rounded-xl py-3 text-center font-semibold transition ${
                btn === "Done"
                  ? "bg-gradient-to-r from-emerald-400 to-green-500 text-slate-950 hover:scale-[1.01] active:scale-[0.99]"
                  : btn === "C"
                    ? "bg-red-500/20 text-red-100 border border-red-500/30 hover:bg-red-500/30"
                    : btn === "DEL"
                      ? "bg-orange-500/20 text-orange-100 border border-orange-500/30 hover:bg-orange-500/30"
                      : btn === "="
                        ? "bg-emerald-500/20 text-emerald-100 border border-emerald-500/30 hover:bg-emerald-500/30"
                        : "bg-white/10 text-white hover:bg-white/15 border border-white/10"
              }`}
            >
              {btn}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MpesaDemoLanding() {
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("idle");
  const [transactions, setTransactions] = useState([]);
  const [dailyMetrics, setDailyMetrics] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState({
    visible: false,
    text: "",
    type: "success",
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const [user, setUser] = useState(null);
  const [selectedFromDate, setSelectedFromDate] = useState("");
  const [selectedToDate, setSelectedToDate] = useState("");
  const [receiptSearch, setReceiptSearch] = useState("");
  const [showDownloadConfirmation, setShowDownloadConfirmation] =
    useState(false);
  const [downloadFormat, setDownloadFormat] = useState("pdf");
  const [showDocPreview, setShowDocPreview] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [activeView, setActiveView] = useState("payments");
  const [mpesaSettings, setMpesaSettings] = useState(emptyMpesaSettings);
  const [mpesaSettingsMeta, setMpesaSettingsMeta] = useState(
    emptyMpesaSettingsMeta,
  );
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsTesting, setSettingsTesting] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  const pollingRef = useRef(null);
  const toastTimeoutRef = useRef(null);
  const successAudioRef = useRef(null);
  const historyRef = useRef(null);
  const userMenuRef = useRef(null);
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

  const getCurrentAuthUser = () =>
    firebaseClientRef.current?.auth?.currentUser ?? null;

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
    }, 2500);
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

  const createAuthorizedHeaders = async (
    currentUser = getCurrentAuthUser(),
  ) => {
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
      setShowSettingsPanel(false);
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
        : error.message ||
          "Unable to Create account right now. Please try again.";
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
        const authClient = await loadFirebaseAuthClient();
        const { auth, authModule } = authClient;
        firebaseClientRef.current = {
          ...firebaseClientRef.current,
          ...authClient,
        };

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
          showToast(
            "Unable to initialize secure services. Please refresh and try again.",
            "error",
          );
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
      const { auth, authModule, db, firestoreModule } =
        await getFirebaseClient();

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
      await firestoreModule.updateDoc(
        firestoreModule.doc(db, "transactions", id),
        {
          deleted: true,
          deletedAt: firestoreModule.serverTimestamp(),
        },
      );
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
      setLogoutLoading(true);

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
      setLogoutLoading(false);
    }
  };

  useEffect(() => {
    if (!authReady) return undefined;

    if (!user?.uid) {
      setTransactions([]);
      setDailyMetrics([]);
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
          setHistoryError(
            error.message || "Unable to load transaction history.",
          );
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
    if (!authReady) return undefined;

    if (!user?.uid) {
      setDailyMetrics([]);
      return undefined;
    }

    let unsubscribe = () => {};
    let active = true;

    const watchDailyMetrics = async () => {
      const { db, firestoreModule } = await getFirebaseClient();

      if (!active) {
        return;
      }

      const now = new Date();
      const todayStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
      );
      const weekStart = new Date(todayStart);
      const daysSinceMonday = (todayStart.getDay() + 6) % 7;
      weekStart.setDate(todayStart.getDate() - daysSinceMonday);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const periodStart =
        weekStart < monthStart ? weekStart : monthStart;

      const dailyMetricsQuery = firestoreModule.query(
        firestoreModule.collection(db, "paymentMetrics", user.uid, "daily"),
        firestoreModule.where("date", ">=", formatDateInputValue(periodStart)),
        firestoreModule.orderBy("date", "desc"),
      );

      unsubscribe = firestoreModule.onSnapshot(
        dailyMetricsQuery,
        (snapshot) => {
          setDailyMetrics(
            snapshot.docs.map((doc) => ({
              id: doc.id,
              ...doc.data(),
            })),
          );
        },
        () => {
          setDailyMetrics([]);
        },
      );
    };

    watchDailyMetrics().catch(() => {
      if (active) {
        setDailyMetrics([]);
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

  useEffect(() => {
    if (!showDownloadConfirmation) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowDownloadConfirmation(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showDownloadConfirmation]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    };

    if (showUserMenu) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [showUserMenu]);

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
    const visibleTransactions = transactions.filter((item) => !item.deleted);
    const total = visibleTransactions.length;
    const completed = visibleTransactions.filter(
      (item) => item.status === "Complete",
    ).length;
    const cancelled = visibleTransactions.filter(
      (item) => item.status === "Cancelled",
    ).length;

    return { total, completed, cancelled };
  }, [transactions]);

  const collectionMetrics = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const weekStart = new Date(todayStart);
    const daysSinceMonday = (todayStart.getDay() + 6) % 7;
    weekStart.setDate(todayStart.getDate() - daysSinceMonday);

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayKey = formatDateInputValue(todayStart);
    const weekStartKey = formatDateInputValue(weekStart);
    const monthStartKey = formatDateInputValue(monthStart);
    const metrics = {
      today: { total: 0, count: 0 },
      week: { total: 0, count: 0 },
      month: { total: 0, count: 0 },
    };
    const transactionMetrics = {
      today: { total: 0, count: 0 },
      week: { total: 0, count: 0 },
      month: { total: 0, count: 0 },
    };

    dailyMetrics.forEach((item) => {
      const metricDate = item.date;
      const amountValue = Number(item.total) || 0;
      const countValue = Number(item.count) || 0;

      if (!metricDate) return;

      if (metricDate === todayKey) {
        metrics.today.total += amountValue;
        metrics.today.count += countValue;
      }

      if (metricDate >= weekStartKey && metricDate <= todayKey) {
        metrics.week.total += amountValue;
        metrics.week.count += countValue;
      }

      if (metricDate >= monthStartKey && metricDate <= todayKey) {
        metrics.month.total += amountValue;
        metrics.month.count += countValue;
      }
    });

    transactions.forEach((item) => {
      if (item.status !== "Complete") return;

      const metricDate = item.date;
      const amountValue = Number(item.amount) || 0;

      if (!metricDate) return;

      if (metricDate === todayKey) {
        transactionMetrics.today.total += amountValue;
        transactionMetrics.today.count += 1;
      }

      if (metricDate >= weekStartKey && metricDate <= todayKey) {
        transactionMetrics.week.total += amountValue;
        transactionMetrics.week.count += 1;
      }

      if (metricDate >= monthStartKey && metricDate <= todayKey) {
        transactionMetrics.month.total += amountValue;
        transactionMetrics.month.count += 1;
      }
    });

    ["today", "week", "month"].forEach((period) => {
      if (transactionMetrics[period].total > metrics[period].total) {
        metrics[period] = transactionMetrics[period];
      }
    });

    return metrics;
  }, [dailyMetrics, transactions]);

  const filteredTransactions = useMemo(() => {
    const hiddenStatuses = ["Cancelled", "No Response", "Declined", "Failed"];
    let filtered = transactions.filter(
      (item) => !hiddenStatuses.includes(item.status) && !item.deleted,
    );
    const normalizedReceiptSearch = receiptSearch.trim().toLowerCase();

    if (selectedFromDate) {
      filtered = filtered.filter((item) => item.date >= selectedFromDate);
    }

    if (selectedToDate) {
      filtered = filtered.filter((item) => item.date <= selectedToDate);
    }

    if (normalizedReceiptSearch) {
      filtered = filtered.filter((item) =>
        String(item.mpesaCode || "")
          .toLowerCase()
          .includes(normalizedReceiptSearch),
      );
    }

    return filtered;
  }, [
    transactions,
    selectedFromDate,
    selectedToDate,
    receiptSearch,
  ]);

  const filteredSummary = useMemo(() => {
    const completedRows = filteredTransactions.filter(
      (item) => item.status === "Complete",
    );
    const totalCollected = completedRows.reduce(
      (sum, item) => sum + (Number(item.amount) || 0),
      0,
    );

    return { totalCollected };
  }, [filteredTransactions]);

  const csvValue = (value) => {
    const stringValue = String(value ?? "");
    const safeValue = /^[=+\-@]/.test(stringValue)
      ? `${stringValue}`
      : stringValue;

    return `"${safeValue.replaceAll('"', '""')}"`;
  };

  const handleDownloadRecords = () => {
    if (filteredTransactions.length === 0) {
      showToast("No records available to download.", "error");
      return;
    }

    setShowDownloadConfirmation(true);
  };

  const confirmDownloadRecords = () => {
    if (filteredTransactions.length === 0) {
      setShowDownloadConfirmation(false);
      showToast("No records available to download.", "error");
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const dateRangeStr =
      selectedFromDate && selectedToDate
        ? `${selectedFromDate}-to-${selectedToDate}`
        : selectedFromDate
          ? `from-${selectedFromDate}`
          : selectedToDate
            ? `until-${selectedToDate}`
            : "All-Time";

    if (downloadFormat === "pdf") {
      generatePDF(filteredTransactions);
    } else {
      const rows = [
        ["REPORT HEADER"],
        ["Business Name", mpesaSettings.businessName || "ZidiFlow"],
        [
          "Report Period",
          selectedFromDate || selectedToDate
            ? `${selectedFromDate || "Start"} to ${selectedToDate || "Today"}`
            : "Complete History",
        ],
        ["Generated On", new Date().toLocaleString()],
        [],
        ["Date", "M-Pesa Code", "Amount"],
        ...filteredTransactions.map((item) => [
          item.date || "",
          item.mpesaCode || "",
          `${item.amount}`,
        ]),
        [],
        ["SUMMARY METRICS"],
        [
          "Total Collected",
          `KES ${formatAmount(filteredSummary.totalCollected)}`,
        ],
        [
          "Collected Today",
          `KES ${formatAmount(collectionMetrics.today.total)}`,
        ],
        [
          "Collected This Week",
          `KES ${formatAmount(collectionMetrics.week.total)}`,
        ],
        [
          "Collected This Month",
          `KES ${formatAmount(collectionMetrics.month.total)}`,
        ],
        [],
        ["*** END OF REPORT ***"],
      ];

      const csvContent = rows
        .map((row) => row.map(csvValue).join(","))
        .join("\r\n");
      const blob = new Blob([`\uFEFF${csvContent}`], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `${(mpesaSettings.businessName || "ZidiFlow").replace(/\s+/g, "-")}-Records-${dateRangeStr}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }

    setShowDownloadConfirmation(false);
    setShowDocPreview(false);
    showToast("Download started.", "success");
  };

  const generatePDF = async (data, options = { save: true }) => {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);

    const doc = new jsPDF();
    const today = new Date().toLocaleDateString("en-KE", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const primaryColor = [16, 185, 129];
    const secondaryColor = [241, 245, 249];

    // Helper for multi-page headers/footers
    const addTemplate = (d) => {
      const pageCount = d.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        d.setPage(i);
        // Footer
        d.setFontSize(8);
        d.setTextColor(150);
        d.text(
          `Generated by ZidiFlow • ${new Date().toLocaleString()} • Page ${i} of ${pageCount}`,
          14,
          285,
        );
      }
    };

    doc.setFontSize(22);
    doc.setTextColor(...primaryColor);
    doc.text(mpesaSettings.businessName || "ZidiFlow", 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Payment Workspace History`, 14, 28);

    const rangeText =
      selectedFromDate || selectedToDate
        ? `Period: ${selectedFromDate || "Beginning"} — ${selectedToDate || "Present"}`
        : "Period: Complete History";
    doc.text(rangeText, 14, 33);

    doc.setDrawColor(230);
    doc.setFillColor(...secondaryColor);
    doc.roundedRect(14, 40, 182, 20, 2, 2, "F");

    doc.setFontSize(9);
    doc.setTextColor(80);
    doc.text("TOTAL COLLECTED", 18, 48);
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`KES ${formatAmount(filteredSummary.totalCollected)}`, 18, 54);

    doc.setFontSize(9);
    doc.setTextColor(80);
    doc.text("RECORDS", 100, 48);
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`${data.length} Transactions`, 100, 54);

    autoTable(doc, {
      startY: 70,
      head: [["Date", "M-Pesa Code", "Amount"]],
      body: data.map((item) => [
        item.date || "—",
        item.mpesaCode || "—",
        `KES ${formatAmount(item.amount)}`,
      ]),
      headStyles: {
        fillColor: primaryColor,
        textColor: [255, 255, 255],
        fontSize: 10,
        fontStyle: "bold",
        halign: "left",
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [50, 50, 50],
      },
      alternateRowStyles: {
        fillColor: [250, 250, 250],
      },
      margin: { top: 70, bottom: 25 },
      didDrawPage: (data) => {
        // We could add floating headers here if needed
      },
    });

    const finalY = (doc).lastAutoTable.finalY || 70;

    // Check if summary fits on page, else add new page
    let summaryY = finalY + 15;
    if (summaryY > 250) {
      doc.addPage();
      summaryY = 30;
    }

    doc.setFontSize(11);
    doc.setTextColor(...primaryColor);
    doc.text("Summary Metrics", 14, summaryY);

    doc.setFontSize(9);
    doc.setTextColor(80);
    doc.text(
      `Total Collected: KES ${formatAmount(filteredSummary.totalCollected)}`,
      14,
      summaryY + 8,
    );
    doc.text(
      `Collected Today: KES ${formatAmount(collectionMetrics.today.total)}`,
      14,
      summaryY + 14,
    );
    doc.text(
      `Collected This Week: KES ${formatAmount(collectionMetrics.week.total)}`,
      14,
      summaryY + 20,
    );
    doc.text(
      `Collected This Month: KES ${formatAmount(collectionMetrics.month.total)}`,
      14,
      summaryY + 26,
    );

    doc.setFontSize(8);
    doc.setTextColor(180);
    doc.text("*** END OF REPORT ***", 105, summaryY + 40, { align: "center" });

    addTemplate(doc);

    if (options.save) {
      const dateRangeStr =
        selectedFromDate && selectedToDate
          ? `${selectedFromDate}-to-${selectedToDate}`
          : selectedFromDate
            ? `from-${selectedFromDate}`
            : selectedToDate
              ? `until-${selectedToDate}`
              : "All-Time";

      const fileName = `${(mpesaSettings.businessName || "ZidiFlow").replace(/\s+/g, "-")}-Records-${dateRangeStr}.pdf`;
      doc.save(fileName);
    }
  };

  const navItems = [
    {
      id: "payments",
      label: "Payments",
      description: "Request STK payments",
      icon: CreditCard,
    },
    {
      id: "history",
      label: "History",
      description: `${filteredTransactions.length} records`,
      icon: History,
    },
    {
      id: "settings",
      label: "Settings",
      description: hasPaymentConfig ? "Configured" : "Needs setup",
      icon: Settings,
    },
  ];
  const currentView =
    navItems.find((item) => item.id === activeView) || navItems[0];
  const CurrentViewIcon = currentView.icon;
  const paymentStatusLabel = hasPaymentConfig ? "Ready" : "Setup needed";
  const paymentStatusClasses = hasPaymentConfig
    ? "border-emerald-300/20 bg-emerald-400/10 text-emerald-100"
    : "border-amber-300/20 bg-amber-400/10 text-amber-100";
  const paymentFeedbackText = !hasPaymentConfig
    ? "Account needs setup to allow payment requests."
    : message;
  const paymentFeedbackType = !hasPaymentConfig ? "warning" : messageType;
  const paymentFeedbackClasses =
    paymentFeedbackType === "error"
      ? "text-red-300"
      : paymentFeedbackType === "success"
        ? "text-emerald-300"
        : paymentFeedbackType === "warning"
          ? "text-amber-200"
          : "text-white/70";

  const handleSubmit = async (e) => {
    e.preventDefault();
    await unlockSuccessAudio();

    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    setMessageType("idle");
    setMessage("");

    if (!hasPaymentConfig) {
      setMessageType("error");
      setMessage("Account needs setup to allow payment requests.");
      return;
    }

    if (!user?.uid) {
      setMessageType("error");
      setMessage("Log in to request a payment.");
      return;
    }

    if (!phone || !amount) {
      setMessageType("error");
      setMessage("Enter both phone number and amount.");
      return;
    }

    const parsedAmount = Number(amount);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setMessageType("error");
      setMessage("Enter amount more than 0.");
      return;
    }

    const formattedPhone = normalizeMpesaPhone(phone);

    if (!/^254\d{9}$/.test(formattedPhone)) {
      setMessageType("error");
      setMessage("Invalid phone number format.");
      return;
    }

    try {
      setLoading(true);
      setMessageType("idle");
      setMessage("Sending payment prompt...");

      const headers = await createAuthorizedHeaders(user);

      const response = await fetch(`${backendBaseUrl}/stkpush`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          phone: formattedPhone,
          amount: parsedAmount,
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
      setMessage("Waiting for response...");

      pollingRef.current = setInterval(async () => {
        try {
          const statusResponse = await fetch(
            `${backendBaseUrl}/status/${checkoutRequestID}`,
            { headers },
          );

          const statusData = await statusResponse.json();

          if (statusResponse.status === 404) {
            clearInterval(pollingRef.current);
            setLoading(false);
            setMessageType("error");
            showToast("Payment request not found", "error");
            setMessage("Payment request not found.");
            return;
          }

          if (!statusResponse.ok) {
            throw new Error(
              statusData?.error || "Failed to fetch payment status.",
            );
          }

          if (statusData.status === "Pending") {
            setMessageType("idle");
            setMessage("Waiting for response...");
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
            showToast("Payment Cancelled", "error");
            setMessage("Payment Cancelled.");
            return;
          }

          const failedPaymentMessage = getFailedPaymentMessage(
            statusData.status,
          );

          if (failedPaymentMessage) {
            clearInterval(pollingRef.current);
            setLoading(false);
            setMessageType("error");
            showToast(failedPaymentMessage, "error");
            setMessage(failedPaymentMessage);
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

      {showDownloadConfirmation && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 px-4 py-6 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[1.75rem] border border-white/15 bg-[#082014]/95 p-6 shadow-2xl shadow-black/40">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-white">Export Records</h2>
              <button
                onClick={() => setShowDownloadConfirmation(false)}
                className="text-white/40 hover:text-white transition"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setDownloadFormat("pdf")}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-4 transition ${
                    downloadFormat === "pdf"
                      ? "border-emerald-400/50 bg-emerald-400/10 text-white shadow-lg shadow-emerald-500/10"
                      : "border-white/10 bg-white/5 text-white/50 hover:border-white/20"
                  }`}
                >
                  <span className="text-xs font-bold uppercase tracking-wider">PDF</span>
                  <span className="text-[10px] opacity-60">Document</span>
                </button>
                <button
                  onClick={() => setDownloadFormat("csv")}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-4 transition ${
                    downloadFormat === "csv"
                      ? "border-emerald-400/50 bg-emerald-400/10 text-white shadow-lg shadow-emerald-500/10"
                      : "border-white/10 bg-white/5 text-white/50 hover:border-white/20"
                  }`}
                >
                  <span className="text-xs font-bold uppercase tracking-wider">CSV</span>
                  <span className="text-[10px] opacity-60">Excel</span>
                </button>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => setShowDocPreview(true)}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 py-3.5 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  <Eye size={16} />
                  Preview Document
                </button>
                <button
                  onClick={confirmDownloadRecords}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-bold text-slate-950 transition hover:scale-[1.01] active:scale-[0.99]"
                >
                  <Download size={16} />
                  Download Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDocPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl flex flex-col rounded-[2rem] border border-white/20 bg-slate-900/40 shadow-2xl overflow-hidden max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-950/40">
              <div className="flex items-center gap-2">
                <Eye size={18} className="text-emerald-400" />
                <h2 className="text-sm font-bold uppercase tracking-[0.1em]">Document Preview</h2>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={confirmDownloadRecords}
                  className="hidden sm:flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-400"
                >
                  <Download size={14} />
                  Download {downloadFormat === "pdf" ? "PDF" : "Excel"}
                </button>
                <button
                  onClick={() => setShowDocPreview(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/60 transition hover:bg-white/10 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 bg-slate-200/90 custom-scrollbar">
              <div className="mx-auto max-w-2xl bg-white p-10 shadow-xl border border-slate-300 min-h-[750px] flex flex-col text-slate-900 relative">
                <div className="flex justify-between items-start mb-8">
                  <div>
                    <h3 className="text-2xl font-black text-emerald-600 uppercase tracking-tighter">
                      {mpesaSettings.businessName || "ZidiFlow"}
                    </h3>
                    <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest mt-1">Payment History Report</p>
                    <p className="text-[10px] text-slate-600 mt-2 font-semibold">
                      {selectedFromDate || selectedToDate
                        ? `Period: ${selectedFromDate || "Beginning"} — ${selectedToDate || "Present"}`
                        : "Period: Complete History"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400 font-medium">Ref: {new Date().toISOString().split('T')[0]}</p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-5 mb-8 grid grid-cols-2 gap-6 border border-slate-100">
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Total Volume</p>
                    <p className="text-lg font-black text-slate-900">KES {formatAmount(filteredSummary.totalCollected)}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Total Entries</p>
                    <p className="text-lg font-black text-slate-900">{filteredTransactions.length}</p>
                  </div>
                </div>

                <table className="w-full text-left text-[11px] border-collapse mb-6">
                  <thead>
                    <tr className="bg-emerald-600 text-white">
                      <th className="p-3 font-bold uppercase tracking-wider">Date</th>
                      <th className="p-3 font-bold uppercase tracking-wider">M-Pesa Code</th>
                      <th className="p-3 font-bold uppercase tracking-wider text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.slice(0, 12).map((item, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="p-3 border-b border-slate-100">{item.date}</td>
                        <td className="p-3 border-b border-slate-100 font-mono text-emerald-700 font-bold">{item.mpesaCode}</td>
                        <td className="p-3 border-b border-slate-100 text-right font-black">KES {formatAmount(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                
                {filteredTransactions.length > 12 && (
                  <div className="py-4 text-center text-[10px] text-slate-400 font-medium italic border-b border-slate-100 mb-6">
                    Showing first 12 of {filteredTransactions.length} records...
                  </div>
                )}

                <div className="pt-6 border-t-2 border-slate-100">
                  <h4 className="text-[11px] font-black text-emerald-600 uppercase tracking-widest mb-4">Summary Statistics</h4>
                  <div className="grid grid-cols-2 gap-y-3 gap-x-8">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-slate-500 font-medium">Grand Total:</span>
                      <span className="font-black">KES {formatAmount(filteredSummary.totalCollected)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-slate-500 font-medium">Today's Total:</span>
                      <span className="font-black">KES {formatAmount(collectionMetrics.today.total)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-slate-500 font-medium">Weekly Total:</span>
                      <span className="font-black">KES {formatAmount(collectionMetrics.week.total)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-slate-500 font-medium">Monthly Total:</span>
                      <span className="font-black">KES {formatAmount(collectionMetrics.month.total)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-12 mb-8 text-center">
                   <p className="text-[9px] text-slate-300 font-bold uppercase tracking-[0.3em]">*** End of Report ***</p>
                </div>

                <div className="mt-auto pt-6 border-t border-slate-100 flex justify-between items-center">
                  <p className="text-[9px] text-slate-400 font-medium">Generated by ZidiFlow Workspace</p>
                  <p className="text-[9px] text-slate-400 font-medium">{new Date().toLocaleString()} • Page 1 of 1</p>
                </div>
              </div>
            </div>
            
            <div className="sm:hidden p-4 bg-slate-950/40 border-t border-white/10">
              <button
                onClick={confirmDownloadRecords}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-white transition hover:bg-emerald-400"
              >
                <Download size={16} />
                Download {downloadFormat === "pdf" ? "PDF" : "Excel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCalculator && (
        <CalculatorModal
          onClose={() => setShowCalculator(false)}
          onDone={(result) => {
            setAmount(result);
            setShowCalculator(false);
          }}
        />
      )}

      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <header className="relative mb-6 flex flex-col gap-4 rounded-[1.75rem] border border-white/10 bg-white/10 p-4 shadow-2xl shadow-black/20 backdrop-blur-2xl sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-100 shadow-lg shadow-emerald-950/20">
              <Wallet size={22} strokeWidth={1.8} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200/80">
                ZidiFlow
              </p>
              <h1 className="mt-1 text-lg font-semibold text-white sm:text-xl">
                Payment workspace
              </h1>
            </div>
          </div>

          {user && (
            <div ref={userMenuRef} className="contents lg:block">
              <div className="lg:hidden absolute right-4 top-5">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-emerald-100 transition hover:bg-white/15"
                  aria-label="Toggle user menu"
                >
                  <User size={20} strokeWidth={1.8} />
                </button>
              </div>
              <div className={`${showUserMenu ? 'flex' : 'hidden'} lg:flex flex-col gap-3 sm:flex-row sm:items-center`}>
                <div
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold ${paymentStatusClasses}`}
                >
                  {hasPaymentConfig ? (
                    <CheckCircle2 size={15} strokeWidth={1.8} />
                  ) : (
                    <XCircle size={15} strokeWidth={1.8} />
                  )}
                  {paymentStatusLabel}
                </div>
                <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white/80">
                  <User size={16} className="shrink-0 text-emerald-100" />
                  <span className="min-w-0 truncate">{user.email}</span>
                </div>
                <button
                  onClick={handleLogout}
                  disabled={logoutLoading}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {logoutLoading ? (
                    <>
                      <Spinner className="border-white/25 border-t-white" />
                      Logging out
                    </>
                  ) : (
                    <>
                      <LogOut size={16} />
                      Log out
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </header>
        {!user && (
          <div className="flex flex-col items-center justify-center gap-4 px-0 py-4 sm:p-8">
            {!authReady ? (
              <div
                className="flex w-full max-w-md flex-col items-center gap-4 rounded-[1.75rem] border border-white/15 bg-white/10 px-6 py-8 text-center shadow-2xl shadow-emerald-950/30 backdrop-blur-2xl sm:px-8"
                aria-busy="true"
                role="status"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 shadow-lg shadow-emerald-950/20">
                  <Spinner className="h-6 w-6 border-emerald-200/25 border-t-emerald-200" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200/80">
                    ZidiFlow
                  </p>
                  <h2 className="mt-2 text-lg font-semibold text-white">
                    Checking your session
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-white/65">
                    Securely loading your account details.
                  </p>
                </div>
                <div className="grid w-full gap-3" aria-hidden="true">
                  <div className="h-11 rounded-2xl border border-white/10 bg-white/10" />
                  <div className="h-11 rounded-2xl border border-white/10 bg-white/10" />
                </div>
              </div>
            ) : (
              <div
                className="flex w-full max-w-md flex-col gap-3"
                aria-busy={authLoading}
              >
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
                    className={`flex-1 cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-70 ${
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
                    className={`flex-1 cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-70 ${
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
                      className="absolute cursor-pointer right-3 top-1/2 -translate-y-1/2 text-white/60 transition hover:text-white"
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff
                          size={18}
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      ) : (
                        <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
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
                        className="absolute cursor-pointer right-3 top-1/2 -translate-y-1/2 text-white/60 transition hover:text-white"
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOff
                            size={18}
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye size={18} strokeWidth={1.8} aria-hidden="true" />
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
                          className="w-full cursor-pointer rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white outline-none transition focus:border-emerald-400/40"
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
                    className="cursor-pointer rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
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
        )}

        {user && (
          <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <aside className="hidden lg:block">
              <div className="sticky top-6 rounded-[1.75rem] border border-white/10 bg-white/10 p-3 shadow-2xl shadow-black/20 backdrop-blur-2xl">
                <nav className="space-y-2" aria-label="Primary">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeView === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveView(item.id);
                          if (item.id === "settings") {
                            setShowSettingsPanel(false);
                          }
                        }}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-3 text-left transition ${
                          isActive
                            ? "border border-emerald-300/25 bg-emerald-300/10 text-white shadow-lg shadow-emerald-950/20"
                            : "border border-transparent text-white/65 hover:border-white/10 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            isActive
                              ? "bg-emerald-300/15 text-emerald-100"
                              : "bg-white/10 text-white/60"
                          }`}
                        >
                          <Icon size={18} strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-white/45">
                            {item.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </aside>

            <main className="min-w-0 space-y-5 pb-24 lg:pb-0">
              <div className="grid grid-cols-3 gap-2 rounded-[1.5rem] border border-white/10 bg-white/10 p-2 backdrop-blur-2xl lg:hidden">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveView(item.id);
                        if (item.id === "settings") {
                          setShowSettingsPanel(false);
                        }
                      }}
                      className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-2 text-xs font-semibold transition ${
                        isActive
                          ? "bg-white text-slate-950"
                          : "text-white/65 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon size={18} strokeWidth={1.9} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
{/* 
              <div className="flex flex-col gap-3 rounded-[1.75rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/20 backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-300/25 bg-emerald-300/10 text-emerald-100">
                    <CurrentViewIcon size={21} strokeWidth={1.8} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-200/75">
                      {currentView.label}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      {currentView.description}
                    </h2>
                  </div>
                </div>
              </div> */}

              <div className="grid gap-6">
                <section
                  className={`min-w-0 rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7 ${activeView === "settings" ? "" : "hidden"}`}
                >
                  <div className="mb-6">
                    <p className="text-sm font-medium text-emerald-200">
                      Settings
                    </p>
                    <h2 className="mt-1 text-2xl font-semibold text-white">
                      Payment setup
                    </h2>
                  </div>

                  {user ? (
                    <div className="space-y-5">
                      {!showSettingsPanel ? (
                        <div className="relative rounded-2xl border border-white/10 bg-black/20 p-5">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-4">
                              <div>
                                <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                  Status
                                </p>
                                <p
                                  className={`mt-1 text-sm font-semibold ${
                                    hasPaymentConfig
                                      ? "text-emerald-400"
                                      : "text-amber-400"
                                  }`}
                                >
                                  {hasPaymentConfig
                                    ? "Configured"
                                    : "Needs setup"}
                                </p>
                              </div>

                              <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                    Business Name
                                  </p>
                                  <p className="mt-1 text-sm text-white/85">
                                    {mpesaSettings.businessName || "—"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                    Paybill / Till No.
                                  </p>
                                  <p className="mt-1 text-sm text-white/85">
                                    {mpesaSettings.shortcode || "—"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                    Account Reference
                                  </p>
                                  <p className="mt-1 text-sm text-white/85">
                                    {mpesaSettings.defaultAccountReference ||
                                      "—"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                                    Payment Description
                                  </p>
                                  <p className="mt-1 text-sm text-white/85">
                                    {mpesaSettings.defaultTransactionDesc ||
                                      "—"}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <button
                              onClick={() => setShowSettingsPanel(true)}
                              className="inline-flex cursor-pointer h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/60 transition hover:bg-white/10 hover:text-white"
                              title="Edit settings"
                            >
                              <Pencil size={18} strokeWidth={1.8} />
                            </button>
                          </div>

                          <div className="mt-6 border-t border-white/5 pt-4">
                            <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                              Last test
                            </p>
                            <p className="mt-2 text-sm text-white/85">
                              {formatDateTimeLabel(
                                mpesaSettingsMeta.lastTestedAt,
                              )}
                            </p>
                            {mpesaSettingsMeta.lastTestMessage && (
                              <p
                                className={`mt-1 text-xs ${
                                  mpesaSettingsMeta.lastTestStatus === "success"
                                    ? "text-emerald-400/80"
                                    : "text-red-400/80"
                                }`}
                              >
                                {mpesaSettingsMeta.lastTestMessage}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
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
                                  updateMpesaField(
                                    "businessName",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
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
                                  updateMpesaField(
                                    "environment",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                className="w-full cursor-pointer rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              >
                                <option
                                  value="production"
                                  className="bg-slate-950"
                                >
                                  Production (Live)
                                </option>
                                <option
                                  value="sandbox"
                                  className="bg-slate-950"
                                >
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
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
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
                                  updateMpesaField(
                                    "consumerKey",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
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
                                  updateMpesaField(
                                    "consumerSecret",
                                    e.target.value,
                                  )
                                }
                                disabled={
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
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
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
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
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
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
                                  settingsLoading ||
                                  settingsSaving ||
                                  settingsTesting
                                }
                                placeholder="Customer payment"
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                              />
                            </div>
                          </div>

                          <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm leading-6 text-white/75">
                            Paste your Daraja app credentials here. Use
                            `Production` for live money and `Sandbox` while
                            testing.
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
                                settingsLoading ||
                                settingsSaving ||
                                settingsTesting
                              }
                              className="flex-1 cursor-pointer rounded-2xl bg-white px-4 py-4 text-sm font-semibold text-slate-900 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-70"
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
                                settingsLoading ||
                                settingsSaving ||
                                settingsTesting
                              }
                              className="flex-1 cursor-pointer rounded-2xl border border-white/20 bg-white/10 px-4 py-4 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-70"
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
                            <button
                              type="button"
                              onClick={() => setShowSettingsPanel(false)}
                              disabled={
                                settingsLoading ||
                                settingsSaving ||
                                settingsTesting
                              }
                              className="flex-1 cursor-pointer rounded-2xl border border-white/20 bg-white/10 px-4 py-4 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              Cancel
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

                <section
                  className={`min-w-0 rounded-[2rem] border border-white/10 bg-white/10 p-5 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7 ${activeView === "payments" ? "" : "hidden"}`}
                >
                  <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-emerald-200">
                        Payments
                      </p>
                      <h2 className="mt-1 text-2xl font-semibold text-white">
                        Request payment
                      </h2>
                    </div>
                  </div>

                  <form className="space-y-5" onSubmit={handleSubmit}>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-white/85">
                        Payment Amount (KES)
                      </label>
                      <div className="relative">
                        <CreditCard
                          size={18}
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
                        />
                        <input
                          type="number"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="100"
                          className="w-full select-text rounded-2xl border border-white/10 bg-black/20 px-11 py-4 pr-14 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30 input-no-spinner"
                        />
                        <Calculator
                          size={18}
                          onClick={() => setShowCalculator(true)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-white cursor-pointer transition hover:scale-110 active:scale-95"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-white/85">
                        M-Pesa Phone Number
                      </label>
                      <div className="relative">
                        <Phone
                          size={18}
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
                        />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="254712345678"
                          className="w-full select-text rounded-2xl border border-white/10 bg-black/20 px-11 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !user || !hasPaymentConfig}
                      className="mt-3 flex w-full cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-400 to-green-500 px-4 py-4 text-base font-semibold text-slate-950 transition hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={18} className="animate-spin" />
                          Processing...
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <CreditCard size={18} />
                          Request Payment
                        </span>
                      )}
                    </button>
                  </form>

                  {paymentFeedbackText && (
                    <p
                      className={`mt-3 text-center text-sm font-medium leading-6 ${paymentFeedbackClasses}`}
                      role="status"
                      aria-live="polite"
                    >
                      {paymentFeedbackText}
                    </p>
                  )}
                </section>

                <section
                  ref={historyRef}
                  className={`min-w-0 rounded-[2rem] border border-white/20 bg-white/10 p-5 shadow-[0_10px_40px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-6 ${activeView === "history" ? "" : "hidden"}`}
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
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <div className="rounded-2xl border border-emerald-300/15 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-100">
                          <span className="text-emerald-100/65">Collected</span>{" "}
                          <span className="font-semibold">
                            KES {formatAmount(filteredSummary.totalCollected)}
                          </span>
                        </div>
                        <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white/80">
                          {historyLoading
                            ? "Loading..."
                            : historyError
                              ? "History unavailable"
                              : `${filteredTransactions.length} records`}
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                      {[
                        { label: "Today", metric: collectionMetrics.today, type: 'today' },
                        { label: "This week", metric: collectionMetrics.week, type: 'week' },
                        { label: "This month", metric: collectionMetrics.month, type: 'month' },
                      ].map(({ label, metric, type }) => (
                        <div
                          key={label}
                          onClick={() => {
                            const now = new Date();
                            const todayStr = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
                            
                            if (type === 'today') {
                              setSelectedFromDate(todayStr);
                              setSelectedToDate(todayStr);
                            } else if (type === 'week') {
                              const weekStart = new Date(now);
                              const daysSinceMonday = (now.getDay() + 6) % 7;
                              weekStart.setDate(now.getDate() - daysSinceMonday);
                              const weekStartStr = new Date(weekStart.getTime() - weekStart.getTimezoneOffset() * 60000).toISOString().split('T')[0];
                              setSelectedFromDate(weekStartStr);
                              setSelectedToDate(todayStr);
                            } else if (type === 'month') {
                              const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
                              setSelectedFromDate(monthStartStr);
                              setSelectedToDate(todayStr);
                            }
                          }}
                          className="cursor-pointer rounded-2xl border border-white/10 bg-black/20 p-4 transition hover:border-emerald-400/30 hover:bg-emerald-400/5 group active:scale-[0.98]"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45 group-hover:text-emerald-200/70 transition-colors">
                              {label}
                            </p>
                            <CalendarDays
                              size={16}
                              className="shrink-0 text-emerald-200/80 group-hover:text-emerald-300 transition-colors"
                            />
                          </div>
                          <p className="mt-3 text-xl font-semibold text-white group-hover:text-emerald-50 transition-colors">
                            KES {formatAmount(metric.total)}
                          </p>
                          <p className="mt-1 text-xs text-white/50 group-hover:text-emerald-200/40 transition-colors">
                            {metric.count} complete{" "}
                            {metric.count === 1 ? "payment" : "payments"}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(150px,170px)_minmax(150px,170px)_minmax(180px,1fr)_auto] xl:items-end">
                        <div className="min-w-0">
                          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                            From date
                          </label>
                          <input
                            type="date"
                            value={selectedFromDate}
                            max={selectedToDate || undefined}
                            onChange={(e) =>
                              setSelectedFromDate(e.target.value)
                            }
                            className="w-full cursor-pointer select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xl transition focus:border-emerald-400/40"
                          />
                        </div>

                        <div className="min-w-0">
                          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                            To date
                          </label>
                          <input
                            type="date"
                            value={selectedToDate}
                            min={selectedFromDate || undefined}
                            onChange={(e) => setSelectedToDate(e.target.value)}
                            className="w-full cursor-pointer select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xl transition focus:border-emerald-400/40"
                          />
                        </div>

                        <div className="min-w-0">
                          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                            Receipt code
                          </label>
                          <div className="relative">
                            <Search
                              size={16}
                              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
                            />
                            <input
                              type="search"
                              value={receiptSearch}
                              onChange={(e) =>
                                setReceiptSearch(e.target.value.toUpperCase())
                              }
                              placeholder="Search code"
                              className="w-full cursor-pointer select-text rounded-2xl border border-white/20 bg-white/10 px-4 py-3 pl-10 text-sm uppercase text-white placeholder:normal-case placeholder:text-white/35 outline-none backdrop-blur-xl transition focus:border-emerald-400/40"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleDownloadRecords}
                          disabled={filteredTransactions.length === 0}
                          className="inline-flex cursor-pointer w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-4 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-400/15 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2 xl:col-span-1 xl:w-auto"
                        >
                          <Download size={17} strokeWidth={1.9} />
                          Download Records
                        </button>
                      </div>

                      {(selectedFromDate || selectedToDate || receiptSearch.trim()) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFromDate("");
                            setSelectedToDate("");
                            setReceiptSearch("");
                          }}
                          className="self-start cursor-pointer rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/15 sm:self-end"
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-3xl border border-white/20 bg-white/10 shadow-xl backdrop-blur-xl">
                    <div className="hidden lg:grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr_0.7fr] gap-2 border-b border-white/15 bg-white/10 px-4 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                      <div>Date</div>
                      <div>Time</div>
                      <div>Phone</div>
                      <div>Amount</div>
                      <div>M-Pesa Code</div>
                      <div>Status</div>
                      <div>Action</div>
                    </div>

                    <div className="max-h-[480px] overflow-y-auto">
                      {historyLoading ? (
                        <div className="flex flex-col items-center justify-center gap-3 p-12 text-white/60">
                          <Loader2 size={24} className="animate-spin text-emerald-400" />
                          <p className="text-sm font-medium">Updating history...</p>
                        </div>
                      ) : historyError ? (                        <div className="p-6 text-sm text-red-200">
                          {historyError}
                        </div>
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
                                className="grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr_0.7fr] gap-3 border-b border-white/5 px-4 py-4 text-sm text-white/85"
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
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(item.id)}
                                    className="inline-flex cursor-pointer h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/50 transition hover:border-red-300/30 hover:bg-red-500/15 hover:text-red-200"
                                    title="Delete transaction"
                                  >
                                    <Trash2 size={15} strokeWidth={1.8} />
                                  </button>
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
                                      type="button"
                                      onClick={() => handleDelete(item.id)}
                                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60 transition hover:bg-red-500/20 hover:text-red-300"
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
            </main>
          </div>
        )}
      </div>
    </div>
  );
}
