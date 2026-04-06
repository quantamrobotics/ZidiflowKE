/* eslint-disable no-unused-vars */
// /* eslint-disable no-undef */
import { useEffect, useMemo, useRef, useState } from "react";
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signOut,
} from "firebase/auth";

import {
  collection,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  doc,
  deleteDoc,
  setDoc,
  getDoc,
  updateDoc,
  deleteField,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB3ih9iKWYvV5slfMGTn4zvN_mENKnEWU4",
  authDomain: "zidiflowke.firebaseapp.com",
  projectId: "zidiflowke",
  storageBucket: "zidiflowke.firebasestorage.app",
  messagingSenderId: "367516689185",
  appId: "1:367516689185:web:8486692ba5fa74a95c1460",
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

const backendBaseUrl = "https://zidiflowke.onrender.com";
const successSoundPath = "/success.mp3";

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

function statusClasses(status) {
  if (status === "Complete") {
    return "border-emerald-400/30 bg-emerald-400/15 text-emerald-200";
  }

  if (status === "Cancelled") {
    return "border-red-400/30 bg-red-400/15 text-red-200";
  }

  return "border-amber-300/30 bg-amber-300/15 text-amber-100";
}

const actionCodeSettings = {
  url: window.location.origin,
  handleCodeInApp: true,
};

export default function MpesaDemoLanding() {
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("Ready to send payment prompt.");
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

  const [user, setUser] = useState(null);
  const [selectedFilter, setSelectedFilter] = useState("Total");
  const [selectedDate, setSelectedDate] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");

  const pollingRef = useRef(null);
  const toastTimeoutRef = useRef(null);
  const successAudioRef = useRef(null);
  const historyRef = useRef(null);
  const sessionMismatchHandledRef = useRef(false);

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
    }, 3000);
  };

  const claimSessionLock = async (currentUser) => {
    const existingSessionId = localStorage.getItem("deviceSessionId");
    const sessionId = existingSessionId || generateSessionId();

    localStorage.setItem("deviceSessionId", sessionId);

    const userRef = doc(db, "users", currentUser.uid);

    await setDoc(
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

    const currentSessionId = localStorage.getItem("deviceSessionId");
    if (!currentSessionId) return;

    const userRef = doc(db, "users", currentUser.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) return;

    const data = userSnap.data();

    if (data.activeSession === currentSessionId) {
      await updateDoc(userRef, {
        activeSession: deleteField(),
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

 
  const handleSignUp = async (e) => {
    e.preventDefault();

    if (!email || !password) {
      showToast("Please enter both email and password.", "error");
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );
      await claimSessionLock(userCredential.user);
      setAuthMessage("Account created successfully.");
      showToast("Account created successfully.", "success");
    } catch (error) {
      setAuthMessage(error.message || "Unable to create account.");
      showToast(error.message || "Unable to create account.", "error");
    }
  };

  const handleSendLoginLink = async (e) => {
    e.preventDefault();

    if (!email) {
      showToast("Please enter your email address.", "error");
      return;
    }

    try {
      const checkResponse = await fetch(`${backendBaseUrl}/auth/check-user`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const checkData = await checkResponse.json();

      if (!checkResponse.ok) {
        throw new Error(checkData?.error || "Unable to verify user.");
      }

      if (!checkData.exists) {
        showToast(
          "No account exists with that email. Please sign up first.",
          "error",
        );
        return;
      }

      await sendSignInLinkToEmail(auth, email, actionCodeSettings);
      window.localStorage.setItem("emailForSignIn", email);
      setHistoryError("");
      // setMessage("Login link sent. Check your email.");
      showToast("Login link sent to your email.", "success");
    } catch (error) {
      showToast(error.message || "Unable to send login link.", "error");
    }
  };

  useEffect(() => {
    const completeEmailLinkSignIn = async () => {
      try {
        if (!isSignInWithEmailLink(auth, window.location.href)) return;

        let storedEmail = window.localStorage.getItem("emailForSignIn");

        if (!storedEmail) {
          storedEmail = window.prompt("Please confirm your email for login");
        }

        if (!storedEmail) {
          setAuthMessage("Email confirmation is required to complete login.");
          return;
        }

        const userCredential = await signInWithEmailLink(
          auth,
          storedEmail,
          window.location.href,
        );
        await claimSessionLock(userCredential.user);
        window.localStorage.removeItem("emailForSignIn");
        setAuthMessage("");
        showToast("Logged in successfully.", "success");
      } catch (error) {
        setAuthMessage(error.message || "Unable to complete email login.");
        showToast(error.message || "Unable to complete email login.", "error");
      }
    };

    completeEmailLinkSignIn();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser || null);
      setAuthReady(true);
      setHistoryLoading(false);

      if (!currentUser) {
        sessionMismatchHandledRef.current = false;
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.uid) return undefined;

    const userRef = doc(db, "users", user.uid);

    const unsubscribe = onSnapshot(userRef, (userSnap) => {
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

        setTimeout(() => {
          signOut(auth).catch(() => {});
        }, 1200);
      }
    });

    return () => unsubscribe();
  }, [user]);

  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, "transactions", id));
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
      await successAudioRef.current.play();
      successAudioRef.current.pause();
      successAudioRef.current.currentTime = 0;
      successAudioRef.current.muted = false;
    } catch (error) {
      // ignore unlock errors
    }
  };

  const handleLogout = async () => {
    try {
      await clearSessionLock(user);
      localStorage.removeItem("deviceSessionId");
      await signOut(auth);
      setTransactions([]);
      setHistoryError("");
      setAuthMessage("");
      showToast("Logged out successfully.", "success");
    } catch (error) {
      setHistoryError(error.message || "Unable to sign out.");
      showToast(error.message || "Unable to sign out.", "error");
    }
  };

  useEffect(() => {
    if (!authReady) return undefined;

    if (!user?.email) {
      setTransactions([]);
      setHistoryLoading(false);
      return undefined;
    }

    setHistoryLoading(true);

    const transactionsQuery = query(
      collection(db, "transactions"),
      where("userEmail", "==", user.email), // ✅ FILTER AT DB LEVEL
      orderBy("date", "desc"),
      orderBy("time", "desc"),
      limit(50),
    );

    const unsubscribe = onSnapshot(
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

    return () => unsubscribe();
  }, [authReady, user]);

  useEffect(() => {
    successAudioRef.current = new Audio(successSoundPath);
    successAudioRef.current.preload = "auto";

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    await unlockSuccessAudio();

    if (pollingRef.current) {
      clearInterval(pollingRef.current);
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

      if (!user?.email) {
        setMessageType("error");
        setMessage("You must be logged in to send a payment prompt.");
        return;
      }

      const response = await fetch(`${backendBaseUrl}/stkpush`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone,
          amount: Number(amount),
          userEmail: user.email,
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
      setMessage("Waiting for payment confirmation...");

      pollingRef.current = setInterval(async () => {
        try {
          const statusResponse = await fetch(
            `${backendBaseUrl}/status/${checkoutRequestID}`,
          );

          const statusData = await statusResponse.json();

          if (!statusResponse.ok) {
            throw new Error(
              statusData?.error || "Failed to fetch payment status.",
            );
          }

          if (statusData.status === "Pending") {
            setMessageType("idle");
            setMessage("Waiting for payment confirmation...");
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
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(34,197,94,0.18),_transparent_35%),linear-gradient(135deg,#04130a_0%,#071d10_45%,#0c2a18_100%)] text-white">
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

      <div className="mx-auto max-w-7xl px-6 py-8 lg:px-10 lg:py-10">
        <header className="mb-10 flex flex-col items-center gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full text-center lg:w-auto lg:text-left">
            <div className="inline-flex items-center justify-center mx-auto gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200 backdrop-blur-xl">
              ZidiFLowKE
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl md:text-4xl lg:text-5xl break-words">
              Payment Requests for Small Businesses
            </h1>
          </div>
          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 lg:w-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedFilter("Total");
                scrollToHistory();
              }}
              className={`rounded-2xl border px-4 py-3 text-center backdrop-blur-xl transition ${
                selectedFilter === "Total"
                  ? "border-white/30 bg-white/15"
                  : "border-white/10 bg-white/5"
              }`}
            >
              <p className="text-xs uppercase tracking-[0.2em] text-white/45">
                Total
              </p>
              <p className="mt-2 text-xl font-semibold text-white">
                {summary.total}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedFilter("Complete");
                scrollToHistory();
              }}
              className={`rounded-2xl border px-4 py-3 text-center backdrop-blur-xl transition ${
                selectedFilter === "Complete"
                  ? "border-emerald-300/40 bg-emerald-400/20"
                  : "border-emerald-400/20 bg-emerald-400/10"
              }`}
            >
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-200/80">
                Complete
              </p>
              <p className="mt-2 text-xl font-semibold text-emerald-100">
                {summary.completed}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedFilter("Cancelled");
                scrollToHistory();
              }}
              className={`rounded-2xl border px-4 py-3 text-center backdrop-blur-xl transition ${
                selectedFilter === "Cancelled"
                  ? "border-red-300/40 bg-red-400/20"
                  : "border-red-400/20 bg-red-400/10"
              }`}
            >
              <p className="text-xs uppercase tracking-[0.2em] text-red-200/80">
                Cancelled
              </p>
              <p className="mt-2 text-xl font-semibold text-red-100">
                {summary.cancelled}
              </p>
            </button>
          </div>
        </header>
        <div className="flex flex-col items-center justify-center gap-4 p-8">
          {user ? (
            <>
              <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-sm text-white/80 backdrop-blur-xl">
                {user.email}
              </div>
              <button
                onClick={handleLogout}
                className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15"
              >
                Sign out
              </button>
            </>
          ) : (
            <div className="flex w-full max-w-md flex-col gap-3">
              <div className="flex rounded-2xl border border-white/20 bg-white/10 p-1 backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthMessage("");
                  }}
                  className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    authMode === "login"
                      ? "bg-white text-slate-900"
                      : "text-white/75"
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthMessage("");
                  }}
                  className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    authMode === "signup"
                      ? "bg-white text-slate-900"
                      : "text-white/75"
                  }`}
                >
                  Sign up
                </button>
              </div>

              <form
                onSubmit={
                  authMode === "signup" ? handleSignUp : handleSendLoginLink
                }
                className="flex flex-col gap-3"
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none backdrop-blur-xl"
                />

                {authMode === "signup" && (
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none backdrop-blur-xl"
                  />
                )}

                <button
                  type="submit"
                  className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:scale-[1.01]"
                >
                  {authMode === "signup" ? "Create account" : "Send login link"}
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

        <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
          <section className="rounded-[2rem] border border-white/10 bg-white/10 p-6 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7">
            <div className="mb-8 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-emerald-200">
                  Payment request
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-white">
                  M-Pesa STK Push
                </h2>
              </div>
              <div className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-100">
                🟢 Live workflow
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
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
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
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-white placeholder:text-white/30 outline-none transition focus:border-emerald-400/50 focus:bg-black/30"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-3 flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-400 to-green-500 px-4 py-4 text-base font-semibold text-slate-950 transition hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? "Processing..." : "Request Payment"}
              </button>
            </form>

            <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-4">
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
            className="rounded-[2rem] border border-white/20 bg-white/10 p-5 shadow-[0_10px_40px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-6"
          >
            <div className="mb-6 flex flex-col gap-3">
              <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                <div className="text-center sm:text-left">
                  <p className="text-sm font-medium text-emerald-200">
                    Recent activity
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold text-white">
                    Transaction History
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

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="w-full sm:w-auto">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-white/45">
                    Filter by date
                  </label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none backdrop-blur-xl transition focus:border-emerald-400/40 sm:w-[220px]"
                  />
                </div>

                {selectedDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate("")}
                    className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/15"
                  >
                    Clear date filter
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-white/20 bg-white/10 shadow-xl backdrop-blur-xl">
              <div className="hidden lg:grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr_auto] gap-2 border-b border-white/15 bg-white/10 px-4 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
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
                    Loading transaction history...
                  </div>
                ) : historyError ? (
                  <div className="p-6 text-sm text-red-200">{historyError}</div>
                ) : filteredTransactions.length === 0 ? (
                  <div className="p-6 text-sm text-white/60">
                    No transactions found for the current filter.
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
