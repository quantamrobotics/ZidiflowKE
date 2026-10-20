/* eslint-disable no-unused-vars */
// /* eslint-disable no-undef */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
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
  Package,
  Pencil,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  User,
  ScanLine,
  X,
  XCircle,
  LayoutDashboard,
  Users,
  Activity,
  ArrowLeft,
  TrendingUp,
  SendHorizontal,
  ShoppingCart,
  Clock,
  ChevronDown,
  ReceiptText,
  Printer
} from "lucide-react";
import { loadFirebaseAuthClient, loadFirebaseClient } from "./firebaseClient";
import AuthRoleSelector from "./components/AuthRoleSelector";
import CalculatorModal from "./components/CalculatorModal";
import GoogleLogo from "./components/GoogleLogo";
import OperatorLogin from "./components/OperatorLogin";
import Spinner from "./components/Spinner";
import AdminOverviewView from "./views/AdminOverviewView";
import HistoryView from "./views/HistoryView";
import InventoryView from "./views/InventoryView";
import OperatorsView from "./views/OperatorsView";
import CheckoutView from "./views/CheckoutView";
import SettingsView from "./views/SettingsView";
import LandingPage from "./components/LandingPage";

const backendBaseUrl =
  import.meta.env.VITE_BACKEND_BASE_URL?.replace(/\/$/, "");
const successSoundPath = "/success.mp3";
const HIGH_PRIORITY_TOAST_DURATION_MS = 5000;
const LOW_PRIORITY_TOAST_DURATION_MS = 2500;
const DEFAULT_HISTORY_LIMIT = 20;
const HISTORY_QUERY_DEBOUNCE_MS = 400;
const RECEIPT_ACTION_STORAGE_KEY = "zidiflow-receipt-actions";
const HOME_ROUTE = "/Home";
const APP_ROUTE = "/app";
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

const isMobileDevice = () => {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
};

function formatPhoneDisplay(phone) {
  if (!phone) return "—";

  const value = String(phone);

  if (value.length < 12) return value;

  return `+${value.slice(0, 5)}****${value.slice(-3)}`;
}

function formatAmount(amount) {
  if (amount === null || amount === undefined || amount === "") return "—";
  return new Intl.NumberFormat("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(amount));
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

function escapeReceiptHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function loadReceiptActionIds() {
  if (typeof window === "undefined") return [];

  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(RECEIPT_ACTION_STORAGE_KEY) || "[]",
    );

    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function persistReceiptActionIds(ids) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RECEIPT_ACTION_STORAGE_KEY, JSON.stringify(ids));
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
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
  }

  if (status === "Cancelled") {
    return "border-red-500/30 bg-red-500/10 text-red-400";
  }

  if (status === "No Response") {
    return "border-slate-500/30 bg-slate-500/10 text-slate-400";
  }

  if (status === "Declined" || status === "Failed") {
    return "border-red-500/30 bg-red-500/10 text-red-400";
  }

  return "border-amber-500/30 bg-amber-500/10 text-amber-400";
}

function getFailedPaymentMessage(status) {
  if (status === "Cancelled") return "Payment Cancelled.";
  if (status === "No Response") return "No Response from Customer.";
  if (status === "Declined") return "Transaction declined.";
  if (status === "Failed") return "Transaction failed.";
  return "";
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
    "auth/account-exists-with-different-credential":
      "That email already exists on ZidiFlow, but Google is not linked to it yet.",
    "auth/popup-closed-by-user": "Google sign in was cancelled.",
    "auth/popup-blocked": "Please allow popups to sign in with Google.",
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

const filterHistoryRows = (
  rows,
  {
    isAdmin,
    receiptSearch,
    selectedFromDate,
    selectedOperatorId,
    selectedToDate,
  },
) => {
  const hiddenStatuses = ["Cancelled", "No Response", "Declined", "Failed"];
  const normalizedReceiptSearch = receiptSearch.trim().toLowerCase();

  let filtered = rows.filter(
    (item) => !hiddenStatuses.includes(item.status) && !item.deleted,
  );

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
        .startsWith(normalizedReceiptSearch),
    );
  }

  if (isAdmin && selectedOperatorId) {
    filtered = filtered.filter(
      (item) => (item.operatorId || "") === selectedOperatorId,
    );
  }

  return filtered;
};

const getTransactionTotal = (tx) => {
  if (!tx) return 0;
  const isSplit = String(tx.paymentMethod).toUpperCase() === "SPLIT";
  const cash = Number(tx.splitCash) || 0;
  const mpesa = Number(tx.splitMpesa || tx.mpesaAmount) || 0;
  const amt = Number(tx.amount) || 0;
  if (isSplit && (cash > 0 || mpesa > 0)) return Math.max(amt, cash + mpesa);
  if (Array.isArray(tx.items) && tx.items.length > 0 && tx.subtotal) {
    const calcTotal = Math.max(0, (Number(tx.subtotal) || 0) - (Number(tx.discount) || 0));
    if (calcTotal > amt && (isSplit || amt < calcTotal)) return calcTotal;
  }
  return amt;
};

const getCollectedTotal = (rows) =>
  rows
    .filter((item) => item.status === "Complete")
    .reduce((sum, item) => sum + getTransactionTotal(item), 0);

const sortHistoryRowsByNewest = (rows) =>
  [...rows].sort((a, b) => {
    const dateCompare = String(b.date || "").localeCompare(
      String(a.date || ""),
    );

    if (dateCompare !== 0) {
      return dateCompare;
    }

    return String(b.time || "").localeCompare(String(a.time || ""));
  });

function getZidiFlowRoute() {
  if (typeof window === "undefined") return HOME_ROUTE;
  return window.location.pathname === APP_ROUTE ? APP_ROUTE : HOME_ROUTE;
}

