import React, { useState, useEffect, useCallback, useRef } from "react";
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
  Zap,
  Tag,
} from "lucide-react";

/* ─────────────────────────────────────────
   Small inline clock for the POS header
───────────────────────────────────────── */
function LiveClock() {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="font-mono text-sm font-bold text-slate-400 tabular-nums">
      {time.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
    </span>
  );
}

/* ─────────────────────────────────────────
   Colour palette for item cards (cycles)
───────────────────────────────────────── */
const CARD_ACCENTS = [
  "from-emerald-500/10 border-emerald-500/20 hover:border-emerald-400/40",
  "from-violet-500/10 border-violet-500/20 hover:border-violet-400/40",
  "from-amber-500/10 border-amber-500/20 hover:border-amber-400/40",
  "from-sky-500/10 border-sky-500/20 hover:border-sky-400/40",
  "from-rose-500/10 border-rose-500/20 hover:border-rose-400/40",
  "from-teal-500/10 border-teal-500/20 hover:border-teal-400/40",
];
const BADGE_COLORS = [
  "text-emerald-400", "text-violet-400", "text-amber-400",
  "text-sky-400", "text-rose-400", "text-teal-400",
];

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
  const [recentlyAdded, setRecentlyAdded] = useState(null); // item id for flash animation
  const searchRef = useRef(null);

  // ── Load inventory ──────────────────────────────────
  useEffect(() => {
    if (activeView !== "checkout" || !effectiveUserUid) return;
    let active = true;
    let unsub = () => {};

    (async () => {
      try {
        const { db, firestoreModule } = await getFirebaseClient();
        const col = firestoreModule.collection(db, "inventory", effectiveUserUid, "items");
        const q = firestoreModule.query(col, firestoreModule.orderBy("name", "asc"));
        unsub = firestoreModule.onSnapshot(q, (snap) => {
          if (!active) return;
          setInventory(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        });
      } catch (err) {
        console.error("Inventory load error:", err);
      }
    })();

    return () => { active = false; unsub(); };
  }, [activeView, effectiveUserUid, getFirebaseClient]);

  // ── Clear cart on successful payment ───────────────
  useEffect(() => {
    if (latestReceiptTransaction && activeView === "checkout") {
      setCart([]);
      setPhone("");
      setTenderedAmount("");
      setShowPaymentModal(false);
    }
  }, [latestReceiptTransaction, activeView, setPhone]);

  // ── Sync total to App-level amount state ───────────
  const cartTotal = cart.reduce((s, i) => s + i.quantity * (Number(i.unitCost) || 0), 0);
  useEffect(() => {
    if (cartTotal > 0 && Number(amount) !== cartTotal) setAmount(String(cartTotal));
  }, [cartTotal, amount, setAmount]);

  // ── Keyboard shortcuts ─────────────────────────────
  const handleKeyDown = useCallback((e) => {
    if (e.key === "Enter" && cart.length > 0 && !showPaymentModal) {
      setShowPaymentModal(true);
    }
    if (e.key === "Escape" && showPaymentModal) setShowPaymentModal(false);
    if (e.key === "/" && !showPaymentModal && document.activeElement !== searchRef.current) {
      e.preventDefault();
      searchRef.current?.focus();
    }
  }, [cart.length, showPaymentModal]);

  useEffect(() => {
    if (activeView !== "checkout") return;
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeView, handleKeyDown]);

  // ── Cart helpers ───────────────────────────────────
  const addToCart = (item) => {
    setRecentlyAdded(item.id);
    setTimeout(() => setRecentlyAdded(null), 400);
    setCart((prev) => {
      const ex = prev.find((c) => c.id === item.id);
      if (ex) return prev.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    setCart((prev) => {
      const item = prev.find((c) => c.id === id);
      if (!item) return prev;
      const newQ = item.quantity + delta;
      if (newQ <= 0) return prev.filter((c) => c.id !== id);
      return prev.map((c) => (c.id === id ? { ...c, quantity: newQ } : c));
    });
  };

  const clearCart = () => setCart([]);

  // ── Cash payment ───────────────────────────────────
  const handleCashPayment = async () => {
    const tendered = Number(tenderedAmount);
    if (cartTotal <= 0 || tendered < cartTotal) return;
    const balance = tendered - cartTotal;
    setCashLoading(true);
    try {
      const { db, firestoreModule } = await getFirebaseClient();
      const now = new Date();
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
        date: now.toISOString().split("T")[0],
        time: now.toTimeString().split(" ")[0].slice(0, 5),
        paymentMethod: "CASH",
        tenderedAmount: tendered,
        balance,
        timestamp: firestoreModule.serverTimestamp(),
        items: cart.map((c) => ({ id: c.id, name: c.name, quantity: c.quantity, unitCost: c.unitCost })),
      };
      await firestoreModule.setDoc(txRef, transactionData);

      const batch = firestoreModule.writeBatch(db);
      for (const item of cart) {
        const ref = firestoreModule.doc(db, "inventory", effectiveUserUid, "items", item.id);
        const inv = inventory.find((i) => i.id === item.id);
        if (inv && inv.quantity >= item.quantity)
          batch.update(ref, { quantity: inv.quantity - item.quantity });
      }
      await batch.commit();
      setLatestReceiptTransaction({ ...transactionData, id: txRef.id });
    } catch (err) {
      console.error("Cash payment failed:", err);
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

  const filtered = inventory.filter(
    (it) =>
      it.name?.toLowerCase().includes(search.toLowerCase()) ||
      it.sku?.toLowerCase().includes(search.toLowerCase())
  );
  const tendered = Number(tenderedAmount);
  const changeDue = tendered - cartTotal;
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  return (
    <>
      {/* ══════════════════════════════════════════════
          PAYMENT MODAL
      ══════════════════════════════════════════════ */}
      {showPaymentModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(16px)" }}
          onClick={(e) => e.target === e.currentTarget && setShowPaymentModal(false)}
        >
          <div className="w-full sm:max-w-lg rounded-t-[2.5rem] sm:rounded-[2.5rem] overflow-hidden shadow-2xl animate-slide-up"
            style={{ background: "linear-gradient(160deg,#0d1a14 0%,#080d0b 100%)", border: "1px solid rgba(255,255,255,0.07)" }}>

            {/* Drag handle (mobile) */}
            <div className="flex justify-center pt-3 pb-1 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            {/* Modal header */}
            <div className="flex items-center justify-between px-7 pt-5 pb-4 border-b border-white/5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <Zap size={18} className="text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white">Complete Payment</h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">{cartCount} item{cartCount !== 1 ? "s" : ""} in order</p>
                </div>
              </div>
              <button onClick={() => setShowPaymentModal(false)}
                className="w-8 h-8 rounded-xl hover:bg-white/5 flex items-center justify-center text-slate-500 hover:text-white transition-all">
                <X size={17} />
              </button>
            </div>

            {/* Total banner */}
            <div className="mx-7 mt-5 rounded-2xl px-5 py-4 flex items-center justify-between"
              style={{ background: "linear-gradient(135deg,rgba(16,185,129,0.12),rgba(16,185,129,0.04))", border: "1px solid rgba(16,185,129,0.18)" }}>
              <div>
                <p className="text-[10px] font-bold text-emerald-500/70 uppercase tracking-widest">Amount Due</p>
                <p className="text-4xl font-black text-white mt-0.5 tabular-nums">
                  <span className="text-lg font-bold text-emerald-500/60 mr-1">KES</span>
                  {cartTotal.toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                {cart.slice(0, 3).map((it) => (
                  <p key={it.id} className="text-[10px] text-slate-500 leading-5 truncate max-w-[110px]">
                    {it.quantity}× {it.name}
                  </p>
                ))}
                {cart.length > 3 && <p className="text-[10px] text-slate-600">+{cart.length - 3} more</p>}
              </div>
            </div>

            {/* Method pills */}
            <div className="grid grid-cols-2 gap-3 px-7 mt-5">
              {[
                { id: "cash", label: "Cash", Icon: Wallet,
                  active: "bg-white text-black shadow-xl",
                  inactive: "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5" },
                { id: "mpesa", label: "M-Pesa", Icon: Phone,
                  active: "bg-emerald-500 text-black shadow-xl shadow-emerald-500/25",
                  inactive: "bg-emerald-500/8 text-emerald-400 hover:bg-emerald-500/15 border border-emerald-500/20" },
              ].map(({ id, label, Icon, active, inactive }) => (
                <button key={id} type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`flex items-center justify-center gap-2.5 py-3.5 rounded-2xl text-sm font-black uppercase tracking-wider transition-all duration-200 ${paymentMethod === id ? active : inactive}`}>
                  <Icon size={18} />
                  {label}
                </button>
              ))}
            </div>

            {/* ── Cash form ── */}
            {paymentMethod === "cash" && (
              <div className="px-7 pt-4 pb-7 space-y-3">
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-bold">KES</span>
                  <input
                    autoFocus
                    type="number"
                    value={tenderedAmount}
                    onChange={(e) => setTenderedAmount(e.target.value)}
                    placeholder={cartTotal.toLocaleString()}
                    min={cartTotal}
                    className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-4 pl-14 text-xl font-black text-white outline-none transition focus:border-white/20 focus:bg-white/8 placeholder-slate-700"
                  />
                </div>

                {tendered > 0 && tendered >= cartTotal ? (
                  <div className="flex items-center justify-between rounded-2xl px-5 py-3"
                    style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)" }}>
                    <span className="text-xs font-bold text-emerald-400/70 uppercase tracking-widest">Change</span>
                    <span className="text-2xl font-black text-emerald-400 tabular-nums">KES {changeDue.toLocaleString()}</span>
                  </div>
                ) : tendered > 0 ? (
                  <div className="flex items-center justify-between rounded-2xl px-5 py-3"
                    style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
                    <span className="text-xs font-bold text-red-400/70 uppercase tracking-widest">Short by</span>
                    <span className="text-2xl font-black text-red-400 tabular-nums">KES {(cartTotal - tendered).toLocaleString()}</span>
                  </div>
                ) : null}

                <button
                  onClick={handleCashPayment}
                  disabled={cashLoading || tendered < cartTotal || cartTotal === 0}
                  className="w-full rounded-2xl py-4 text-sm font-black uppercase tracking-widest transition-all duration-200 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  style={{ background: tendered >= cartTotal ? "#fff" : "rgba(255,255,255,0.05)", color: tendered >= cartTotal ? "#000" : "#64748b" }}>
                  {cashLoading ? "Processing…" : <><CheckCircle2 size={17} /> Confirm Cash Payment</>}
                </button>
              </div>
            )}

            {/* ── M-Pesa form ── */}
            {paymentMethod === "mpesa" && (
              <form onSubmit={handleMpesaSubmit} className="px-7 pt-4 pb-7 space-y-3">
                <div className="relative">
                  <Phone size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    autoFocus
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0712 345 678"
                    className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-4 pl-11 text-base font-bold text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/8 placeholder-slate-700"
                    required
                  />
                </div>

                {paymentFeedbackText && (
                  <div className={`px-4 py-3 rounded-2xl text-xs font-medium border border-white/5 bg-white/5 ${paymentFeedbackClasses}`}>
                    {paymentFeedbackText}
                  </div>
                )}

                <button type="submit"
                  disabled={loading || !hasPaymentConfig || cartTotal === 0}
                  className="w-full rounded-2xl bg-emerald-500 py-4 text-sm font-black uppercase tracking-widest text-black transition-all duration-200 hover:bg-emerald-400 active:scale-95 disabled:opacity-30 disabled:grayscale flex items-center justify-center gap-2">
                  {loading ? "Sending request…" : <><Zap size={17} /> Send M-Pesa Prompt</>}
                </button>

                {!hasPaymentConfig && (
                  <p className="text-center text-[11px] text-slate-600">M-Pesa not configured in Settings.</p>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          MAIN POS LAYOUT
      ══════════════════════════════════════════════ */}
      <div className="flex flex-col h-[calc(100vh-11rem)] gap-0">

        {/* ── POS Top Bar ── */}
        <div className="flex items-center justify-between px-1 pb-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <ShoppingCart size={15} className="text-emerald-400" />
            </div>
            <span className="text-sm font-bold text-slate-400">Point of Sale</span>
          </div>
          <div className="flex items-center gap-4">
            <LiveClock />
            {cart.length > 0 && (
              <button onClick={clearCart}
                className="text-[11px] font-bold text-slate-600 hover:text-red-400 transition-colors uppercase tracking-wider">
                Clear
              </button>
            )}
          </div>
        </div>

        {/* ── Two-column body ── */}
        <div className="flex flex-1 gap-5 min-h-0">

          {/* LEFT: Product Grid */}
          <div className="flex-1 flex flex-col min-h-0 rounded-[2rem] overflow-hidden"
            style={{ background: "rgba(255,255,255,0.016)", border: "1px solid rgba(255,255,255,0.05)" }}>

            {/* Search bar */}
            <div className="p-4 border-b border-white/5">
              <div className="relative">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder='Search products… (press "/" to focus)'
                  className="w-full bg-white/5 border border-white/5 rounded-xl px-4 py-3 pl-10 text-sm font-medium text-white placeholder-slate-700 outline-none focus:border-white/15 transition"
                />
                {search && (
                  <button onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-white transition-colors">
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Product grid */}
            <div className="flex-1 overflow-y-auto p-4">
              {inventory.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-700">
                  <Package size={40} className="opacity-40" />
                  <p className="text-sm font-medium">No inventory items yet.</p>
                  <p className="text-xs">Add items in the Inventory tab.</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-700">
                  <Search size={32} className="opacity-30" />
                  <p className="text-sm font-medium">No results for "{search}"</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {filtered.map((item, idx) => {
                    const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];
                    const badgeColor = BADGE_COLORS[idx % BADGE_COLORS.length];
                    const inCart = cart.find((c) => c.id === item.id);
                    const flash = recentlyAdded === item.id;
                    const outOfStock = Number(item.quantity) === 0;
                    return (
                      <button
                        key={item.id}
                        onClick={() => !outOfStock && addToCart(item)}
                        disabled={outOfStock}
                        className={`relative flex flex-col text-left rounded-2xl border bg-gradient-to-b p-4 transition-all duration-200 active:scale-[0.97] group
                          ${outOfStock ? "opacity-40 cursor-not-allowed border-white/5 from-white/[0.01]" : `cursor-pointer ${accent}`}
                          ${flash ? "ring-2 ring-emerald-400 ring-offset-1 ring-offset-black scale-[0.97]" : ""}
                        `}
                      >
                        {/* In-cart badge */}
                        {inCart && (
                          <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 text-black text-[10px] font-black flex items-center justify-center shadow-lg shadow-emerald-500/30">
                            {inCart.quantity}
                          </span>
                        )}

                        {/* Icon area */}
                        <div className={`w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center mb-3 ${badgeColor}`}>
                          <Tag size={15} />
                        </div>

                        <h3 className="text-sm font-bold text-white leading-snug line-clamp-2 group-hover:text-white transition-colors">
                          {item.name}
                        </h3>

                        {item.sku && (
                          <p className="text-[10px] text-slate-600 mt-1 uppercase tracking-wider font-medium">
                            {item.sku}
                          </p>
                        )}

                        <div className="mt-auto pt-3 flex items-end justify-between">
                          <span className="text-base font-black text-white tabular-nums">
                            {Number(item.unitCost).toLocaleString()}
                            <span className="text-[10px] font-bold text-slate-500 ml-0.5">KES</span>
                          </span>
                          <span className={`text-[10px] font-bold ${outOfStock ? "text-red-500" : "text-slate-600"}`}>
                            {outOfStock ? "Out" : `×${item.quantity}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Grid footer */}
            <div className="px-4 py-2 border-t border-white/5 flex items-center justify-between">
              <span className="text-[11px] text-slate-700">
                {filtered.length} of {inventory.length} products
              </span>
              <span className="text-[11px] text-slate-700">
                Press <kbd className="bg-white/8 text-slate-500 px-1.5 py-0.5 rounded text-[10px] font-mono">Enter</kbd> to pay
              </span>
            </div>
          </div>

          {/* RIGHT: Order Panel */}
          <div className="w-[320px] flex-shrink-0 flex flex-col min-h-0 rounded-[2rem] overflow-hidden"
            style={{ background: "rgba(255,255,255,0.016)", border: "1px solid rgba(255,255,255,0.05)" }}>

            {/* Order header */}
            <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart size={16} className="text-emerald-500" />
                <span className="text-sm font-black text-white uppercase tracking-wider">Order</span>
              </div>
              <span className="text-xs font-bold text-slate-500 bg-white/5 px-2.5 py-1 rounded-full">
                {cartCount} {cartCount === 1 ? "item" : "items"}
              </span>
            </div>

            {/* Cart items */}
            <div className="flex-1 overflow-y-auto py-2">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-700 px-6 text-center">
                  <ShoppingCart size={32} className="opacity-20" />
                  <p className="text-sm font-medium">Tap a product to add it here</p>
                </div>
              ) : (
                <div className="px-3 space-y-1">
                  {cart.map((item, idx) => (
                    <div key={item.id}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/5 group transition-colors">

                      {/* Number */}
                      <span className="w-5 text-center text-[11px] font-bold text-slate-700 flex-shrink-0">
                        {idx + 1}
                      </span>

                      {/* Name + price */}
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-bold text-white truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-500 font-medium tabular-nums">
                          {item.quantity} × KES {Number(item.unitCost).toLocaleString()}
                        </p>
                      </div>

                      {/* Line total */}
                      <span className="text-sm font-black text-white tabular-nums flex-shrink-0">
                        {(item.quantity * Number(item.unitCost)).toLocaleString()}
                      </span>

                      {/* Qty controls */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <button onClick={() => updateQty(item.id, -1)}
                          className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/15 text-white flex items-center justify-center transition-colors">
                          <Minus size={11} />
                        </button>
                        <button onClick={() => updateQty(item.id, 1)}
                          className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/15 text-white flex items-center justify-center transition-colors">
                          <Plus size={11} />
                        </button>
                        <button onClick={() => updateQty(item.id, -item.quantity)}
                          className="w-6 h-6 rounded-lg hover:bg-red-500/20 text-slate-600 hover:text-red-400 flex items-center justify-center transition-colors">
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Order totals + Done */}
            <div className="p-4 border-t border-white/5 space-y-3"
              style={{ background: "rgba(0,0,0,0.25)" }}>

              {/* Subtotal rows */}
              {cart.length > 0 && (
                <div className="space-y-1.5 pb-3 border-b border-white/5">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Subtotal ({cartCount} items)</span>
                    <span className="font-bold text-slate-500">KES {cartTotal.toLocaleString()}</span>
                  </div>
                </div>
              )}

              <div className="flex items-end justify-between">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-widest">Total</span>
                <div className="text-right">
                  <span className="text-3xl font-black text-white tabular-nums">
                    {cartTotal.toLocaleString()}
                  </span>
                  <span className="text-sm font-bold text-slate-500 ml-1.5">KES</span>
                </div>
              </div>

              <button
                onClick={() => setShowPaymentModal(true)}
                disabled={cart.length === 0}
                className="w-full rounded-2xl py-4 text-sm font-black uppercase tracking-widest transition-all duration-200 active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                style={{
                  background: cart.length > 0
                    ? "linear-gradient(135deg,#10b981,#059669)"
                    : "rgba(255,255,255,0.05)",
                  color: cart.length > 0 ? "#000" : "#475569",
                  boxShadow: cart.length > 0 ? "0 8px 32px -8px rgba(16,185,129,0.5)" : "none",
                }}>
                <CheckCircle2 size={18} />
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
