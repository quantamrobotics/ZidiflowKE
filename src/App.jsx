import { useEffect, useMemo, useRef, useState } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
} from "firebase/auth";
import {
  collection,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB3ih9iKWYvV5slfMGTn4zvN_mENKnEWU4",
  authDomain: "zidiflowke.firebaseapp.com",
  projectId: "zidiflowke",
  storageBucket: "zidiflowke.firebasestorage.app",
  messagingSenderId: "367516689185",
  appId: "1:367516689185:web:8486692ba5fa74a95c1460"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

const backendBaseUrl = "https://zidiflowke.onrender.com";

function formatPhoneDisplay(phone) {
  if (!phone) return "—";
  const value = String(phone);
  if (value.length < 12) return value;
  return `${value.slice(0, 4)} ${value.slice(4, 7)} ${value.slice(7, 10)} ${value.slice(10)}`;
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
  const pollingRef = useRef(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (!user) {
          await signInAnonymously(auth);
          return;
        }

        setAuthReady(true);
      } catch (error) {
        setHistoryLoading(false);
        setHistoryError(error.message || "Unable to sign in to Firebase.");
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady) return undefined;

    const transactionsQuery = query(
      collection(db, "transactions"),
      orderBy("date", "desc"),
      orderBy("time", "desc"),
      limit(12),
    );

    const unsubscribe = onSnapshot(
      transactionsQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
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
  }, [authReady]);

  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, []);

  const summary = useMemo(() => {
    const total = transactions.length;
    const completed = transactions.filter((item) => item.status === "Complete").length;
    const cancelled = transactions.filter((item) => item.status === "Cancelled").length;

    return { total, completed, cancelled };
  }, [transactions]);

  const handleSubmit = async (e) => {
    e.preventDefault();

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

      const response = await fetch(`${backendBaseUrl}/stkpush`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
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
      setMessage("Waiting for payment confirmation...");

      pollingRef.current = setInterval(async () => {
        try {
          const statusResponse = await fetch(
            `${backendBaseUrl}/status/${checkoutRequestID}`,
          );

          const statusData = await statusResponse.json();

          if (!statusResponse.ok) {
            throw new Error(statusData?.error || "Failed to fetch payment status.");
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
            setMessage(`Payment complete. Receipt: ${statusData.mpesaCode || "N/A"}`);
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
      <div className="mx-auto max-w-7xl px-6 py-8 lg:px-10 lg:py-10">
        <header className="mb-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium uppercase tracking-[0.24em] text-emerald-200 backdrop-blur-xl">
              M-Pesa STK Suite
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
              Payment Requests for Small Businesses
            </h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-white/70 sm:text-base">
              Send M-Pesa payment prompts beautifully, track their progress in real time, and review
              recent transaction history from Firestore in one clean workspace.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center backdrop-blur-xl">
              <p className="text-xs uppercase tracking-[0.2em] text-white/45">Total</p>
              <p className="mt-2 text-xl font-semibold text-white">{summary.total}</p>
            </div>
            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-center backdrop-blur-xl">
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-200/80">Complete</p>
              <p className="mt-2 text-xl font-semibold text-emerald-100">{summary.completed}</p>
            </div>
            <div className="rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-center backdrop-blur-xl">
              <p className="text-xs uppercase tracking-[0.2em] text-red-200/80">Cancelled</p>
              <p className="mt-2 text-xl font-semibold text-red-100">{summary.cancelled}</p>
            </div>
          </div>
        </header>

        <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
          <section className="rounded-[2rem] border border-white/10 bg-white/10 p-6 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7">
            <div className="mb-8 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-emerald-200">Payment request</p>
                <h2 className="mt-1 text-2xl font-semibold text-white">M-Pesa STK Push</h2>
                <p className="mt-2 text-sm leading-6 text-white/60">
                  Enter the customer phone number and the amount to send a secure payment prompt.
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs font-medium text-emerald-100">
                Live workflow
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
              <p className="text-xs uppercase tracking-[0.2em] text-white/45">Status</p>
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

          <section className="rounded-[2rem] border border-white/10 bg-white/10 p-6 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-7">
            <div className="mb-8 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-emerald-200">Recent activity</p>
                <h2 className="mt-1 text-2xl font-semibold text-white">Transaction History</h2>
                <p className="mt-2 text-sm leading-6 text-white/60">
                  Recent records are streamed from Firestore so your dashboard stays fresh.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-white/70">
                {historyLoading ? "Loading..." : historyError ? "History unavailable" : `${transactions.length} records`}
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-white/10 bg-black/15">
              <div className="grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr] gap-3 border-b border-white/10 bg-white/5 px-4 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
                <div>Date</div>
                <div>Time</div>
                <div>Phone</div>
                <div>Amount</div>
                <div>M-Pesa Code</div>
                <div>Status</div>
              </div>

              <div className="max-h-[480px] overflow-y-auto">
                {historyLoading ? (
                  <div className="p-6 text-sm text-white/60">Loading transaction history...</div>
                ) : historyError ? (
                  <div className="p-6 text-sm text-red-200">{historyError}</div>
                ) : transactions.length === 0 ? (
                  <div className="p-6 text-sm text-white/60">No transactions found yet.</div>
                ) : (
                  transactions.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-[1fr_1fr_1.3fr_1fr_1.2fr_1fr] gap-3 border-b border-white/5 px-4 py-4 text-sm text-white/85"
                    >
                      <div className="text-white/70">{item.date || "—"}</div>
                      <div className="text-white/70">{item.time || "—"}</div>
                      <div>{formatPhoneDisplay(item.phone)}</div>
                      <div>KES {formatAmount(item.amount)}</div>
                      <div className="font-medium text-emerald-100">{item.mpesaCode || "—"}</div>
                      <div>
                        <span
                          className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${statusClasses(item.status)}`}
                        >
                          {item.status || "Pending"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