export default function MpesaDemoLanding() {
  const [currentRoute, setCurrentRoute] = useState(getZidiFlowRoute);
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("idle");
  const [transactions, setTransactions] = useState([]);
  const [metricsTransactions, setMetricsTransactions] = useState([]);
  const [dailyMetrics, setDailyMetrics] = useState([]);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState({
    visible: false,
    text: "",
    type: "success",
    priority: "low",
    id: 0,
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [verifyingIdentity, setVerifyingIdentity] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authEntryMode, setAuthEntryMode] = useState("select");
  const [selectedFromDate, setSelectedFromDate] = useState("");
  const [selectedToDate, setSelectedToDate] = useState("");
  const [receiptSearch, setReceiptSearch] = useState("");
  const [selectedOperatorId, setSelectedOperatorId] = useState("");
  const [showDownloadConfirmation, setShowDownloadConfirmation] =
    useState(false);
  const [downloadRecords, setDownloadRecords] = useState([]);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [downloadFormat, setDownloadFormat] = useState("pdf");
  const [latestReceiptTransaction, setLatestReceiptTransaction] =
    useState(null);
  const [pendingCartSnapshot, setPendingCartSnapshot] = useState(null);
  const [receiptActionIds, setReceiptActionIds] = useState(loadReceiptActionIds);
  const [showDocPreview, setShowDocPreview] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authMessageType, setAuthMessageType] = useState("error");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [activeView, setActiveView] = useState("");
  const [inventory, setInventory] = useState([]);
  const [loadingInventory, setLoadingInventory] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (![HOME_ROUTE, APP_ROUTE].includes(window.location.pathname)) {
      window.history.replaceState({}, "", HOME_ROUTE);
      setCurrentRoute(HOME_ROUTE);
    }

    const handlePopState = () => {
      setCurrentRoute(getZidiFlowRoute());
      window.scrollTo(0, 0);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeView]);

  const [mpesaSettings, setMpesaSettings] = useState(emptyMpesaSettings);
  const [mpesaSettingsMeta, setMpesaSettingsMeta] = useState(
    emptyMpesaSettingsMeta,
  );
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsTesting, setSettingsTesting] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [operators, setOperators] = useState([]);
  const [operatorsLoading, setOperatorsLoading] = useState(false);
  const [operatorSaving, setOperatorSaving] = useState(false);
  const [newOperator, setNewOperator] = useState({
    name: "",
    nationalId: "",
    phone: "",
  });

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

  const hideToast = () => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }

    setToast({
      visible: false,
      text: "",
      type: "success",
      priority: "low",
      id: 0,
    });
  };

  const showToast = (text, type = "success", options = {}) => {
    const requestedPriority =
      typeof options === "string" ? options : options.priority;
    const priority =
      requestedPriority === "high" || requestedPriority === "low"
        ? requestedPriority
        : type === "error"
          ? "high"
          : "low";
    const duration =
      priority === "high"
        ? HIGH_PRIORITY_TOAST_DURATION_MS
        : LOW_PRIORITY_TOAST_DURATION_MS;

    setToast({
      visible: true,
      text,
      type,
      priority,
      id: Date.now(),
    });

    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    toastTimeoutRef.current = setTimeout(() => {
      setToast({
        visible: false,
        text: "",
        type: "success",
        priority: "low",
        id: 0,
      });
      toastTimeoutRef.current = null;
    }, duration);
  };

  const claimSessionLock = async (currentUser) => {
    const { db, firestoreModule } = await getFirebaseClient();
    const sessionId = getOrCreateDeviceSessionId();

    const isOperatorUid = currentUser.uid.startsWith("operator_");
    const collectionName = isOperatorUid ? "operators" : "users";
    const docId = isOperatorUid ? currentUser.uid.replace("operator_", "") : currentUser.uid;

    const docRef = firestoreModule.doc(db, collectionName, docId);

    if (isOperatorUid) {
      await firestoreModule.updateDoc(docRef, {
        activeSession: sessionId,
      });
    } else {
      await firestoreModule.setDoc(
        docRef,
        {
          email: currentUser.email || null,
          role: "admin",
          activeSession: sessionId,
        },
        { merge: true },
      );
    }

    sessionMismatchHandledRef.current = false;
  };

  const clearSessionLock = async (currentUser) => {
    try {
      if (!currentUser?.uid) return;

      const currentSessionId = localStorage.getItem("deviceSessionId");
      if (!currentSessionId) return;

      const isOperatorUid = currentUser.uid.startsWith("operator_");
      const payload = isOperatorUid
        ? {
            operatorId: currentUser.uid.replace("operator_", ""),
            deviceSessionId: currentSessionId,
          }
        : {
            email: currentUser.email,
            deviceSessionId: currentSessionId,
          };

      await fetch(`${backendBaseUrl}/auth/clear-session`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      console.error("Session cleanup failed:", error);
      // We don't throw here to avoid blocking logout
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
  
  const userRole = userProfile?.role || null;
  const isAdmin = userRole === "admin";
  const isOperator = userRole === "operator";
  const operatorProfile = userProfile?.operator || null;
  const operatorSuspended =
    isOperator && operatorProfile?.status === "suspended";
  const operatorDeleted =
    isOperator && operatorProfile?.status === "deleted";
  const effectiveUserUid = isOperator ? userProfile?.adminUid : user?.uid;
  const normalizedHistoryReceiptSearch = receiptSearch.trim().toUpperCase();
  const hasActiveHistoryQuery = Boolean(
    selectedFromDate ||
      selectedToDate ||
      normalizedHistoryReceiptSearch ||
      (isAdmin && selectedOperatorId),
  );
  const hasSavedSecrets =
    mpesaSettingsMeta.hasConsumerSecret && mpesaSettingsMeta.hasPasskey;
  const hasPaymentConfig = mpesaSettingsMeta.configured;
  const canRequestPayments =
    Boolean(user) &&
    !operatorSuspended &&
    !operatorDeleted &&
    (isOperator || (isAdmin && hasPaymentConfig));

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
      const messageText = "Please enter both email and password.";
      setAuthMessage(messageText);
      setAuthMessageType("error");
      showToast(messageText, "error");
      return;
    }

    if (password !== confirmPassword) {
      const messageText = "Passwords do not match.";
      setAuthMessage(messageText);
      setAuthMessageType("error");
      showToast(messageText, "error");
      return;
    }

    try {
      setAuthLoading(true);
      setAuthMessage("");

      const { auth, authModule } = await getFirebaseClient();
      const userCredential = await authModule.createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );

      await authModule.sendEmailVerification(userCredential.user);

      await authModule.signOut(auth);

      setAuthMode("login");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      const successMessage =
        "Account created. Please check your email and verify before logging in.";
      setAuthMessage(successMessage);
      setAuthMessageType("success");

      showToast(
        successMessage,
        "success",
        { priority: "high" },
      );
    } catch (error) {
      const friendlyMessage = error?.code
        ? getFriendlyFirebaseError(error, "signup")
        : error.message ||
          "Unable to Create account right now. Please try again.";
      setAuthMessage(friendlyMessage);
      setAuthMessageType("error");
      showToast(friendlyMessage, "error");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!email || !password) {
      const messageText = "Please enter both email and password.";
      setAuthMessage(messageText);
      setAuthMessageType("error");
      showToast(messageText, "error");
      return;
    }

    try {
      setAuthLoading(true);
      setVerifyingIdentity(true);
      setAuthMessage("");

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
        const messageText =
          "No account exists with that email. Please sign up first.";
        setAuthMessage(messageText);
        setAuthMessageType("error");
        showToast(messageText, "error");
        return;
      }

      if (sessionCheckData.blocked) {
        const messageText =
          "User is already Logged in into another device, please log out and try again.";
        setAuthMessage(messageText);
        setAuthMessageType("error");
        showToast(messageText, "error");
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
        const messageText =
          "Please verify your email address before logging in.";
        setAuthMessage(messageText);
        setAuthMessageType("error");
        showToast(messageText, "error");
        return;
      }

      await claimSessionLock(userCredential.user);
      await loadUserProfile(userCredential.user);
      await loadMpesaSettings(userCredential.user);
      setAuthMessage("");
      showToast("Logged in successfully.", "success");
    } catch (error) {
      const friendlyMessage = getFriendlyFirebaseError(error, "login");
      setAuthMessage(friendlyMessage);
      setAuthMessageType("error");
      showToast(friendlyMessage, "error");
    } finally {
      setAuthLoading(false);
      setVerifyingIdentity(false);
    }
  };

  const loadOperators = async () => {
    if (!user || userRole !== "admin") return;

    try {
      setOperatorsLoading(true);
      const headers = await createAuthorizedHeaders(user);
      const response = await fetch(`${backendBaseUrl}/operators`, { headers });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Unable to load operators.");
      }

      setOperators(data.operators || []);
    } catch (error) {
      showToast(error.message || "Unable to load operators.", "error");
    } finally {
      setOperatorsLoading(false);
    }
  };

  const handleCreateOperator = async (event) => {
    event.preventDefault();

    if (!/^\d{8,9}$/.test(newOperator.nationalId)) {
      showToast("National ID must be 8 or 9 digits.", "error");
      return;
    }

    try {
      setOperatorSaving(true);
      const headers = await createAuthorizedHeaders(user);
      const response = await fetch(`${backendBaseUrl}/operators`, {
        method: "POST",
        headers,
        body: JSON.stringify(newOperator),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Unable to add operator.");
      }

      setNewOperator({ name: "", nationalId: "", phone: "" });
      showToast(`Operator added. ID: ${data.operator.id}`, "success");
    } catch (error) {
      showToast(error.message || "Unable to add operator.", "error");
    } finally {
      setOperatorSaving(false);
    }
  };

  const updateOperator = async (operator, payload, successMessage) => {
    try {
      // Use saving state for visual feedback
      setOperatorSaving(true);
      const headers = await createAuthorizedHeaders(user);
      const response = await fetch(`${backendBaseUrl}/operators/${operator.id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Unable to update operator.");
      }

      showToast(successMessage, "success");
    } catch (error) {
      showToast(error.message || "Unable to update operator.", "error");
    } finally {
      setOperatorSaving(false);
    }
  };

  const handleEditOperator = async (operator, updatedData) => {
    if (!updatedData) return;

    if (updatedData.nationalId && !/^\d{8,9}$/.test(updatedData.nationalId)) {
      showToast("National ID must be 8 or 9 digits.", "error");
      return;
    }

    await updateOperator(
      operator,
      updatedData,
      "Operator details updated.",
    );
  };

  const handleToggleOperatorStatus = async (operator) => {
    const nextStatus = operator.status === "active" ? "suspended" : "active";
    await updateOperator(
      operator,
      { status: nextStatus },
      nextStatus === "active" ? "Operator unsuspended." : "Operator suspended.",
    );
  };

  const handleResetOperatorPin = async (operator) => {
    await updateOperator(
      operator,
      { resetPin: true },
      "Operator PIN reset. They will set a new PIN on next login.",
    );
  };

  const handleDeleteOperator = async (operator) => {
    try {
      setOperatorSaving(true);
      const headers = await createAuthorizedHeaders(user);
      const response = await fetch(`${backendBaseUrl}/operators/${operator.id}`, {
        method: "DELETE",
        headers,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Unable to delete operator.");
      }

      showToast("Operator deleted.", "delete");
    } catch (error) {
      showToast(error.message || "Unable to delete operator.", "error");
    } finally {
      setOperatorSaving(false);
    }
  };

  const loadUserProfile = async (currentUser = getCurrentAuthUser(), isBackground = false) => {
    if (!currentUser) {
      setUserProfile(null);
      return null;
    }

    try {
      if (!isBackground) setProfileLoading(true);
      const token = await currentUser.getIdToken();
      const response = await fetch(`${backendBaseUrl}/auth/profile`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();

      if (response.status === 403 && (data.operatorSuspended || data.operatorDeleted)) {
        const fallbackProfile = {
          role: "operator",
          uid: currentUser.uid,
          operator: { 
            status: data.operatorDeleted ? "deleted" : "suspended", 
            id: data.operatorId || "" 
          }
        };
        setUserProfile(fallbackProfile);
        return fallbackProfile;
      }

      if (!response.ok) {
        throw new Error(data?.error || "Unable to load account profile.");
      }

      setUserProfile(data);
      return data;
    } catch (error) {
      const likelyOperator = currentUser.uid.startsWith("operator_");
      
      const fallbackProfile = {
        role: likelyOperator ? "operator" : "admin",
        uid: currentUser.uid,
        email: currentUser.email || "",
        businessName: "",
      };
      setUserProfile(fallbackProfile);
      return fallbackProfile;
    } finally {
      setProfileLoading(false);
    }
  };

  const verifyRegisteredSession = async (loginEmail) => {
    const normalizedEmail = String(loginEmail || "").trim().toLowerCase();

    if (!normalizedEmail) {
      throw new Error("Unable to read the selected Google account email.");
    }

    const deviceSessionId = getOrCreateDeviceSessionId();
    const sessionCheckResponse = await fetch(
      `${backendBaseUrl}/auth/check-session`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
          deviceSessionId,
        }),
      },
    );

    const sessionCheckData = await sessionCheckResponse.json();

    if (!sessionCheckResponse.ok) {
      throw new Error(sessionCheckData?.error || "Unable to verify session.");
    }

    if (!sessionCheckData.exists) {
      throw new Error(
        "No ZidiFlow account exists with that Google email. Please sign up first.",
      );
    }

    if (sessionCheckData.blocked) {
      throw new Error(
        "User is already Logged in into another device, please log out and try again.",
      );
    }

    return normalizedEmail;
  };

  const handleGoogleLogin = async () => {
    try {
      setAuthLoading(true);
      setVerifyingIdentity(true);
      setAuthMessage("");

      const { auth, authModule } = await getFirebaseClient();
      const provider = new authModule.GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: "select_account",
      });

      const userCredential = await authModule.signInWithPopup(auth, provider);

      try {
        const normalizedEmail = await verifyRegisteredSession(
          userCredential.user.email,
        );

        if (!userCredential.user.emailVerified) {
          await authModule.signOut(auth);
          throw new Error("Please verify your Google email before logging in.");
        }

        await claimSessionLock(userCredential.user);
        await loadUserProfile(userCredential.user);
        await loadMpesaSettings(userCredential.user);
        setEmail(normalizedEmail);
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        showToast("Logged in successfully with Google.", "success");
      } catch (sessionError) {
        if (sessionError.message?.includes("No ZidiFlow account exists")) {
          await userCredential.user.delete().catch(() => {});
        }
        await authModule.signOut(auth);
        localStorage.removeItem("deviceSessionId");
        throw sessionError;
      }
    } catch (error) {
      const messageText =
        error?.code === "auth/popup-closed-by-user"
          ? "Google sign in was cancelled."
          : error?.code === "auth/popup-blocked"
            ? "Please allow popups to sign in with Google."
            : error.message || getFriendlyFirebaseError(error, "login");
      setAuthMessage(messageText);
      setAuthMessageType("error");
      showToast(messageText, "error");
    } finally {
      setAuthLoading(false);
      setVerifyingIdentity(false);
    }
  };



  const handleOperatorLogin = async ({ operatorId, pin }) => {
    if (!/^\d{6}$/.test(operatorId)) {
      const messageText = "Enter a valid 6-digit operator ID.";
      setAuthMessage(messageText);
      setAuthMessageType("error");
      showToast(messageText, "error");
      return null;
    }

    if (pin && !/^\d{4}$/.test(pin)) {
      const messageText = "PIN must be exactly 4 digits.";
      setAuthMessage(messageText);
      setAuthMessageType("error");
      showToast(messageText, "error");
      return null;
    }

    try {
      setAuthLoading(true);
      setAuthMessage("");

      const deviceSessionId = getOrCreateDeviceSessionId();

      const response = await fetch(`${backendBaseUrl}/auth/operator-login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ operatorId, pin, deviceSessionId }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Unable to log in operator.");
      }

      if (data.requiresPinSetup || data.requiresPin) {
        if (data.requiresPinSetup) {
          const messageText =
            "Create your 4-digit PIN to finish operator setup.";
          setAuthMessage(messageText);
          setAuthMessageType("success");
          showToast(messageText, "success", { priority: "high" });
        } else {
          setAuthMessage("");
        }
        return data;
      }
      const { auth, authModule } = await getFirebaseClient();
      
      console.log("[Auth] Cleaning up previous session...");
      await authModule.signOut(auth).catch(() => {});
      
      await new Promise(resolve => setTimeout(resolve, 500));

      if (!data.customToken) {
        throw new Error("Server did not return an authentication token.");
      }

      const userCredential = await authModule.signInWithCustomToken(
        auth,
        data.customToken,
      );

      // Session lock is claimed by backend for operators; reset mismatch handler for fresh session
      sessionMismatchHandledRef.current = false;
      await loadUserProfile(userCredential.user);
      setAuthEntryMode("select");
      setActiveView("checkout");
      showToast("Operator logged in successfully.", "success");
      return data;
    } catch (error) {
      const messageText = error.message || "Unable to log in operator.";
      setAuthMessage(messageText);
      setAuthMessageType("error");
      showToast(messageText, "error");
      return null;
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
          const isOperatorUid = currentUser?.uid?.startsWith("operator_");
          
          if (currentUser && !currentUser.emailVerified && !isOperatorUid) {
            setUser(null);
          } else {
            setUser(currentUser || null);
          }

          setAuthReady(true);
          setHistoryLoading(false);

          if (!currentUser || (currentUser && !currentUser.emailVerified && !isOperatorUid)) {
            sessionMismatchHandledRef.current = false;
            setUserProfile(null);
            // setAuthEntryMode("select"); // Keep the current entry mode during signup
            setMpesaSettings(emptyMpesaSettings);
            setMpesaSettingsMeta(emptyMpesaSettingsMeta);
            setSettingsMessage("");
            setShowSettingsPanel(false);
            setOperators([]);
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
    if (!authReady || !user) return;

    loadUserProfile(user);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user]);

  useEffect(() => {
    if (!user?.uid || !userRole) return undefined;

    let unsubscribe = () => {};
    let active = true;

    const watchUserSession = async () => {
      const { auth, authModule, db, firestoreModule } =
        await getFirebaseClient();

      if (!active) {
        return;
      }

      const isOperatorUid = user.uid.startsWith("operator_");
      const collectionName = isOperatorUid ? "operators" : "users";
      const docId = isOperatorUid ? user.uid.replace("operator_", "") : user.uid;

      const docRef = firestoreModule.doc(db, collectionName, docId);

      unsubscribe = firestoreModule.onSnapshot(docRef, (snap) => {
        if (!snap.exists()) return;

        // Ignore local cache snapshots (IndexedDB) which may contain stale session data.
        // Session conflicts must only be evaluated against authoritative server data.
        if (snap.metadata?.fromCache) {
          return;
        }

        const data = snap.data();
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
  }, [user, userRole]);

  useEffect(() => {
    if (!user?.uid || userRole !== "operator") return undefined;

    const intervalId = window.setInterval(() => {
      loadUserProfile(user, true);
    }, 10000);

    return () => window.clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, userRole]);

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

      if (user) {
        // If the operator has been deleted from the system,
        // permanently remove their Auth record upon secure exit.
        if (operatorDeleted) {
          try {
            await user.delete();
          } catch (deleteError) {
            console.warn("Operator Auth record cleanup deferred:", deleteError.message);
            // If delete fails (e.g. requires recent login), we still proceed with sign out
          }
        }
        await clearSessionLock(user);
      }
      localStorage.removeItem("deviceSessionId");
      const { auth, authModule } = await getFirebaseClient();
      await authModule.signOut(auth);
      setTransactions([]);
      setDailyMetrics([]);
      setOperators([]);
      setUserProfile(null);
      setHistoryError("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setAuthEntryMode("select");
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

    if (!user?.uid || !effectiveUserUid) {
      setTransactions([]);
      setDailyMetrics([]);
      setHistoryLoading(false);
      return undefined;
    }

    let unsubscribe = () => {};
    let unsubscribeMetrics = () => {};
    let active = true;
    let debounceId = null;

    setHistoryLoading(true);

    const watchTransactions = async () => {
      const { db, firestoreModule } = await getFirebaseClient();

      if (!active) {
        return;
      }

      const transactionsCollection = firestoreModule.collection(
        db,
        "transactions",
      );
      const baseConstraints = [
        firestoreModule.where("uid", "==", effectiveUserUid),
      ];

      if (isOperator && operatorProfile?.id) {
        baseConstraints.push(
          firestoreModule.where("operatorId", "==", operatorProfile.id),
        );
      }

      const mapSnapshotRows = (snapshot) =>
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

      // Stable sync for metrics fallback (always loads 500 most recent)
      const metricsQuery = firestoreModule.query(
        transactionsCollection,
        ...baseConstraints,
        firestoreModule.limit(500),
      );

      unsubscribeMetrics = firestoreModule.onSnapshot(
        metricsQuery,
        (snapshot) => {
          setMetricsTransactions(sortHistoryRowsByNewest(mapSnapshotRows(snapshot)));
        }
      );

      if (hasActiveHistoryQuery) {
        debounceId = window.setTimeout(async () => {
          try {
            const queryConstraints = [...baseConstraints];

            if (normalizedHistoryReceiptSearch) {
              queryConstraints.push(
                firestoreModule.where(
                  "mpesaCode",
                  ">=",
                  normalizedHistoryReceiptSearch,
                ),
                firestoreModule.where(
                  "mpesaCode",
                  "<=",
                  `${normalizedHistoryReceiptSearch}\uf8ff`,
                ),
                firestoreModule.orderBy("mpesaCode"),
              );
            } else {
              if (selectedFromDate) {
                queryConstraints.push(
                  firestoreModule.where("date", ">=", selectedFromDate),
                );
              }

              if (selectedToDate) {
                queryConstraints.push(
                  firestoreModule.where("date", "<=", selectedToDate),
                );
              }

              if (isAdmin && selectedOperatorId) {
                queryConstraints.push(
                  firestoreModule.where("operatorId", "==", selectedOperatorId),
                );
              }

              queryConstraints.push(
                firestoreModule.orderBy("date", "desc"),
                firestoreModule.orderBy("time", "desc"),
              );
            }

            unsubscribe = firestoreModule.onSnapshot(
              firestoreModule.query(transactionsCollection, ...queryConstraints),
              (snapshot) => {
                if (!active) return;
                setTransactions(sortHistoryRowsByNewest(mapSnapshotRows(snapshot)));
                setHistoryError("");
                setHistoryLoading(false);
              },
              (error) => {
                if (!active) return;
                setHistoryLoading(false);
                setHistoryError(
                  error.message || "Unable to query transaction history.",
                );
              },
            );
          } catch (error) {
            if (active) {
              setHistoryError(
                error.message || "Unable to query transaction history.",
              );
              showToast(
                error.message || "Unable to query transaction history.",
                "error",
              );
            }
          }
        }, HISTORY_QUERY_DEBOUNCE_MS);
        return;
      }

      // Match the delayed startup used by filtered searches. On a fresh sign-in,
      // Firestore may initialize before the authenticated profile has settled.
      debounceId = window.setTimeout(() => {
        if (!active) return;

        const transactionsQuery = firestoreModule.query(
          transactionsCollection,
          ...baseConstraints,
          firestoreModule.limit(DEFAULT_HISTORY_LIMIT),
        );

        unsubscribe = firestoreModule.onSnapshot(
          transactionsQuery,
          (snapshot) => {
            if (!active) return;
            setTransactions(sortHistoryRowsByNewest(mapSnapshotRows(snapshot)));
            setHistoryError("");
            setHistoryLoading(false);
          },
          (error) => {
            if (!active) return;
            setHistoryLoading(false);
            setHistoryError(
              error.message || "Unable to load transaction history.",
            );
          },
        );
      }, HISTORY_QUERY_DEBOUNCE_MS);
    };

    watchTransactions().catch((error) => {
      if (active) {
        setHistoryLoading(false);
        setHistoryError(error.message || "Unable to load transaction history.");
      }
    });

    return () => {
      active = false;
      if (debounceId) {
        window.clearTimeout(debounceId);
      }
      unsubscribeMetrics();
      unsubscribe();
    };
  }, [
    authReady,
    user,
    effectiveUserUid,
    hasActiveHistoryQuery,
    isAdmin,
    isOperator,
    normalizedHistoryReceiptSearch,
    operatorProfile?.id,
    selectedFromDate,
    selectedOperatorId,
    selectedToDate,
  ]);

  useEffect(() => {
    if (!authReady) return undefined;

    if (!user?.uid || !effectiveUserUid) {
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

      // Operators fetch their own metrics if they exist, otherwise they fall back to business metrics
      // Actually, let's just fetch the business metrics for now to ensure they see the full total
      // unless we want to separate them. Given the user's issue, business metrics is a good start.
      const metricsUid = isOperator ? `operator_${operatorProfile.id}` : effectiveUserUid;

      const dailyMetricsQuery = firestoreModule.query(
        firestoreModule.collection(db, "paymentMetrics", metricsUid, "daily"),
        firestoreModule.where("date", ">=", formatDateInputValue(periodStart)),
        firestoreModule.orderBy("date", "desc"),
      );

      // If operator metrics are empty, we can optionally fall back to admin metrics
      // but let's keep it simple for now.

      unsubscribe = firestoreModule.onSnapshot(
        dailyMetricsQuery,
        (snapshot) => {
          if (snapshot.empty && isOperator) {
            // Fallback to admin metrics for operators if their own are empty (for backward compatibility)
            const adminMetricsQuery = firestoreModule.query(
              firestoreModule.collection(db, "paymentMetrics", effectiveUserUid, "daily"),
              firestoreModule.where("date", ">=", formatDateInputValue(periodStart)),
              firestoreModule.orderBy("date", "desc"),
            );
            
            firestoreModule.getDocs(adminMetricsQuery).then(adminSnap => {
               if (active) {
                 setDailyMetrics(
                   adminSnap.docs.map((doc) => ({
                     id: doc.id,
                     ...doc.data(),
                   })),
                 );
                 setMetricsLoading(false);
               }
            });
            return;
          }

          setDailyMetrics(
            snapshot.docs.map((doc) => ({
              id: doc.id,
              ...doc.data(),
            })),
          );
          setMetricsLoading(false);
        },
        () => {
          setDailyMetrics([]);
          setMetricsLoading(false);
        },
      );
    };

    watchDailyMetrics().catch(() => {
      if (active) {
        setDailyMetrics([]);
        setMetricsLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authReady, user, userRole, effectiveUserUid, isOperator, operatorProfile?.id]);

  useEffect(() => {
    if (!authReady || !user?.uid || userRole !== "admin") return;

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
  }, [authReady, user, userRole]);

  useEffect(() => {
    if (!authReady || !user?.uid || userRole !== "admin") {
      setOperators([]);
      return undefined;
    }

    let unsubscribe = () => {};
    let active = true;
    let startupId = null;

    setOperatorsLoading(true);

    const watchOperators = async () => {
      // Fetch through the authorized API first so the staff list is available
      // even if Firestore initially serves an empty cached snapshot.
      loadOperators();

      const { db, firestoreModule } = await getFirebaseClient();
      
      if (!active) return;

      const operatorsQuery = firestoreModule.query(
        firestoreModule.collection(db, "operators"),
        firestoreModule.where("adminUid", "==", user.uid)
      );
      
      unsubscribe = firestoreModule.onSnapshot(
        operatorsQuery,
        (snapshot) => {
          if (snapshot.metadata.fromCache && snapshot.empty) return;

          const ops = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          setOperators(ops);
          setOperatorsLoading(false);
        },
        (error) => {
          console.error("Operators sync error:", error);
          setOperatorsLoading(false);
          showToast("Unable to sync operator data in real-time.", "error");
        }
      );
    };

    startupId = window.setTimeout(() => {
      watchOperators().catch((error) => {
        if (active) {
          setOperatorsLoading(false);
          showToast("Error establishing real-time personnel link.", "error");
        }
      });
    }, HISTORY_QUERY_DEBOUNCE_MS);

    return () => {
      active = false;
      if (startupId) window.clearTimeout(startupId);
      unsubscribe();
    };
  }, [authReady, user, userRole]);

  // ── Single shared inventory listener ──────────────────────────────────────
  // This one listener serves InventoryView, CheckoutView, AND the low-stock
  // alert badge — eliminating 3 separate identical Firestore subscriptions.
  useEffect(() => {
    if (!authReady || !user?.uid) {
      setInventory([]);
      setLoadingInventory(false);
      return undefined;
    }

    const isOperatorUid = user?.uid?.startsWith("operator_");
    const targetInventoryUid = (isOperator || isOperatorUid)
      ? userProfile?.adminUid
      : (effectiveUserUid || user?.uid);

    // If this is an operator account and adminUid is not yet loaded, wait
    if ((isOperator || isOperatorUid) && !targetInventoryUid) {
      setLoadingInventory(true);
      return undefined;
    }

    if (!targetInventoryUid) {
      setInventory([]);
      setLoadingInventory(false);
      return undefined;
    }

    let unsubscribe = () => {};
    let active = true;
    setLoadingInventory(true);

    const watchInventory = async () => {
      const { db, firestoreModule } = await getFirebaseClient();
      if (!active) return;

      const col = firestoreModule.collection(db, "inventory", targetInventoryUid, "items");
      const q = firestoreModule.query(col, firestoreModule.orderBy("name", "asc"));
      unsubscribe = firestoreModule.onSnapshot(q, (snap) => {
        if (!active) return;
        setInventory(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoadingInventory(false);
      }, (error) => {
        console.error("Inventory sync error:", error);
        if (active) setLoadingInventory(false);
      });
    };

    watchInventory().catch(() => { if (active) setLoadingInventory(false); });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [authReady, user, isOperator, userProfile?.adminUid, effectiveUserUid]);

  // Derive inventory alert status from the shared inventory — zero extra reads.
  const inventoryAlert = useMemo(() => {
    if (!inventory.length) return null;
    let hasOut = false;
    let hasLow = false;
    inventory.forEach((item) => {
      const q = Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 0;
      const threshold = item.lowStockThreshold !== undefined ? Number(item.lowStockThreshold) : 10;
      if (q <= 0) hasOut = true;
      else if (q <= threshold) hasLow = true;
    });
    if (hasOut) return "out";
    if (hasLow) return "low";
    return null;
  }, [inventory]);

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
        setDownloadRecords([]);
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
    if (successAudioRef.current) {
      successAudioRef.current.currentTime = 0;
      successAudioRef.current.play().catch((error) => {
        console.error("Audio play failed:", error);
      });
    }
  };

  const syncCompletedTransaction = (transaction) => {
    const id = transaction?.id || transaction?.checkoutRequestID;
    if (!id) return;

    const completedTransaction = { ...transaction, id };
    const upsert = (records) =>
      sortHistoryRowsByNewest([
        completedTransaction,
        ...records.filter((record) => record.id !== id),
      ]);

    setTransactions(upsert);
    setMetricsTransactions(upsert);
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

  const getTransactionActualTotal = (tx) => {
    if (!tx) return 0;
    const isSplit = String(tx.paymentMethod).toUpperCase() === "SPLIT";
    const cash = Number(tx.splitCash) || 0;
    const mpesa = Number(tx.splitMpesa || tx.mpesaAmount) || 0;
    const amt = Number(tx.amount) || 0;

    if (isSplit && (cash > 0 || mpesa > 0)) {
      return Math.max(amt, cash + mpesa);
    }

    if (Array.isArray(tx.items) && tx.items.length > 0 && tx.subtotal) {
      const subtotal = Number(tx.subtotal) || 0;
      const discount = Number(tx.discount) || 0;
      const calcTotal = Math.max(0, subtotal - discount);
      if (calcTotal > amt && (isSplit || amt < calcTotal)) {
        return calcTotal;
      }
    }

    return amt;
  };

  const collectionMetrics = useMemo(() => {
    const now = new Date();
    // Use Kenya time for start of periods to match Safaricom/Backend
    const kenyaTime = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Nairobi" }));
    
    const todayStart = new Date(
      kenyaTime.getFullYear(),
      kenyaTime.getMonth(),
      kenyaTime.getDate(),
    );
    const weekStart = new Date(todayStart);
    const daysSinceMonday = (todayStart.getDay() + 6) % 7;
    weekStart.setDate(todayStart.getDate() - daysSinceMonday);

    const monthStart = new Date(kenyaTime.getFullYear(), kenyaTime.getMonth(), 1);
    
    // We use a helper to get YYYY-MM-DD that doesn't depend on local offset
    const toKey = (d) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const todayKey = toKey(todayStart);
    const weekStartKey = toKey(weekStart);
    const monthStartKey = toKey(monthStart);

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
      const metricDate = String(item.date || item.id || "").trim();
      const amountValue = Number(item.total) || 0;
      const countValue = Number(item.count) || 0;

      if (!metricDate) return;

      if (metricDate === todayKey) {
        metrics.today.total += amountValue;
        metrics.today.count += countValue;
      }

      if (metricDate >= weekStartKey) {
        metrics.week.total += amountValue;
        metrics.week.count += countValue;
      }

      if (metricDate >= monthStartKey) {
        metrics.month.total += amountValue;
        metrics.month.count += countValue;
      }
    });

    metricsTransactions.forEach((item) => {
      if (item.status !== "Complete") return;

      const metricDate = String(item.date || "").trim();
      const amountValue = getTransactionActualTotal(item);

      if (!metricDate) return;

      if (metricDate === todayKey) {
        transactionMetrics.today.total += amountValue;
        transactionMetrics.today.count += 1;
      }

      if (metricDate >= weekStartKey) {
        transactionMetrics.week.total += amountValue;
        transactionMetrics.week.count += 1;
      }

      if (metricDate >= monthStartKey) {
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
  }, [dailyMetrics, metricsTransactions]);

  const filteredTransactions = useMemo(() => {
    return filterHistoryRows(transactions, {
      isAdmin,
      receiptSearch,
      selectedFromDate,
      selectedOperatorId,
      selectedToDate,
    });
  }, [
    transactions,
    selectedFromDate,
    selectedToDate,
    receiptSearch,
    selectedOperatorId,
    isAdmin,
  ]);

  const filteredSummary = useMemo(() => {
    return { totalCollected: getCollectedTotal(filteredTransactions) };
  }, [filteredTransactions]);

  const downloadSummary = useMemo(() => {
    return { totalCollected: getCollectedTotal(downloadRecords) };
  }, [downloadRecords]);

  const csvValue = (value) => {
    const stringValue = String(value ?? "");
    const safeValue = /^[=+\-@]/.test(stringValue)
      ? `${stringValue}`
      : stringValue;

    return `"${safeValue.replaceAll('"', '""')}"`;
  };

  const fetchDownloadRecords = async () => {
    const { db, firestoreModule } = await getFirebaseClient();
    const transactionsCollection = firestoreModule.collection(
      db,
      "transactions",
    );
    const queryConstraints = [
      firestoreModule.where("uid", "==", effectiveUserUid),
    ];

    if (isOperator && operatorProfile?.id) {
      queryConstraints.push(
        firestoreModule.where("operatorId", "==", operatorProfile.id),
      );
    }

    if (normalizedHistoryReceiptSearch) {
      queryConstraints.push(
        firestoreModule.where(
          "mpesaCode",
          ">=",
          normalizedHistoryReceiptSearch,
        ),
        firestoreModule.where(
          "mpesaCode",
          "<=",
          `${normalizedHistoryReceiptSearch}\uf8ff`,
        ),
        firestoreModule.orderBy("mpesaCode"),
      );
    } else {
      if (selectedFromDate) {
        queryConstraints.push(
          firestoreModule.where("date", ">=", selectedFromDate),
        );
      }

      if (selectedToDate) {
        queryConstraints.push(
          firestoreModule.where("date", "<=", selectedToDate),
        );
      }

      if (isAdmin && selectedOperatorId) {
        queryConstraints.push(
          firestoreModule.where("operatorId", "==", selectedOperatorId),
        );
      }

      queryConstraints.push(
        firestoreModule.orderBy("date", "desc"),
        firestoreModule.orderBy("time", "desc"),
      );
    }

    const querySnapshot = await firestoreModule.getDocs(
      firestoreModule.query(transactionsCollection, ...queryConstraints),
    );
    const rows = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return filterHistoryRows(sortHistoryRowsByNewest(rows), {
      isAdmin,
      receiptSearch,
      selectedFromDate,
      selectedOperatorId,
      selectedToDate,
    });
  };

  const handleDownloadRecords = async () => {
    try {
      setDownloadLoading(true);
      const records = await fetchDownloadRecords();

      if (records.length === 0) {
        setDownloadRecords([]);
        showToast("No records available to download.", "error");
        return;
      }

      setDownloadRecords(records);
      setShowDownloadConfirmation(true);
    } catch (error) {
      showToast(
        error.message || "Unable to prepare records for download.",
        "error",
      );
    } finally {
      setDownloadLoading(false);
    }
  };

  const confirmDownloadRecords = () => {
    if (downloadRecords.length === 0) {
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
      generatePDF(downloadRecords);
    } else {
      const displayBusinessName = userProfile?.businessName || mpesaSettings.businessName || "ZidiFlow";
      const rows = [
        ["REPORT HEADER"],
        ["Business Name", displayBusinessName],
        [
          "Report Period",
          selectedFromDate || selectedToDate
            ? `${selectedFromDate || "Start"} to ${selectedToDate || "Today"}`
            : "Complete History",
        ],
        ...(isOperator && operatorProfile?.name ? [["Operator Name", operatorProfile.name]] : []),
        ...(isOperator && operatorProfile?.id ? [["Operator ID", operatorProfile.id]] : []),
        ["Generated On", new Date().toLocaleString()],
        [],
        isAdmin
          ? ["Date", "M-Pesa Code", "Operator", "Amount"]
          : ["Date", "M-Pesa Code", "Amount"],
        ...downloadRecords.map((item) => [
          item.date || "",
          item.mpesaCode || "",
          ...(isAdmin ? [item.operatorName || "Admin"] : []),
          Number(item.amount).toFixed(2),
        ]),
        [],
        ["SUMMARY METRICS"],
        [
          "Total Collected",
          `KES ${formatAmount(downloadSummary.totalCollected)}`,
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
      link.download = `${displayBusinessName.replace(/\s+/g, "-")}-Records-${dateRangeStr}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }

    setShowDownloadConfirmation(false);
    setDownloadRecords([]);
    setShowDocPreview(false);
    showToast("Download started.", "success");
  };

  const generatePDF = async (data, options = { save: true }) => {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);

    const doc = new jsPDF();
    const primaryColor = [16, 185, 129]; // Emerald 500
    const accentColor = [5, 150, 105];   // Emerald 600
    const slate800 = [30, 41, 59];
    const slate500 = [100, 116, 139];
    const slate50 = [248, 250, 252];

    // --- 1. Calculate Advanced Informatics ---
    const reportTotalCollected = getCollectedTotal(data);
    const totalTransactions = data.length;
    const atv = totalTransactions > 0 ? reportTotalCollected / totalTransactions : 0;

    const dayMap = {};
    const opMap = {};
    data.forEach(item => {
      const d = item.date || "Unknown";
      dayMap[d] = (dayMap[d] || 0) + getTransactionTotal(item);
      if (isAdmin) {
        const op = item.operatorName || "Admin";
        opMap[op] = (opMap[op] || 0) + getTransactionTotal(item);
      }
    });

    const busiestDayRaw = Object.keys(dayMap).length > 0 
      ? Object.keys(dayMap).reduce((a, b) => dayMap[a] > dayMap[b] ? a : b)
      : "N/A";
    
    const topOperator = isAdmin && Object.keys(opMap).length > 0
      ? Object.keys(opMap).reduce((a, b) => opMap[a] > opMap[b] ? a : b)
      : null;

    // --- 2. Branding & Header ---
    // Emerald brand bar at top
    doc.setFillColor(...primaryColor);
    doc.rect(0, 0, 210, 8, "F");

    const displayBusinessName = userProfile?.businessName || mpesaSettings.businessName || "ZidiFlow";
    const adminContactEmail = user?.email || "support@zidiflow.com";

    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.setTextColor(...slate800);
    doc.text(displayBusinessName, 14, 25);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...primaryColor);
    doc.text("TRANSACTION INTELLIGENCE REPORT", 14, 31);

    // Metadata Right-aligned
    doc.setFontSize(9);
    doc.setTextColor(...slate500);
    const rangeText = selectedFromDate || selectedToDate
      ? `${selectedFromDate || "Start"} — ${selectedToDate || "Present"}`
      : "Complete History";
    doc.text(`Period: ${rangeText}`, 196, 25, { align: "right" });
    doc.text(`Generated: ${new Date().toLocaleDateString("en-KE")}`, 196, 30, { align: "right" });

    // --- 3. Informatics Dashboard ---
    const drawInfoBox = (x, y, w, h, label, value) => {
      doc.setFillColor(...slate50);
      doc.roundedRect(x, y, w, h, 3, 3, "F");
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...slate500);
      doc.text(label, x + 5, y + 7);
      doc.setFontSize(11);
      doc.setTextColor(...slate800);
      doc.text(value, x + 5, y + 15);
    };

    const boxW = 43;
    const boxH = 20;
    const startY = 40;

    drawInfoBox(14, startY, boxW, boxH, "TOTAL COLLECTED", `KES ${formatAmount(reportTotalCollected)}`);
    drawInfoBox(14 + (boxW + 3) * 1, startY, boxW, boxH, "TRANSACTIONS", `${totalTransactions} Records`);
    drawInfoBox(14 + (boxW + 3) * 2, startY, boxW, boxH, "AVG. VALUE (ATV)", `KES ${formatAmount(atv)}`);
    
    if (isAdmin && topOperator) {
      drawInfoBox(14 + (boxW + 3) * 3, startY, boxW, boxH, "TOP PERFORMER", topOperator);
    } else {
      drawInfoBox(14 + (boxW + 3) * 3, startY, boxW, boxH, "BUSIEST DAY", busiestDayRaw);
    }

    // --- 4. Transaction Table ---
    autoTable(doc, {
      startY: 70,
      head: [
        isAdmin
          ? ["DATE", "M-PESA CODE", "OPERATOR", "AMOUNT (KES)"]
          : ["DATE", "M-PESA CODE", "AMOUNT (KES)"],
      ],
      body: data.map((item) => [
        item.date || "—",
        item.mpesaCode || "—",
        ...(isAdmin ? [item.operatorName || "Admin"] : []),
        formatAmount(item.amount),
      ]),
      columnStyles: {
        [isAdmin ? 3 : 2]: { halign: "right" },
      },
      headStyles: {
        fillColor: primaryColor,
        textColor: [255, 255, 255],
        fontSize: 9,
        fontStyle: "bold",
      },
      bodyStyles: {
        fontSize: 8,
        textColor: slate800,
      },
      alternateRowStyles: {
        fillColor: [252, 253, 252],
      },
      margin: { top: 20, bottom: 25 },
      didDrawPage: (data) => {
        // Footer on each page
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(...slate500);
        
        // Brand Line
        doc.setDrawColor(...slate50);
        doc.line(14, 282, 196, 282);
        
        doc.text(`ZidiFlow Enterprise Reporting`, 14, 288);
        doc.text(`Contact: ${adminContactEmail}`, 105, 288, { align: "center" });
        doc.text(`Page ${doc.internal.getCurrentPageInfo().pageNumber} of ${pageCount}`, 196, 288, { align: "right" });
      }
    });

    // --- 5. Global Performance Summary ---
    const finalY = doc.lastAutoTable.finalY || 70;
    let summaryY = finalY + 15;

    if (summaryY > 240) {
      doc.addPage();
      summaryY = 25;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...primaryColor);
    doc.text("GLOBAL PERFORMANCE SUMMARY", 14, summaryY);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...slate500);
    doc.text("Total collected across all channels:", 14, summaryY + 7);

    const drawSummaryRow = (label, value, y) => {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...slate800);
      doc.text(label, 14, y);
      doc.setFont("helvetica", "normal");
      doc.text(`KES ${formatAmount(value)}`, 70, y);
    };

    drawSummaryRow("Today", collectionMetrics.today.total, summaryY + 15);
    drawSummaryRow("This Week", collectionMetrics.week.total, summaryY + 22);
    drawSummaryRow("This Month", collectionMetrics.month.total, summaryY + 29);

    doc.setFontSize(8);
    doc.setTextColor(...slate500);
    doc.setFont("helvetica", "italic");
    doc.text("*** END OF REPORT ***", 105, summaryY + 45, { align: "center" });

    if (options.save) {
      const dateRangeStr = selectedFromDate && selectedToDate
        ? `${selectedFromDate}-to-${selectedToDate}`
        : "Complete-History";

      const fileName = `${displayBusinessName.replace(/\s+/g, "-")}-Report-${dateRangeStr}.pdf`;
      doc.save(fileName);
    }
  };

  const buildReceiptData = (transaction) => {
    if (!transaction) return null;

    const rawTimestamp =
      transaction.date && transaction.time
        ? `${transaction.date}T${transaction.time}`
        : transaction.date;
    const parsedTimestamp = rawTimestamp ? new Date(rawTimestamp) : null;
    const timestamp =
      parsedTimestamp && !Number.isNaN(parsedTimestamp.getTime())
        ? new Intl.DateTimeFormat("en-KE", {
            dateStyle: "medium",
            timeStyle: "short",
          }).format(parsedTimestamp)
        : [transaction.date, transaction.time].filter(Boolean).join(" ") ||
          formatDateTimeLabel(new Date().toISOString());

    return {
      id: transaction.checkoutRequestID || transaction.mpesaCode || "",
      businessName:
        transaction.businessName ||
        userProfile?.businessName ||
        mpesaSettings.businessName ||
        "ZidiFlow",
      amount: formatAmount(transaction.amount),
      mpesaCode: transaction.mpesaCode || "N/A",
      timestamp,
      operator:
        transaction.operatorName ||
        operatorProfile?.name ||
        (isOperator ? "Operator" : "Admin"),
      reference:
        transaction.accountReference ||
        mpesaSettings.defaultAccountReference ||
        mpesaSettings.businessName ||
        "ZidiFlow",
      phone: formatPhoneDisplay(transaction.phone),
      paymentMethod: transaction.paymentMethod || (transaction.phone === "CASH" ? "Cash" : "M-Pesa"),
      splitCash: transaction.splitCash ? formatAmount(transaction.splitCash) : null,
      splitMpesa: transaction.splitMpesa ? formatAmount(transaction.splitMpesa) : null,
      tenderedAmount: transaction.tenderedAmount ? formatAmount(transaction.tenderedAmount) : null,
      balance: transaction.balance !== undefined && transaction.balance !== null ? formatAmount(transaction.balance) : null,
      subtotal: transaction.subtotal ? formatAmount(transaction.subtotal) : null,
      discount: transaction.discount ? formatAmount(transaction.discount) : null,
      items: transaction.items || []
    };
  };

  const receiptData = buildReceiptData(latestReceiptTransaction);

  const receiptActionUsed = Boolean(
    receiptData?.id && receiptActionIds.includes(receiptData.id),
  );

  const markReceiptActionUsed = (receiptId) => {
    if (!receiptId || receiptActionIds.includes(receiptId)) return;

    const nextIds = [...receiptActionIds, receiptId];
    setReceiptActionIds(nextIds);
    persistReceiptActionIds(nextIds);
  };

  const generateReceiptPdf = async (receipt) => {
    const { jsPDF } = await import("jspdf");

    const isCash = receipt.paymentMethod === "Cash" || receipt.paymentMethod === "CASH";
    const isSplit = String(receipt.paymentMethod).toUpperCase() === "SPLIT";
    const items = receipt.items || [];

    // Dynamic height: header ~70mm + items ~6mm each + footer ~40mm
    const pageH = Math.max(160, 80 + items.length * 7 + 60);
    const doc = new jsPDF({ unit: "mm", format: [80, pageH] });

    const W = 80;
    const M = 7;
    const C = W / 2;

    // ── Background ──────────────────────────────────────────
    doc.setFillColor(10, 12, 10);
    doc.rect(0, 0, W, pageH, "F");

    // Subtle emerald glow at top
    doc.setFillColor(16, 185, 129);
    doc.setGState(doc.GState({ opacity: 0.06 }));
    doc.ellipse(C, 0, 50, 25, "F");
    doc.setGState(doc.GState({ opacity: 1 }));

    // ── Logo area ─────────────────────────────────────────
    // Circle
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.6);
    doc.circle(C, 14, 7);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(16, 185, 129);
    doc.text("ZF", C, 16.5, { align: "center" });

    // Business name
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text(receipt.businessName, C, 29, { align: "center", maxWidth: W - M * 2 });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(isSplit ? "SPLIT RECEIPT" : isCash ? "CASH RECEIPT" : "M-PESA RECEIPT", C, 35, { align: "center" });

    // ── Dashed separator ─────────────────────────────────
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.setDrawColor(40, 50, 45);
    doc.line(M, 40, W - M, 40);
    doc.setLineDashPattern([], 0);

    // ── Amount block ─────────────────────────────────────
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text("AMOUNT PAID", C, 47, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(16, 185, 129);
    doc.text(`KES ${receipt.amount}`, C, 57, { align: "center" });

    // ── Dashed separator ─────────────────────────────────
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.setDrawColor(40, 50, 45);
    doc.line(M, 62, W - M, 62);
    doc.setLineDashPattern([], 0);

    // ── Item lines ────────────────────────────────────────
    let y = 68;
    if (items.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(60, 80, 70);
      doc.text("QTY  ITEM", M, y);
      doc.text("AMOUNT", W - M, y, { align: "right" });
      y += 4;

      doc.setLineDashPattern([0.8, 1.2], 0);
      doc.setDrawColor(30, 40, 35);
      doc.line(M, y, W - M, y);
      doc.setLineDashPattern([], 0);
      y += 4;

      items.forEach((item) => {
        const lineTotal = (Number(item.quantity) * Number(item.unitCost)).toLocaleString();
        const label = `${item.quantity}×  ${item.name}`;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(200, 210, 205);
        const lines = doc.splitTextToSize(label, 48);
        doc.text(lines, M, y);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(255, 255, 255);
        doc.text(`${lineTotal}`, W - M, y, { align: "right" });
        y += Math.max(6, lines.length * 4 + 1);
      });

      // Subtotal line
      y += 2;
      doc.setLineDashPattern([0.8, 1.2], 0);
      doc.setDrawColor(30, 40, 35);
      doc.line(M, y, W - M, y);
      doc.setLineDashPattern([], 0);
      y += 5;

      if (receipt.discount && Number(receipt.discount) > 0) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text("SUBTOTAL", M, y);
        doc.setTextColor(200, 210, 205);
        doc.text(`KES ${receipt.subtotal}`, W - M, y, { align: "right" });
        y += 4.5;

        doc.setTextColor(100, 116, 139);
        doc.text("DISCOUNT", M, y);
        doc.setTextColor(16, 185, 129);
        doc.text(`- KES ${receipt.discount}`, W - M, y, { align: "right" });
        y += 5.5;

        doc.setLineDashPattern([0.8, 1.2], 0);
        doc.line(M, y, W - M, y);
        doc.setLineDashPattern([], 0);
        y += 5;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text("TOTAL", M, y);
      doc.setTextColor(16, 185, 129);
      doc.text(`KES ${receipt.amount}`, W - M, y, { align: "right" });
      y += 8;

      doc.setLineDashPattern([1.5, 1.5], 0);
      doc.setDrawColor(40, 50, 45);
      doc.line(M, y, W - M, y);
      doc.setLineDashPattern([], 0);
      y += 6;
    }

    // ── Detail rows ───────────────────────────────────────
    const rows = [
      ["METHOD", isSplit ? "Split (Cash + M-Pesa)" : isCash ? "Cash" : "M-Pesa"],
      ...(isSplit ? [
        ["CASH PAID", `KES ${receipt.splitCash}`],
        ["M-PESA PAID", `KES ${receipt.splitMpesa}`],
        ["M-PESA CODE", receipt.mpesaCode],
        ["CUSTOMER", receipt.phone],
        ...(receipt.balance && Number(receipt.balance) > 0 ? [["CASH CHANGE", `KES ${receipt.balance}`]] : []),
      ] : isCash ? [
        receipt.tenderedAmount ? ["TENDERED", `KES ${receipt.tenderedAmount}`] : null,
        receipt.balance !== null && receipt.balance !== undefined ? ["CHANGE", `KES ${receipt.balance}`] : null,
      ] : [
        ["M-PESA CODE", receipt.mpesaCode],
        ["CUSTOMER", receipt.phone],
      ]),
      ["OPERATOR", receipt.operator],
      ["DATE", receipt.timestamp],
    ].filter(Boolean);

    rows.forEach(([label, value]) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(60, 80, 70);
      doc.text(label, M, y);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(200, 210, 205);
      const lines = doc.splitTextToSize(String(value), 38);
      doc.text(lines, W - M, y, { align: "right" });
      y += Math.max(7, lines.length * 4 + 2);
    });

    // ── Footer ────────────────────────────────────────────
    y += 4;
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.setDrawColor(40, 50, 45);
    doc.line(M, y, W - M, y);
    doc.setLineDashPattern([], 0);
    y += 8;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(16, 185, 129);
    doc.text("THANK YOU", C, y, { align: "center" });
    y += 6;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6);
    doc.setTextColor(40, 50, 45);
    doc.text("Powered by ZidiFlow · zidiflow.com", C, y, { align: "center" });

    doc.save(`Receipt-${receipt.mpesaCode || receipt.id}.pdf`);
  };

  const getReceiptPrintHtml = (receipt) => {
    const isCash = receipt.paymentMethod === "Cash" || receipt.paymentMethod === "CASH";
    const isSplit = String(receipt.paymentMethod).toUpperCase() === "SPLIT";
    const items = receipt.items || [];
    const itemRows = items.map(it => `
      <div class="item-row">
        <div class="item-name">${escapeReceiptHtml(String(it.name))}</div>
        <div class="item-qty">${escapeReceiptHtml(String(it.quantity))}</div>
        <div class="item-price">${(Number(it.quantity) * Number(it.unitCost)).toLocaleString()}</div>
      </div>`).join("");

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Receipt · ${escapeReceiptHtml(receipt.businessName)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap');

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      background: #0a0c0a;
      color: #e2e8e4;
      font-family: 'Space Mono', 'Courier New', monospace;
      min-height: 100vh;
      display: grid;
      place-items: start center;
      padding: 32px 16px;
    }

    .receipt {
      width: 320px;
      background: #0d120e;
      border: 1px solid rgba(16,185,129,0.15);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 32px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04);
    }

    /* ── Green top strip ── */
    .top-strip {
      background: linear-gradient(135deg, #10b981, #059669);
      padding: 20px 24px 16px;
      text-align: center;
      position: relative;
      overflow: hidden;
    }
    .top-strip::before {
      content: '';
      position: absolute;
      top: -30px; right: -30px;
      width: 100px; height: 100px;
      border-radius: 50%;
      background: rgba(255,255,255,0.08);
    }
    .brand-circle {
      width: 44px; height: 44px;
      border-radius: 50%;
      background: rgba(0,0,0,0.2);
      border: 1px solid rgba(255,255,255,0.25);
      display: flex; align-items: center; justify-content: center;
      margin: 0 auto 10px;
      font-size: 13px; font-weight: 700; color: #fff;
      letter-spacing: 1px;
    }
    .biz-name {
      font-size: 14px; font-weight: 700;
      color: #fff;
      text-transform: uppercase;
      letter-spacing: 2px;
      line-height: 1.3;
    }
    .receipt-type {
      margin-top: 4px;
      font-size: 9px; font-weight: 400;
      color: rgba(255,255,255,0.65);
      letter-spacing: 3px;
      text-transform: uppercase;
    }

    /* ── Amount block ── */
    .amount-block {
      background: #080c09;
      padding: 20px 24px;
      text-align: center;
      border-bottom: 1px solid rgba(255,255,255,0.05);
    }
    .amount-label {
      font-size: 9px; font-weight: 400;
      color: #4b5563;
      letter-spacing: 3px;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .amount-value {
      font-size: 36px; font-weight: 700;
      color: #10b981;
      letter-spacing: -1px;
      line-height: 1;
    }
    .amount-value .currency {
      font-size: 15px;
      color: #059669;
      font-weight: 400;
      margin-right: 2px;
      vertical-align: super;
    }

    /* ── Items table ── */
    .items-section {
      padding: 16px 20px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
    }
    .items-header {
      display: grid;
      grid-template-columns: 1fr 28px 72px;
      gap: 8px;
      font-size: 8px; font-weight: 700;
      color: #374151;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(255,255,255,0.04);
      margin-bottom: 4px;
    }
    .items-list { width: 100%; display: flex; flex-direction: column; gap: 4px; }
    .item-row {
      display: grid;
      grid-template-columns: 1fr 28px 72px;
      gap: 8px;
      align-items: start;
      padding: 5px 0;
      font-size: 11px;
      line-height: 1.4;
    }
    .item-name { color: #c9d5ce; word-wrap: break-word; }
    .item-qty  { color: #6b7280; text-align: center; white-space: nowrap; }
    .item-price { color: #e2e8e4; text-align: right; font-weight: 700; white-space: nowrap; }
    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid rgba(255,255,255,0.06);
    }
    .total-label {
      font-size: 9px; font-weight: 700;
      color: #374151;
      text-transform: uppercase;
      letter-spacing: 2px;
    }
    .total-value {
      font-size: 14px; font-weight: 700;
      color: #10b981;
    }

    /* ── Detail rows ── */
    .details {
      padding: 14px 20px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
    }
    .detail-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      padding: 5px 0;
      font-size: 10px;
      line-height: 1.5;
    }
    .detail-label {
      color: #374151;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      font-size: 9px;
      flex-shrink: 0;
    }
    .detail-value {
      color: #9ca3af;
      text-align: right;
      overflow-wrap: anywhere;
      font-weight: 700;
    }
    .highlight { color: #10b981; }

    /* ── Cash summary pill ── */
    .cash-summary {
      margin: 0 20px 14px;
      background: rgba(16,185,129,0.07);
      border: 1px solid rgba(16,185,129,0.15);
      border-radius: 10px;
      padding: 10px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .cash-summary .cs-label { font-size: 9px; font-weight: 700; color: #059669; text-transform: uppercase; letter-spacing: 1.5px; }
    .cash-summary .cs-val   { font-size: 16px; font-weight: 700; color: #10b981; }

    /* ── Footer ── */
    .footer {
      padding: 16px 24px 20px;
      text-align: center;
    }
    .thank-you {
      font-size: 11px; font-weight: 700;
      color: #10b981;
      letter-spacing: 4px;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .powered-by {
      font-size: 8px;
      color: #1f2d23;
      letter-spacing: 2px;
      text-transform: uppercase;
    }

    /* ── Print styles ── */
    @media print {
      body { background: #fff; padding: 0; }
      .receipt {
        width: 80mm;
        border: none;
        border-radius: 0;
        box-shadow: none;
        background: #fff;
        color: #000;
      }
      .top-strip { background: #000; }
      .brand-circle { background: transparent; border-color: #fff; }
      .biz-name, .receipt-type { color: #fff; }
      .amount-block { background: #f9fafb; }
      .amount-value { color: #059669; }
      .amount-value .currency { color: #059669; }
      .item-name { color: #111; }
      .item-qty  { color: #6b7280; }
      .item-price { color: #111; }
      .total-value { color: #059669; }
      .detail-value { color: #374151; }
      .highlight { color: #059669; }
      .cash-summary { background: #f0fdf4; border-color: #bbf7d0; }
      .cash-summary .cs-label { color: #059669; }
      .cash-summary .cs-val   { color: #047857; }
      .footer { border-top: 1px dashed #d1d5db; }
      .thank-you { color: #059669; }
      .powered-by { color: #9ca3af; }
      @page { margin: 4mm; size: 80mm auto; }
    }
  </style>
</head>
<body>
  <div class="receipt">

    <div class="top-strip">
      <div class="brand-circle">ZF</div>
      <div class="biz-name">${escapeReceiptHtml(receipt.businessName)}</div>
      <div class="receipt-type">${isSplit ? "Split Receipt" : isCash ? "Cash Receipt" : "M-Pesa Receipt"}</div>
    </div>

    <div class="amount-block">
      <div class="amount-label">Amount Paid</div>
      <div class="amount-value"><span class="currency">KES</span>${escapeReceiptHtml(receipt.amount)}</div>
    </div>

    ${items.length > 0 ? `
    <div class="items-section">
      <div class="items-header">
        <span>Item</span><span style="text-align:center">Qty</span><span style="text-align:right">Amount</span>
      </div>
      <div class="items-list">${itemRows}</div>
      ${receipt.discount && Number(receipt.discount) > 0 ? `
      <div class="total-row" style="margin-top: 4px; padding-top: 4px; border-top: none; font-size: 10px; opacity: 0.85;">
        <span class="total-label" style="font-weight: normal; color: #6b7280; letter-spacing: 0.5px;">Subtotal</span>
        <span style="font-weight: 500;">KES ${escapeReceiptHtml(receipt.subtotal)}</span>
      </div>
      <div class="total-row" style="margin-top: 2px; padding-top: 2px; border-top: none; font-size: 10px; color: #10b981;">
        <span class="total-label" style="font-weight: normal; color: #10b981; letter-spacing: 0.5px;">Discount</span>
        <span>- KES ${escapeReceiptHtml(receipt.discount)}</span>
      </div>
      ` : ""}
      <div class="total-row">
        <span class="total-label">Total</span>
        <span class="total-value">KES ${escapeReceiptHtml(receipt.amount)}</span>
      </div>
    </div>` : ""}

    <div class="details">
      <div class="detail-row">
        <span class="detail-label">Method</span>
        <span class="detail-value highlight">${escapeReceiptHtml(isSplit ? "Split (Cash + M-Pesa)" : receipt.paymentMethod)}</span>
      </div>
      ${!isCash ? `
      <div class="detail-row">
        <span class="detail-label">M-Pesa Code</span>
        <span class="detail-value">${escapeReceiptHtml(receipt.mpesaCode)}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Customer</span>
        <span class="detail-value">${escapeReceiptHtml(receipt.phone)}</span>
      </div>` : ""}
      <div class="detail-row">
        <span class="detail-label">Operator</span>
        <span class="detail-value">${escapeReceiptHtml(receipt.operator)}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Date</span>
        <span class="detail-value">${escapeReceiptHtml(receipt.timestamp)}</span>
      </div>
    </div>

    ${isSplit ? `
    <div class="cash-summary" style="flex-direction: column; gap: 6px; align-items: stretch; margin: 0 20px 14px; padding: 12px 14px;">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="cs-label">Cash Component</span>
        <span class="cs-val" style="font-size: 13px;">KES ${escapeReceiptHtml(String(receipt.splitCash))}</span>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="cs-label">M-Pesa STK</span>
        <span class="cs-val" style="font-size: 13px; color: #10b981;">KES ${escapeReceiptHtml(String(receipt.splitMpesa))}</span>
      </div>
      ${receipt.balance && Number(receipt.balance) > 0 ? `
      <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed rgba(16,185,129,0.2); padding-top: 6px; margin-top: 2px;">
        <span class="cs-label">Cash Change</span>
        <span class="cs-val" style="font-size: 13px;">KES ${escapeReceiptHtml(String(receipt.balance))}</span>
      </div>` : ""}
    </div>` : isCash && receipt.tenderedAmount ? `
    <div class="cash-summary">
      <div>
        <div class="cs-label">Tendered</div>
        <div class="cs-val">KES ${escapeReceiptHtml(receipt.tenderedAmount)}</div>
      </div>
      <div style="text-align:right">
        <div class="cs-label">Change</div>
        <div class="cs-val">KES ${escapeReceiptHtml(String(receipt.balance))}</div>
      </div>
    </div>` : ""}

    <div class="footer">
      <div class="thank-you">Thank You</div>
      <div class="powered-by">Powered by ZidiFlow</div>
    </div>

  </div>
  <script>window.addEventListener('load',()=>{window.focus();window.print();});<\/script>
</body>
</html>`;
  };
  const handlePrintReceipt = () => {
    if (!receiptData || receiptActionUsed) return;

    const receiptWindow = window.open("", "_blank", "width=420,height=720");

    if (!receiptWindow) {
      showToast("Allow popups to print the receipt.", "error");
      return;
    }

    receiptWindow.document.open();
    receiptWindow.document.write(getReceiptPrintHtml(receiptData));
    receiptWindow.document.close();
    markReceiptActionUsed(receiptData.id);
    showToast("Receipt sent to printer.", "success");
  };

  const handleDownloadReceipt = async () => {
    if (!receiptData || receiptActionUsed) return;

    try {
      await generateReceiptPdf(receiptData);
      markReceiptActionUsed(receiptData.id);
      showToast("Receipt PDF downloaded.", "success");
    } catch (error) {
      showToast(error.message || "Unable to generate receipt.", "error");
    }
  };

  const handleCloseReceipt = () => {
    setLatestReceiptTransaction(null);
  };

  useEffect(() => {
    if (!receiptData) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        handleCloseReceipt();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [receiptData]);

  const navItems = useMemo(
    () =>
      isAdmin
        ? [
        {
          id: "overview",
          label: "Overview",
          description: "Business insights",
          icon: LayoutDashboard,
        },
        {
          id: "inventory",
          label: "Inventory",
          description: "Stock management",
          icon: Package,
        },
        {
          id: "operators",
          label: "Operators",
          description: `${operators.length} employees`,
          icon: Users,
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
      ]
        : [
        {
          id: "checkout",
          label: "Checkout",
          description: "Process orders",
          icon: ShoppingCart,
        },
        {
          id: "history",
          label: "History",
          description: `${filteredTransactions.length} records`,
          icon: History,
        },
      ],
    [filteredTransactions.length, hasPaymentConfig, isAdmin, operators.length],
  );

  const currentView =
    navItems.find((item) => item.id === activeView) || navItems[0];
  
  useEffect(() => {
    if (!authReady || !user || !userRole) return;
    
    if (!activeView) {
      setActiveView(isAdmin ? "overview" : "checkout");
      return;
    }

    if (isAdmin && activeView === "checkout") {
      setActiveView("overview");
      return;
    }

    const isAdminView = ["overview", "operators", "settings", "inventory"].includes(activeView);
    if (isOperator && isAdminView) {
      setActiveView("checkout");
    }
  }, [activeView, user, userRole, isOperator, isAdmin, authReady]);

  const workspaceReady = authReady && user && userRole && !verifyingIdentity;

  const paymentStatusLabel = operatorDeleted
    ? "Deleted"
    : operatorSuspended
      ? "Suspended"
      : isOperator
        ? "Operator"
        : hasPaymentConfig
          ? "Ready"
          : "Setup needed";
  const paymentStatusClasses = operatorDeleted || operatorSuspended
    ? "border-red-300/20 bg-red-400/10 text-red-100"
    : isOperator || hasPaymentConfig
      ? "border-emerald-300/20 bg-emerald-400/10 text-emerald-100"
      : "border-amber-300/20 bg-amber-400/10 text-amber-100";
  const paymentFeedbackText = operatorDeleted
    ? "Your operator account is deleted. Only exit is available."
    : operatorSuspended
      ? "Your operator account is suspended. Only logout is available."
      : !canRequestPayments
        ? "Account needs setup to allow payment requests."
        : message;
  const paymentFeedbackType = operatorDeleted || operatorSuspended
    ? "error"
    : !canRequestPayments
      ? "warning"
      : messageType;
  const paymentFeedbackClasses =
    paymentFeedbackType === "error"
      ? "text-red-300"
      : paymentFeedbackType === "success"
        ? "text-emerald-300"
        : paymentFeedbackType === "warning"
          ? "text-amber-200"
          : "text-white/70";

  const handleSubmit = async (e, paymentRequest = {}) => {
    e.preventDefault();
    await unlockSuccessAudio();

    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    setMessageType("idle");
    setMessage("");
    setLatestReceiptTransaction(null);

    if (!canRequestPayments) {
      setMessageType("error");
      setMessage(
        operatorDeleted
          ? "Your operator account is deleted. Only exit is available."
          : operatorSuspended
            ? "Your operator account is suspended. Only logout is available."
            : "Account needs setup to allow payment requests.",
      );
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

    const parsedAmount = Number(paymentRequest.amount ?? amount);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setMessageType("error");
      setMessage("Enter amount more than 0.");
      return;
    }

    const formattedPhone = normalizeMpesaPhone(phone);
    const accountReferenceOverride = paymentNote.trim();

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
          accountReference: accountReferenceOverride,
          operatorId: operatorProfile?.id || null,
          operatorName: operatorProfile?.name || "",
          items: paymentRequest.cartSnapshot?.items || [],
          subtotal: paymentRequest.cartSnapshot?.subtotal ?? parsedAmount,
          discount: paymentRequest.cartSnapshot?.discount ?? 0,
          saleSavings: paymentRequest.cartSnapshot?.saleSavings ?? 0,
          paymentMethod: paymentRequest.paymentMethod || "M-PESA",
          totalAmount: paymentRequest.totalAmount ?? parsedAmount,
          splitCash: paymentRequest.splitCash || 0,
          splitMpesa: paymentRequest.splitMpesa || 0,
          splitTendered: paymentRequest.splitTendered || 0,
          splitChange: paymentRequest.splitChange || 0,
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
            // Merge pending cart snapshot (items, discount, split info) into receipt data
            const cartSnap = paymentRequest.cartSnapshot || pendingCartSnapshot || {};
            const isSplit = cartSnap.paymentMethod === "SPLIT" || statusData.paymentMethod === "SPLIT";
            const completedTransaction = {
              ...statusData,
              checkoutRequestID,
              paymentMethod: isSplit ? "SPLIT" : (statusData.paymentMethod || "M-PESA"),
              amount: isSplit ? (cartSnap.totalAmount || statusData.amount) : statusData.amount,
              splitCash: cartSnap.splitCash ?? statusData.splitCash ?? 0,
              splitMpesa: cartSnap.splitMpesa ?? statusData.splitMpesa ?? statusData.amount,
              tenderedAmount: cartSnap.splitTendered ?? statusData.splitTendered ?? null,
              balance: cartSnap.splitChange ?? statusData.splitChange ?? null,
              items: cartSnap.items || statusData.items || [],
              subtotal: cartSnap.subtotal ?? statusData.subtotal ?? statusData.amount,
              discount: cartSnap.discount ?? statusData.discount ?? 0,
              saleSavings: cartSnap.saleSavings ?? statusData.saleSavings ?? 0,
            };

            // Deduct inventory items for this sale
            if (effectiveUserUid && Array.isArray(completedTransaction.items) && completedTransaction.items.length > 0) {
              getFirebaseClient().then(({ db, firestoreModule }) => {
                const batch = firestoreModule.writeBatch(db);
                for (const item of completedTransaction.items) {
                  if (item.sku === "CUSTOM") continue;
                  const ref = firestoreModule.doc(db, "inventory", effectiveUserUid, "items", item.id);
                  const inv = inventory.find((i) => i.id === item.id);
                  if (inv && inv.quantity >= item.quantity) {
                    batch.update(ref, { quantity: inv.quantity - item.quantity });
                  }
                }
                return batch.commit();
              }).catch((invErr) => {
                console.error("Failed to decrement inventory on payment completion:", invErr);
              });
            }

            setLatestReceiptTransaction(completedTransaction);
            syncCompletedTransaction(completedTransaction);
            setPendingCartSnapshot(null);
            showSuccessToast(statusData);
            setPhone("");
            setAmount("");
            setPaymentNote("");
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

  const overviewSummary = useMemo(() => {
    const visible = metricsTransactions.filter((item) => !item.deleted);
    const total = visible.length;
    const totalAmount = visible
      .filter((item) => item.status === "Complete")
      .reduce((sum, item) => sum + getTransactionActualTotal(item), 0);
    return { total, totalAmount };
  }, [metricsTransactions]);

  const goToLandingPage = () => {
    setAuthEntryMode("select");
    setAuthMessage("");
    setCurrentRoute(HOME_ROUTE);
    if (typeof window !== "undefined") {
      window.history.pushState({}, "", HOME_ROUTE);
      window.scrollTo(0, 0);
    }
  };

  const goToAppPage = () => {
    setCurrentRoute(APP_ROUTE);
    if (typeof window !== "undefined") {
      window.history.pushState({}, "", APP_ROUTE);
      window.scrollTo(0, 0);
    }
  };

  if (currentRoute === HOME_ROUTE) {
    return <LandingPage onEnterApp={goToAppPage} />;
  }

  return (
    <div className="min-h-screen bg-[#050806] text-white selection:bg-emerald-500/30">
      {/* Toast Notification System */}
      <div
        className={`pointer-events-none fixed left-1/2 top-5 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] sm:top-6 ${
          toast.visible ? "z-[9999] translate-y-0 opacity-100" : "z-[-1] -translate-y-4 opacity-0"
        }`}
        role="status"
        aria-live="polite"
      >
        <div className="glass-panel pointer-events-auto overflow-hidden rounded-3xl border border-white/10 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.75)] ring-1 ring-white/5">
          <div className="flex items-start gap-4 px-4 py-4 sm:px-5">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${
              toast.type === "error" || toast.type === "delete" 
                ? "bg-red-500/10 text-red-400 ring-red-500/20" 
                : "bg-emerald-500/10 text-emerald-400 ring-emerald-500/20"
            }`}>
              {toast.type === "error" ? <XCircle size={20} /> : toast.type === "delete" ? <Trash2 size={20} /> : <CheckCircle2 size={20} />}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                {toast.type === "error" || toast.type === "delete" ? "Needs Attention" : "Notification"}
              </p>
              <p className="mt-1 text-sm font-semibold leading-6 text-slate-100">{toast.text}</p>
            </div>
            {toast.priority === "high" && (
              <button
                type="button"
                onClick={hideToast}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white/5 hover:text-white"
                aria-label="Dismiss notification"
              >
                <X size={16} />
              </button>
            )}
          </div>
          {toast.visible && toast.priority === "high" && (
            <div className="h-1 bg-white/5">
              <div
                key={toast.id}
                className={`h-full ${
                  toast.type === "error" || toast.type === "delete"
                    ? "bg-red-400"
                    : "bg-emerald-400"
                }`}
                style={{
                  animation: `toastProgress ${HIGH_PRIORITY_TOAST_DURATION_MS}ms linear forwards`,
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Auth Screen (Overlay) */}
      {!user && (
        <div className="fixed inset-0 z-50 bg-[#050806] overflow-y-auto">
          <button
            type="button"
            onClick={goToLandingPage}
            className="fixed left-4 top-4 z-[55] flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-black uppercase tracking-widest text-slate-400 shadow-2xl shadow-black/30 backdrop-blur-xl transition-all hover:border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-300 sm:left-6 sm:top-6"
          >
            <ArrowLeft size={15} />
            Back to Home
          </button>
          <div className="min-h-full w-full flex flex-col items-center justify-center px-4 py-12 sm:py-0">
            {!authReady ? (
            <div className="flex flex-col items-center gap-6 animate-pulse">
              <div className="h-16 w-16 rounded-2xl bg-white/5 ring-1 ring-white/10 flex items-center justify-center">
                <Spinner className="h-6 w-6 border-emerald-500/30 border-t-emerald-500" />
              </div>
              <p className="text-sm font-bold uppercase tracking-[0.3em] text-emerald-500/60">Initializing Secure Session</p>
            </div>
          ) : authEntryMode === "select" ? (
            <AuthRoleSelector
              onChooseAdmin={() => setAuthEntryMode("admin")}
              onChooseOperator={() => setAuthEntryMode("operator")}
            />
          ) : authEntryMode === "operator" ? (
            <div className="w-full max-w-md animate-slide-up">
               <OperatorLogin
                authLoading={authLoading}
                authMessage={authMessage}
                authMessageType={authMessageType}
                onBack={() => {
                  setAuthEntryMode("select");
                  setAuthMessage("");
                }}
                onSubmit={handleOperatorLogin}
                Spinner={Spinner}
              />
            </div>
          ) : (
            <div className="w-full max-w-md space-y-8 animate-slide-up">
              <button
                type="button"
                onClick={() => {
                  setAuthEntryMode("select");
                  setAuthMessage("");
                }}
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-white transition-colors"
              >
                <ArrowLeft size={14} /> Back
              </button>

              <div className="text-center">
                <h2 className="text-3xl font-bold tracking-tight text-white">Administrator Access</h2>
                <p className="mt-2 text-slate-400">Secure sign-in for ZidiFlow management.</p>
              </div>

              <div className="glass-panel rounded-3xl border border-white/5 p-1 flex">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthMessage("");
                  }}
                  className={`flex-1 rounded-2xl py-2.5 text-sm font-bold transition-all ${authMode === "login" ? "bg-white text-black shadow-lg" : "text-slate-500 hover:text-slate-300"}`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthMessage("");
                  }}
                  className={`flex-1 rounded-2xl py-2.5 text-sm font-bold transition-all ${authMode === "signup" ? "bg-white text-black shadow-lg" : "text-slate-500 hover:text-slate-300"}`}
                >
                  Register
                </button>
              </div>

              <form onSubmit={authMode === "signup" ? handleSignUp : handleLogin} className="space-y-4">
                <div className="space-y-4 rounded-3xl border border-white/5 bg-white/[0.02] p-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 px-1">Email Address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 px-1">Security Credentials</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3 pr-12 text-sm text-white outline-none focus:border-emerald-500/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                  {authMode === "signup" && (
                    <div className="space-y-1 animate-slide-up">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 px-1">Verify Password</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3 pr-12 text-sm text-white outline-none focus:border-emerald-500/40"
                        />
                      </div>
                      {passwordMismatch && (
                        <p className="px-1 text-[10px] font-medium text-red-400">Passwords do not match.</p>
                      )}
                    </div>
                  )}
                </div>

                {authMessage && (
                  <div
                    className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                      authMessageType === "success"
                        ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                        : "border-red-500/20 bg-red-500/10 text-red-300"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        authMessageType === "success"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-red-500/10 text-red-400"
                      }`}
                    >
                      {authMessageType === "success" ? (
                        <CheckCircle2 size={15} />
                      ) : (
                        <XCircle size={15} />
                      )}
                    </div>
                    <p className="leading-6">{authMessage}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full rounded-2xl bg-emerald-500 py-4 text-sm font-bold text-black transition-all hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50"
                >
                  {authLoading ? <Spinner className="border-black/20 border-t-black" /> : authMode === "login" ? "Login" : "Create Account"}
                </button>

                {authMode === "login" && (
                  <div className="animate-slide-up space-y-4">
                    <div className="relative flex items-center gap-4 py-2">
                      <div className="h-px flex-1 bg-white/5" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-600">OR</span>
                      <div className="h-px flex-1 bg-white/5" />
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      className="flex w-full items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/5 py-4 text-sm font-bold text-white transition-all hover:bg-white/10"
                    >
                      <GoogleLogo className="h-5 w-5" /> Sign in with Google
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setAuthEntryMode("select")}
                  className="w-full text-center text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-white transition-colors"
                >
                  Go Back
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    )}

      {/* Main App Layout */}
      {user && (
        <div className="flex min-h-screen">
          {/* Global Loading / Settlement Overlay */}
          {!workspaceReady && (
            <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#050806]">
               <div className="h-16 w-16 rounded-2xl bg-white/5 flex items-center justify-center mb-6">
                  <Spinner className="h-6 w-6 border-emerald-500/30 border-t-emerald-500" />
               </div>
               <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-emerald-500/60">Configuring Workspace</p>
            </div>
          )}

          {/* Pro Sidebar */}
          <aside className="fixed left-0 top-0 z-40 h-full w-72 border-r border-white/5 bg-[#0a0f0d] hidden lg:block">
            <div className="flex h-full flex-col p-6">
              {/* Logo Area */}
              <div className="mb-10 flex items-center gap-3 px-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-black">
                  <ScanLine size={20} strokeWidth={2.5} />
                </div>
                <div>
                  <h1 className="text-lg font-black tracking-tighter">ZidiFlow</h1>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-500/70">Payment Enterprise</p>
                </div>
              </div>

              {/* Navigation Menu */}
              <nav className="flex-1 space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveView(item.id)}
                      className={`group flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left transition-all duration-200 ${
                        isActive 
                          ? "bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20" 
                          : "text-slate-500 hover:bg-white/[0.03] hover:text-slate-200"
                      }`}
                    >
                      <Icon size={18} strokeWidth={isActive ? 2.5 : 2} className={isActive ? "text-emerald-400" : "text-slate-600 group-hover:text-slate-400"} />
                      <span className="text-sm font-bold">{item.label}</span>
                      {item.id === "inventory" && inventoryAlert && (
                        <AlertTriangle
                          size={14}
                          className={`ml-auto shrink-0 ${
                            inventoryAlert === "out" ? "text-red-500 animate-pulse" : "text-amber-500"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Bottom Profile Area */}
              <div className="mt-auto border-t border-white/5 pt-6 px-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-white/5 ring-1 ring-white/10 flex items-center justify-center text-slate-400">
                    <User size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-bold text-white">{isOperator ? operatorProfile?.name : user.email}</p>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{userRole}</p>
                  </div>
                  <button 
                    type="button" 
                    disabled={logoutLoading}
                    onClick={handleLogout} 
                    className="text-slate-500 hover:text-red-400 transition-colors disabled:opacity-50"
                  >
                    {logoutLoading ? <Spinner className="h-4 w-4 border-red-500/30 border-t-red-400" /> : <LogOut size={18} />}
                  </button>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 lg:ml-72">
            {/* Pro Header */}
            <header className="sticky top-0 z-30 h-20 border-b border-white/5 bg-[#050806]/80 backdrop-blur-xl px-6 sm:px-10 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="lg:hidden h-10 w-10 flex items-center justify-center rounded-xl bg-emerald-500 text-black">
                  <ScanLine size={20} strokeWidth={2.5} />
                </div>
                <div className="flex items-baseline gap-2">
                   <h2 className="text-lg font-bold text-white">{currentView.label}</h2>
                   <div className="h-1 w-1 rounded-full bg-slate-700 hidden sm:block" />
                   <span className="text-xs font-medium text-slate-500 hidden sm:block">{currentView.description}</span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                {isAdmin && (
                  <button 
                    onClick={() => setActiveView("settings")}
                    disabled={settingsLoading}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-widest transition-all ${
                      settingsLoading 
                        ? "border-white/10 bg-white/5 text-slate-500 animate-pulse cursor-default" 
                        : `hover:scale-105 active:scale-95 ${hasPaymentConfig ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20" : "border-amber-500/20 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20"}`
                    }`}
                  >
                    {settingsLoading ? (
                      <>
                        <Loader2 size={12} className="animate-spin" />
                        <span>Checking...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={12} className={hasPaymentConfig ? "text-emerald-400" : "text-amber-400"} />
                        <span className="hidden sm:inline">{hasPaymentConfig ? "System Ready" : "Setup Required"}</span>
                        {!hasPaymentConfig && <span className="sm:hidden">Setup</span>}
                        {hasPaymentConfig && <span className="sm:hidden">Ready</span>}
                      </>
                    )}
                  </button>
                )}
                <div className="h-8 w-px bg-white/5" />
                
                {/* Account Menu Button */}
                <div className="relative z-40" ref={userMenuRef}>
                   <button 
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10 text-emerald-400 transition hover:bg-white/10"
                   >
                     <User size={20} />
                   </button>
                   
                   {showUserMenu && (
                     <div className="absolute right-0 mt-3 w-64 overflow-hidden rounded-2xl border border-white/10 bg-[#0a0f0d] shadow-2xl animate-slide-up">
                        <div className="border-b border-white/5 bg-white/[0.02] p-4">
                           <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500/70">Logged In As</p>
                           <p className="mt-1 truncate text-sm font-bold text-white">{isOperator ? operatorProfile?.name : user.email}</p>
                           <p className="text-[10px] font-bold text-slate-500">{userRole === 'admin' ? 'Administrator' : 'Staff Operator'}</p>
                        </div>
                        <div className="p-2">
                           <button 
                            disabled={logoutLoading}
                            onClick={handleLogout}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                           >
                              {logoutLoading ? <Spinner className="h-4 w-4 border-red-500/30 border-t-red-400" /> : <LogOut size={16} />} 
                              {logoutLoading ? "Terminating..." : "Sign Out"}
                           </button>
                        </div>
                     </div>
                   )}
                </div>
              </div>
            </header>

            {/* Viewport Content */}
            <main className="p-6 sm:p-10 max-w-6xl mx-auto pb-32 lg:pb-10">
              {workspaceReady && (
                <>
                  {(operatorSuspended || operatorDeleted) && (
                    <div className="animate-slide-up rounded-[2.5rem] border border-red-500/20 bg-red-500/5 p-10 text-center shadow-2xl mb-8">
                       <h2 className="text-2xl font-black text-white uppercase">
                         Account {operatorDeleted ? "Deleted" : "Suspended"}
                       </h2>
                       <p className="mt-2 text-slate-400">Please contact your administrator.</p>
                    </div>
                  )}

                  <AdminOverviewView
                    activeView={activeView}
                    collectionMetrics={collectionMetrics}
                    dailyMetrics={dailyMetrics}
                    metricsTransactions={metricsTransactions}
                    formatAmount={formatAmount}
                    operators={operators}
                    summary={overviewSummary}
                    loading={metricsLoading}
                  />

                  {!isAdmin && (
                    <CheckoutView
                      activeView={activeView}
                      amount={amount}
                      handleSubmit={handleSubmit}
                      hasPaymentConfig={canRequestPayments}
                      loading={loading}
                      paymentFeedbackClasses={paymentFeedbackClasses}
                      paymentFeedbackText={paymentFeedbackText}
                      phone={phone}
                      setAmount={setAmount}
                      setPhone={setPhone}
                      effectiveUserUid={effectiveUserUid}
                      isOperator={isOperator}
                      operatorProfile={operatorProfile}
                      setLatestReceiptTransaction={setLatestReceiptTransaction}
                      getFirebaseClient={getFirebaseClient}
                      latestReceiptTransaction={latestReceiptTransaction}
                      onCartSnapshot={setPendingCartSnapshot}
                      onCashPaymentStart={unlockSuccessAudio}
                      inventory={inventory}
                      onTransactionComplete={(transaction) => {
                        syncCompletedTransaction(transaction);
                        showSuccessToast(transaction);
                      }}
                      showToast={showToast}
                    />
                  )}

                  <HistoryView
                    activeView={activeView}
                    collectionMetrics={collectionMetrics}
                    downloadLoading={downloadLoading}
                    filteredSummary={filteredSummary}
                    filteredTransactions={filteredTransactions}
                    formatAmount={formatAmount}
                    formatPhoneDisplay={formatPhoneDisplay}
                    handleDownloadRecords={handleDownloadRecords}
                    hasActiveHistoryQuery={hasActiveHistoryQuery}
                    historyLoading={historyLoading}
                    historyRef={historyRef}
                    isAdmin={isAdmin}
                    operators={operators}
                    receiptSearch={receiptSearch}
                    selectedOperatorId={selectedOperatorId}
                    selectedFromDate={selectedFromDate}
                    selectedToDate={selectedToDate}
                    setReceiptSearch={setReceiptSearch}
                    setSelectedOperatorId={setSelectedOperatorId}
                    setSelectedFromDate={setSelectedFromDate}
                    setSelectedToDate={setSelectedToDate}
                    statusClasses={statusClasses}
                  />

                  <OperatorsView
                    activeView={activeView}
                    formatPhoneDisplay={formatPhoneDisplay}
                    newOperator={newOperator}
                    onCreateOperator={handleCreateOperator}
                    onDeleteOperator={handleDeleteOperator}
                    onEditOperator={handleEditOperator}
                    onResetOperatorPin={handleResetOperatorPin}
                    onToggleOperatorStatus={handleToggleOperatorStatus}
                    operators={operators}
                    operatorSaving={operatorSaving}
                    setNewOperator={setNewOperator}
                    Spinner={Spinner}
                  />

                  <InventoryView
                    activeView={activeView}
                    user={user}
                    effectiveUserUid={effectiveUserUid}
                    showToast={showToast}
                    getFirebaseClient={getFirebaseClient}
                    inventory={inventory}
                    loadingInventory={loadingInventory}
                  />

                  <SettingsView
                    activeView={activeView}
                    formatDateTimeLabel={formatDateTimeLabel}
                    handleSaveSettings={handleSaveSettings}
                    handleTestSettings={handleTestSettings}
                    hasPaymentConfig={hasPaymentConfig}
                    mpesaSettings={mpesaSettings}
                    mpesaSettingsMeta={mpesaSettingsMeta}
                    setShowSettingsPanel={setShowSettingsPanel}
                    settingsLoading={settingsLoading}
                    settingsMessage={settingsMessage}
                    settingsSaving={settingsSaving}
                    settingsTesting={settingsTesting}
                    showSettingsPanel={showSettingsPanel}
                    Spinner={Spinner}
                    updateMpesaField={updateMpesaField}
                    user={user}
                  />
                </>
              )}
            </main>

            {/* Mobile Navigation Dock */}
            <nav className="fixed bottom-0 left-0 z-40 flex h-20 w-full border-t border-white/5 bg-[#050806]/80 backdrop-blur-xl lg:hidden">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveView(item.id)}
                    className={`flex flex-1 flex-col items-center justify-center gap-1 transition-all relative ${
                      isActive ? "text-emerald-400" : "text-slate-500"
                    }`}
                  >
                    <div className="relative">
                      <Icon size={20} />
                      {item.id === "inventory" && inventoryAlert && (
                        <span className={`absolute -top-1.5 -right-1.5 flex h-2 w-2 rounded-full ${
                          inventoryAlert === "out" ? "bg-red-500 animate-pulse" : "bg-amber-500"
                        }`} />
                      )}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Global Modals */}
      {showCalculator && (
        <CalculatorModal
          onClose={() => setShowCalculator(false)}
          onDone={(result) => {
            setAmount(result);
            setShowCalculator(false);
          }}
        />
      )}

      {receiptData && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-[360px] max-h-[90vh] rounded-[2rem] border border-white/10 p-6 shadow-2xl animate-slide-up flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between mb-4 flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                  <ReceiptText size={16} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500/70">Receipt Ready</span>
              </div>
              <button onClick={handleCloseReceipt} className="text-slate-500 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Receipt Content Container */}
            <div className="flex-1 overflow-y-auto w-full rounded-2xl bg-[#f8f6ef] shadow-inner mb-6 pr-0.5 scrollbar-thin select-none">
              <div className="relative px-6 py-7 font-mono text-slate-950">
                <div className="pointer-events-none absolute inset-0 flex rotate-[-18deg] items-center justify-center text-5xl font-black uppercase tracking-tighter text-slate-900/[0.04]">
                  ZidiFlow
                </div>
                <div className="relative space-y-4">
                  <div className="text-center">
                    <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full border border-slate-900/20 text-slate-900">
                      <ScanLine size={18} strokeWidth={2.5} />
                    </div>
                    <p className="text-sm font-black uppercase tracking-widest">{receiptData.businessName}</p>
                    <p className="mt-1 text-[10px] uppercase tracking-[0.25em] text-slate-500">Payment Receipt</p>
                  </div>

                  <div className="border-y border-dashed border-slate-400/70 py-3 text-center">
                    <p className="text-[10px] uppercase tracking-widest text-slate-500">Amount Paid</p>
                    <p className="mt-1 text-2xl font-black">KES {receiptData.amount}</p>
                  </div>

                  {/* Items List */}
                  {receiptData.items && receiptData.items.length > 0 && (
                    <div className="border-b border-dashed border-slate-400/70 pb-3 text-[11px] space-y-1">
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider pb-1">
                        <span>Item</span>
                        <div className="flex gap-4">
                          <span className="w-8 text-center">Qty</span>
                          <span className="w-16 text-right">Total</span>
                        </div>
                      </div>
                      {receiptData.items.map((item, idx) => (
                        <div key={idx} className="space-y-0.5">
                          <div className="flex justify-between text-slate-900 font-medium">
                            <span className="truncate max-w-[140px]" title={item.name}>{item.name}</span>
                            <div className="flex gap-4">
                              <span className="w-8 text-center text-slate-500">{item.quantity}</span>
                              <span className="w-16 text-right font-bold">{(item.quantity * Number(item.unitCost)).toLocaleString()}</span>
                            </div>
                          </div>
                          {item.onSale && item.originalUnitCost && (
                            <div className="flex justify-between pl-2 text-[9px] text-slate-400">
                              <span className="line-through">was KES {Number(item.originalUnitCost).toLocaleString()} / unit</span>
                              <span className="text-emerald-600 font-bold">PROMO PRICE</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Discount Breakdown */}
                  {((Number(receiptData.saleSavings) > 0) || (Number(receiptData.discount) > 0)) && (
                    <div className="border-b border-dashed border-slate-400/70 pb-3 text-[11px] space-y-1.5">
                      {receiptData.subtotal && (
                        <div className="flex justify-between text-slate-600">
                          <span className="uppercase tracking-wider">Subtotal</span>
                          <span className="font-semibold">KES {Number(receiptData.subtotal).toLocaleString()}</span>
                        </div>
                      )}
                      {Number(receiptData.saleSavings) > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span className="uppercase tracking-wider flex items-center gap-1">
                            <span className="text-[8px] font-black px-1 py-0.5 bg-emerald-100 rounded">PROMO</span>
                            Savings
                          </span>
                          <span className="font-bold">- KES {Number(receiptData.saleSavings).toLocaleString()}</span>
                        </div>
                      )}
                      {Number(receiptData.discount) > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span className="uppercase tracking-wider">Manual Discount</span>
                          <span className="font-bold">- KES {Number(receiptData.discount).toLocaleString()}</span>
                        </div>
                      )}
                      <div className="border-t border-dashed border-slate-300 pt-1 flex justify-between text-[10px] font-black text-emerald-700">
                        <span>Total Saved</span>
                        <span>- KES {(Number(receiptData.saleSavings || 0) + Number(receiptData.discount || 0)).toLocaleString()}</span>
                      </div>
                    </div>
                  )}

                  {/* Cash Payment Details */}
                  {(receiptData.paymentMethod === "Cash" || receiptData.paymentMethod === "CASH") && (
                    <div className="border-b border-dashed border-slate-400/70 pb-3 text-[11px] space-y-1">
                      <div className="flex justify-between text-slate-900">
                        <span className="text-slate-500 uppercase tracking-wider">Tendered</span>
                        <span className="font-bold">KES {receiptData.tenderedAmount || receiptData.amount}</span>
                      </div>
                      {receiptData.balance !== null && (
                        <div className="flex justify-between text-slate-900">
                          <span className="text-slate-500 uppercase tracking-wider">Change Due</span>
                          <span className="font-bold text-emerald-700">KES {receiptData.balance}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Split Payment Details */}
                  {String(receiptData.paymentMethod).toUpperCase() === "SPLIT" && (
                    <div className="border-b border-dashed border-slate-400/70 pb-3 text-[11px] space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                      <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-500">
                        <span>Payment Breakdown</span>
                        <span className="px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 font-bold text-[9px]">SPLIT</span>
                      </div>
                      <div className="flex justify-between text-slate-900 font-medium">
                        <span className="text-slate-600">Cash Paid</span>
                        <span className="font-bold">KES {receiptData.splitCash}</span>
                      </div>
                      <div className="flex justify-between text-slate-900 font-medium">
                        <span className="text-slate-600">M-Pesa STK</span>
                        <span className="font-bold text-emerald-700">KES {receiptData.splitMpesa}</span>
                      </div>
                      {receiptData.balance !== null && Number(receiptData.balance) > 0 && (
                        <div className="flex justify-between text-slate-900 pt-1 border-t border-dashed border-slate-200">
                          <span className="text-slate-500">Cash Change</span>
                          <span className="font-bold text-emerald-700">KES {receiptData.balance}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2 text-[11px]">
                    {[
                      ["Payment Method", String(receiptData.paymentMethod).toUpperCase() === "SPLIT" ? "Split (Cash + M-Pesa)" : receiptData.paymentMethod],
                      ...(receiptData.paymentMethod !== "Cash" && receiptData.paymentMethod !== "CASH" 
                        ? [["M-Pesa Code", receiptData.mpesaCode]] 
                        : []
                      ),
                      ["Reference", receiptData.reference],
                      ["Operator", receiptData.operator],
                      ["Date", receiptData.timestamp],
                    ].map(([label, value]) => (
                      <div key={label} className="flex gap-3">
                        <span className="w-24 shrink-0 uppercase tracking-wider text-slate-500">{label}</span>
                        <span className="flex-1 text-right font-bold break-words">{value}</span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-dashed border-slate-400/70 pt-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Thank you</p>
                    <p className="mt-1 text-[9px] uppercase tracking-[0.2em] text-slate-400">Powered by ZidiFlow</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Buttons at the bottom: Print and Done */}
            <div className="grid grid-cols-2 gap-3 mt-auto">
              <button
                type="button"
                onClick={() => {
                  handlePrintReceipt();
                  handleCloseReceipt();
                }}
                className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-bold uppercase tracking-widest text-slate-950 transition hover:bg-slate-100 active:scale-95 shadow-md"
              >
                <Printer size={16} /> Print
              </button>
              <button
                type="button"
                onClick={handleCloseReceipt}
                className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-sm font-bold uppercase tracking-widest text-black transition hover:bg-emerald-400 active:scale-95 shadow-md"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {showDownloadConfirmation && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
           <div className="glass-panel w-full max-w-sm rounded-[2rem] border border-white/10 p-8 shadow-2xl animate-slide-up">
              <h3 className="text-xl font-bold text-white">Export Records</h3>
              <p className="mt-2 text-sm text-slate-400">
                Choose your preferred format for {downloadRecords.length} prepared records.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-4">
                 <button 
                  type="button"
                  onClick={() => setDownloadFormat("pdf")}
                  className={`flex flex-col items-center gap-3 rounded-2xl border p-6 transition-all ${downloadFormat === 'pdf' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : 'border-white/5 bg-white/5 text-slate-400'}`}
                 >
                    <div className="text-xs font-black uppercase tracking-widest">PDF</div>
                    <span className="text-[10px] opacity-50 font-bold">Document</span>
                 </button>
                 <button 
                  type="button"
                  onClick={() => setDownloadFormat("csv")}
                  className={`flex flex-col items-center gap-3 rounded-2xl border p-6 transition-all ${downloadFormat === 'csv' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : 'border-white/5 bg-white/5 text-slate-400'}`}
                 >
                    <div className="text-xs font-black uppercase tracking-widest">CSV</div>
                    <span className="text-[10px] opacity-50 font-bold">Spreadsheet</span>
                 </button>
              </div>
              <div className="mt-8 flex flex-col gap-3">
                <button 
                  type="button"
                  onClick={confirmDownloadRecords}
                  disabled={downloadRecords.length === 0}
                  className="w-full rounded-2xl bg-white py-4 text-sm font-bold text-black transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                >
                  Generate Report
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    setShowDownloadConfirmation(false);
                    setDownloadRecords([]);
                  }}
                  className="w-full text-xs font-bold uppercase tracking-widest text-slate-500 py-2"
                >
                  Go Back
                </button>
              </div>
           </div>
        </div>
      )}

      {user && workspaceReady && operatorSuspended && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-300">
           <div className="glass-panel w-full max-w-lg rounded-[3rem] border border-red-500/20 bg-red-500/[0.03] p-12 text-center shadow-2xl animate-slide-up">
              <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-[2rem] bg-red-500/10 text-red-500 ring-1 ring-red-500/20">
                 <ShieldAlert size={48} />
              </div>
              <h2 className="text-3xl font-black tracking-tight text-white uppercase">Account Suspended</h2>
              <p className="mt-6 mx-auto max-w-md text-slate-400 leading-relaxed font-medium text-lg">
                Your terminal access has been temporarily disabled by the business administrator.
              </p>
              <div className="mt-12 flex flex-col gap-4">
                 <button 
                   disabled={logoutLoading}
                   type="button"
                   onClick={handleLogout}
                   className="w-full flex items-center justify-center gap-3 rounded-2xl bg-white py-5 text-sm font-black uppercase tracking-widest text-black transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                 >
                    {logoutLoading ? <Spinner className="border-black/20 border-t-black" /> : <><LogOut size={20} /> Secure Logout</>}
                 </button>
                 <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-600">
                    <ShieldCheck size={12} /> Verification ID: {operatorProfile?.id}
                 </div>
              </div>
           </div>
        </div>
      )}

      {user && workspaceReady && operatorDeleted && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-300">
           <div className="glass-panel w-full max-w-lg rounded-[3rem] border border-red-500/20 bg-red-500/[0.03] p-12 text-center shadow-2xl animate-slide-up">
              <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-[2rem] bg-red-500/10 text-red-500 ring-1 ring-red-500/20">
                 <XCircle size={48} />
              </div>
              <h2 className="text-3xl font-black tracking-tight text-white uppercase">Account Deleted</h2>
              <p className="mt-6 mx-auto max-w-md text-slate-400 leading-relaxed font-medium text-lg">
                Your operator account has been removed from the system. Please contact your administrator for more information.
              </p>
              <div className="mt-12 flex flex-col gap-4">
                 <button 
                   disabled={logoutLoading}
                   type="button"
                   onClick={handleLogout}
                   className="w-full flex items-center justify-center gap-3 rounded-2xl bg-white py-5 text-sm font-black uppercase tracking-widest text-black transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                 >
                    {logoutLoading ? <Spinner className="border-black/20 border-t-black" /> : <><LogOut size={20} /> Secure Exit</>}
                 </button>
                 <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-600">
                    <ShieldCheck size={12} /> Session Terminated
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
