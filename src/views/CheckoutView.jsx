import React, { useState, useEffect, useCallback } from "react";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Wallet,
  Phone,
  Search,
  Package,
  X,
  CheckCircle2,
} from "lucide-react";

export default function CheckoutView({
  activeView,
  amount,
  handleSubmit,
  hasPaymentConfig,
  loading,
  paymentFeedbackClasses,
  paymentFeedbackText,
  phone,
  setAmount,
  setPhone,
  effectiveUserUid,
  isOperator,
  operatorProfile,
  setLatestReceiptTransaction,
  getFirebaseClient,
  latestReceiptTransaction,
}) {
  const [inventory, setInventory] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [cashLoading, setCashLoading] = useState(false);
  const [tenderedAmount, setTenderedAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Load inventory
  useEffect(() => {
    if (activeView !== "checkout" || !effectiveUserUid) return;

    let active = true;
    let unsubscribe = () => {};

    const loadInventory = async () => {
      try {
        const { db, firestoreModule } = await getFirebaseClient();
        const col = firestoreModule.collection(db, "inventory", effectiveUserUid, "items");
        const q = firestoreModule.query(col, firestoreModule.orderBy("name", "asc"));

        unsubscribe = firestoreModule.onSnapshot(q, (snap) => {
          if (!active) return;
          setInventory(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        });
      } catch (err) {
        console.error("Failed to load inventory:", err);
      }
    };

    loadInventory();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [activeView, effectiveUserUid, getFirebaseClient]);

  // Clear cart when payment completes
  useEffect(() => {
    if (latestReceiptTransaction && activeView === "checkout") {
      setCart([]);
      setPhone("");
      setTenderedAmount("");
      setShowPaymentModal(false);
    }
  }, [latestReceiptTransaction, activeView, setPhone]);

  // Sync cartTotal to App amount
  const cartTotal = cart.reduce((sum, item) => sum + item.quantity * (Number(item.unitCost) || 0), 0);

  useEffect(() => {
    if (cartTotal > 0 && Number(amount) !== cartTotal) {
      setAmount(String(cartTotal));
    }
  }, [cartTotal, amount, setAmount]);

  // Enter key opens payment modal
  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === "Enter" && cart.length > 0 && !showPaymentModal) {
        setShowPaymentModal(true);
      }
      if (e.key === "Escape" && showPaymentModal) {
        setShowPaymentModal(false);
      }
    },
    [cart.length, showPaymentModal]
  );

  useEffect(() => {
    if (activeView !== "checkout") return;
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeView, handleKeyDown]);

  const filteredInventory = inventory.filter(
    (item) =>
      item.name?.toLowerCase().includes(search.toLowerCase()) ||
      item.sku?.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        return prev.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateQuantity = (id, delta) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const newQ = c.quantity + delta;
          return newQ > 0 ? { ...c, quantity: newQ } : c;
        }
        return c;
      })
    );
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((c) => c.id !== id));
  };

  const handleCashPayment = async () => {
    const tendered = Number(tenderedAmount);
    if (cartTotal <= 0 || tendered < cartTotal) return;
    const balance = tendered - cartTotal;
    setCashLoading(true);
    try {
      const { db, firestoreModule } = await getFirebaseClient();
      const now = new Date();
      const dateStr = now.toISOString().split("T")[0];
      const timeStr = now.toTimeString().split(" ")[0].slice(0, 5);
      const txRef = firestoreModule.doc(firestoreModule.collection(db, "transactions"));

      const transactionData = {
        uid: effectiveUserUid,
        operatorId: isOperator ? operatorProfile?.id || null : null,
        operatorName: isOperator ? operatorProfile?.name || "Operator" : "Admin",
        amount: cartTotal,
        phone: "CASH",
        mpesaCode: "CASH-" + Math.floor(Math.random() * 1000000),
        accountReference: "Cash Payment",
        status: "Complete",
        date: dateStr,
        time: timeStr,
        paymentMethod: "CASH",
        tenderedAmount: tendered,
        balance: balance,
        timestamp: firestoreModule.serverTimestamp(),
        items: cart.map((c) => ({ id: c.id, name: c.name, quantity: c.quantity, unitCost: c.unitCost })),
      };

      await firestoreModule.setDoc(txRef, transactionData);

      const batch = firestoreModule.writeBatch(db);
      for (const item of cart) {
        const itemRef = firestoreModule.doc(db, "inventory", effectiveUserUid, "items", item.id);
        const invItem = inventory.find((i) => i.id === item.id);
        if (invItem && invItem.quantity >= item.quantity) {
          batch.update(itemRef, { quantity: invItem.quantity - item.quantity });
        }
      }
      await batch.commit();

      setLatestReceiptTransaction({ ...transactionData, id: txRef.id });
    } catch (err) {
      console.error("Cash payment failed", err);
    } finally {
      setCashLoading(false);
    }
  };

  const handleMpesaSubmit = (e) => {
    e.preventDefault();
    if (cartTotal <= 0) return;
    setAmount(String(cartTotal));
    handleSubmit(e);
  };

  if (activeView !== "checkout") return null;

  const tendered = Number(tenderedAmount);
  const changeDue = tendered - cartTotal;

  return (
    <>
      {/* ── Payment Modal ── */}
      {showPaymentModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(12px)" }}
          onClick={(e) => e.target === e.currentTarget && setShowPaymentModal(false)}
        >
          <div className="w-full max-w-md rounded-[2.5rem] border border-white/10 bg-[#0a0f0d] shadow-2xl overflow-hidden animate-slide-up">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/5">
              <div>
                <h2 className="text-lg font-black text-white">Payment</h2>
                <p className="text-xs text-slate-500 mt-0.5">Select method to complete order</p>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="p-2 rounded-xl hover:bg-white/5 text-slate-400 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Order Total */}
            <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
              <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Total Due</span>
              <span className="text-3xl font-black text-white">KES {cartTotal.toLocaleString()}</span>
            </div>

            {/* Payment Method Toggle */}
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("cash")}
                  className={`py-4 rounded-2xl flex flex-col items-center justify-center gap-2 text-sm font-black uppercase tracking-wider transition-all ${
                    paymentMethod === "cash"
                      ? "bg-white text-black shadow-lg scale-[1.02]"
                      : "bg-white/5 text-white hover:bg-white/10 border border-white/5"
                  }`}
                >
                  <Wallet size={22} />
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("mpesa")}
                  className={`py-4 rounded-2xl flex flex-col items-center justify-center gap-2 text-sm font-black uppercase tracking-wider transition-all ${
                    paymentMethod === "mpesa"
                      ? "bg-emerald-500 text-black shadow-lg shadow-emerald-500/30 scale-[1.02]"
                      : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20"
                  }`}
                >
                  <Phone size={22} />
                  M-Pesa
                </button>
              </div>

              {/* ── Cash Form ── */}
              {paymentMethod === "cash" && (
                <div className="space-y-4">
                  <div className="relative group">
                    <Wallet
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-white transition-colors"
                    />
                    <input
                      type="number"
                      autoFocus
                      value={tenderedAmount}
                      onChange={(e) => setTenderedAmount(e.target.value)}
                      placeholder={`Min. KES ${cartTotal.toLocaleString()}`}
                      min={cartTotal}
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-4 pl-11 text-base font-bold text-white outline-none transition focus:border-white/20"
                    />
                  </div>

                  {tendered > 0 && tendered >= cartTotal && (
                    <div className="flex items-center justify-between rounded-2xl bg-emerald-500/10 border border-emerald-500/20 px-5 py-3">
                      <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Change Due</span>
                      <span className="text-2xl font-black text-emerald-400">
                        KES {changeDue.toLocaleString()}
                      </span>
                    </div>
                  )}

                  <button
                    onClick={handleCashPayment}
                    disabled={cashLoading || cartTotal === 0 || tendered < cartTotal}
                    className="w-full rounded-2xl bg-white py-4 text-sm font-black uppercase tracking-widest text-black transition-all hover:bg-slate-100 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {cashLoading ? (
                      <span className="opacity-60">Processing...</span>
                    ) : (
                      <>
                        <CheckCircle2 size={18} />
                        Complete Cash Payment
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* ── M-Pesa Form ── */}
              {paymentMethod === "mpesa" && (
                <form onSubmit={handleMpesaSubmit} className="space-y-4">
                  <div className="relative group">
                    <Phone
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-400 transition-colors"
                    />
                    <input
                      type="tel"
                      autoFocus
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Customer Phone (07...)"
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-4 pl-11 text-base font-bold text-white outline-none transition focus:border-emerald-500/40"
                      required
                    />
                  </div>

                  {paymentFeedbackText && (
                    <div
                      className={`p-3 rounded-2xl border border-white/5 bg-white/5 text-xs font-medium ${paymentFeedbackClasses}`}
                    >
                      {paymentFeedbackText}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !hasPaymentConfig || cartTotal === 0}
                    className="w-full rounded-2xl bg-emerald-500 py-4 text-sm font-black uppercase tracking-widest text-black transition-all hover:bg-emerald-400 active:scale-95 disabled:opacity-40 disabled:grayscale flex items-center justify-center gap-2"
                  >
                    {loading ? "Processing..." : "Send M-Pesa Request"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Main POS Layout ── */}
      <div className="max-w-7xl mx-auto space-y-6 animate-slide-up h-[calc(100vh-12rem)] flex flex-col lg:flex-row gap-6">
        {/* Left: Inventory */}
        <div className="flex-1 flex flex-col glass-panel overflow-hidden rounded-[2.5rem] border border-white/5 shadow-2xl">
          <div className="p-6 border-b border-white/5 bg-white/[0.02]">
            <div className="relative group">
              <Search
                size={20}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items by name or SKU..."
                className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-4 pl-12 text-base font-bold text-white outline-none transition focus:border-emerald-500/40"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-white/[0.01]">
            {inventory.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500">
                <Package size={48} className="mb-4 opacity-50" />
                <p>Inventory is empty.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredInventory.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => addToCart(item)}
                    className="flex flex-col text-left rounded-2xl border border-white/5 bg-white/[0.03] p-4 transition-all hover:bg-emerald-500/10 hover:border-emerald-500/30 active:scale-95 group"
                  >
                    <div className="flex-1">
                      <h3 className="font-bold text-white leading-tight group-hover:text-emerald-400 transition-colors line-clamp-2">
                        {item.name}
                      </h3>
                      {item.sku && (
                        <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-wider">{item.sku}</p>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-sm font-black text-white">
                        KES {Number(item.unitCost).toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">Stock: {item.quantity}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Cart */}
        <div className="w-full lg:w-[380px] flex flex-col glass-panel overflow-hidden rounded-[2.5rem] border border-white/5 shadow-2xl bg-white/[0.02]">
          {/* Cart Header */}
          <div className="p-6 border-b border-white/5 flex items-center justify-between">
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <ShoppingCart size={20} className="text-emerald-500" /> Current Order
            </h2>
            <span className="bg-white/10 text-white text-xs font-bold px-3 py-1 rounded-full">
              {cart.reduce((s, i) => s + i.quantity, 0)} items
            </span>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto p-2">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-600 gap-3">
                <ShoppingCart size={36} className="opacity-30" />
                <p className="text-sm font-medium">Cart is empty</p>
              </div>
            ) : (
              <div className="space-y-2 p-2">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl border border-white/5"
                  >
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-bold text-white truncate">{item.name}</h4>
                      <p className="text-xs text-emerald-400 font-medium">
                        KES {(item.unitCost * item.quantity).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 bg-white/10 rounded-xl p-1">
                      <button
                        onClick={() => updateQuantity(item.id, -1)}
                        className="p-1 hover:bg-white/10 rounded-lg text-white transition-colors"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="text-xs font-bold w-5 text-center">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, 1)}
                        className="p-1 hover:bg-white/10 rounded-lg text-white transition-colors"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="p-2 hover:bg-red-500/20 text-slate-500 hover:text-red-400 rounded-xl transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cart Footer — Total + Done */}
          <div className="p-6 border-t border-white/5 bg-black/20 space-y-4">
            <div className="flex items-end justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Order Total</span>
              <span className="text-3xl font-black text-white">KES {cartTotal.toLocaleString()}</span>
            </div>

            <button
              onClick={() => setShowPaymentModal(true)}
              disabled={cart.length === 0}
              className="w-full rounded-2xl bg-emerald-500 py-4 text-sm font-black uppercase tracking-widest text-black transition-all hover:bg-emerald-400 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
            >
              <CheckCircle2 size={18} />
              Done
            </button>
            <p className="text-center text-[10px] text-slate-600 font-medium">
              Press <kbd className="bg-white/10 text-slate-400 px-1.5 py-0.5 rounded text-[9px] font-mono">Enter</kbd> to pay
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
