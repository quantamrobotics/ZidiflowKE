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
  PlusCircle,
  Percent,
  Barcode,
  Keyboard,
  ScanLine,
  PauseCircle,
  PlayCircle,
  Layers,
  Clock,
  Split,
} from "lucide-react";
import BarcodeScanner from "../components/BarcodeScanner";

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
  onCartSnapshot,
  onCashPaymentStart,
  onTransactionComplete,
  inventory,
  showToast,
}) {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [cashLoading, setCashLoading] = useState(false);
  const [tenderedAmount, setTenderedAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Split payment states
  const [splitCashAmount, setSplitCashAmount] = useState("");
  const [splitTenderedAmount, setSplitTenderedAmount] = useState("");
  
  // Custom Items & suggestions states
  const [showCustomItemModal, setShowCustomItemModal] = useState(false);
  const [customItemName, setCustomItemName] = useState("");
  const [customItemPrice, setCustomItemPrice] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const [showDropdown, setShowDropdown] = useState(false);
  
  // Discount states
  const [discountType, setDiscountType] = useState("percent"); // "percent" or "amount"
  const [discountValue, setDiscountValue] = useState("");

  // Barcode scanner modal
  const [showScanner, setShowScanner] = useState(false);

  // ── Parked Carts state ──────────────────────────────
  const PARKED_STORAGE_KEY = `zidiflow_parked_carts_${effectiveUserUid || "shared"}`;
  const [parkedCarts, setParkedCarts] = useState(() => {
    try {
      const stored = localStorage.getItem(`zidiflow_parked_carts_${effectiveUserUid || "shared"}`);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [showParkModal, setShowParkModal] = useState(false);
  const [showParkedListModal, setShowParkedListModal] = useState(false);
  const [parkLabel, setParkLabel] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(PARKED_STORAGE_KEY, JSON.stringify(parkedCarts));
    } catch (e) {
      console.warn("Unable to save parked carts to localStorage:", e);
    }
  }, [parkedCarts, PARKED_STORAGE_KEY]);

  const searchRef = useRef(null);
  const dropdownRef = useRef(null);


  // ── Clear cart on successful payment ───────────────
  useEffect(() => {
    if (latestReceiptTransaction && activeView === "checkout") {
      setCart([]);
      setPhone("");
      setTenderedAmount("");
      setSplitCashAmount("");
      setSplitTenderedAmount("");
      setDiscountValue("");
      setShowPaymentModal(false);
    }
  }, [latestReceiptTransaction, activeView, setPhone]);

  // ── Sync total to App-level amount state ───────────
  // unitCost in cart is already the effective (possibly sale) price
  const cartSubtotal = cart.reduce((s, i) => s + i.quantity * (Number(i.unitCost) || 0), 0);
  
  const discountAmount = discountType === "percent"
    ? (cartSubtotal * (Number(discountValue) || 0)) / 100
    : Number(discountValue) || 0;
  
  const cartTotal = Math.max(0, cartSubtotal - discountAmount);

  // Total savings from active sale promotions on items in cart
  const saleSavings = cart.reduce((s, i) => {
    if (!i.onSale || !i.originalUnitCost) return s;
    return s + i.quantity * (i.originalUnitCost - i.unitCost);
  }, 0);

  useEffect(() => {
    if (cartTotal > 0 && Number(amount) !== cartTotal) setAmount(String(cartTotal));
  }, [cartTotal, amount, setAmount]);

  // ── Handle outside clicks for the suggestions dropdown ─
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (
        dropdownRef.current && 
        !dropdownRef.current.contains(e.target) &&
        searchRef.current &&
        !searchRef.current.contains(e.target)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // ── Smart Search & Suggestions Logic ────────────────
  useEffect(() => {
    if (!search.trim()) {
      setSuggestions([]);
      setActiveSuggestionIdx(-1);
      return;
    }

    const query = search.toLowerCase().trim();
    // Filter matching name or SKU
    const matches = inventory.filter((item) => {
      const nameMatch = item.name?.toLowerCase().includes(query);
      const skuMatch = item.sku?.toLowerCase().includes(query);
      return nameMatch || skuMatch;
    });

    setSuggestions(matches.slice(0, 8)); // Top 8 suggestions like Google Search
    setActiveSuggestionIdx(matches.length > 0 ? 0 : -1);
  }, [search, inventory]);

  // ── Check if item is currently on an active sale ───
  const getEffectiveUnitCost = (item) => {
    if (!item?.salePrice) return Number(item.unitCost) || 0;
    const now = new Date();
    if (item.saleStart && new Date(item.saleStart) > now) return Number(item.unitCost) || 0;
    if (item.saleEnd && new Date(item.saleEnd) < now) return Number(item.unitCost) || 0;
    return Number(item.salePrice);
  };

  const isOnActiveSale = (item) => {
    if (!item?.salePrice) return false;
    const now = new Date();
    if (item.saleStart && new Date(item.saleStart) > now) return false;
    if (item.saleEnd && new Date(item.saleEnd) < now) return false;
    return true;
  };

  // ── Cart helper ───────────────────────────────────
  const addToCart = (item) => {
    const outOfStock = Number(item.quantity) === 0;
    if (outOfStock) return;

    // Automatically apply sale price if item is on active promotion
    const effectiveCost = getEffectiveUnitCost(item);
    const onSale = isOnActiveSale(item);
    const cartItem = {
      ...item,
      unitCost: effectiveCost,
      originalUnitCost: onSale ? Number(item.unitCost) : null,
      onSale,
    };

    setCart((prev) => {
      const ex = prev.find((c) => c.id === item.id);
      if (ex) return prev.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      return [...prev, { ...cartItem, quantity: 1 }];
    });
  };

  const addCustomItem = (e) => {
    e.preventDefault();
    const price = Number(customItemPrice);
    if (!price || price <= 0) return;
    
    const id = "custom-" + Date.now();
    const customItem = {
      id,
      name: customItemName.trim() || "Custom Item",
      unitCost: price,
      quantity: 1,
      sku: "CUSTOM",
      category: "Custom",
    };
    
    setCart((prev) => [...prev, customItem]);
    setCustomItemName("");
    setCustomItemPrice("");
    setShowCustomItemModal(false);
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

  const clearCart = () => {
    setCart([]);
    setDiscountValue("");
    setSplitCashAmount("");
    setSplitTenderedAmount("");
  };

  // ── Park Current Cart ─────────────────────────────────
  const handleParkCart = (customLabel) => {
    if (cart.length === 0) return;
    const finalLabel = (customLabel || parkLabel || "").trim() || `Customer #${parkedCarts.length + 1}`;
    const newEntry = {
      id: "parked_" + Date.now(),
      createdAt: new Date().toISOString(),
      timeStr: new Date().toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" }),
      label: finalLabel,
      cart: [...cart],
      discountType,
      discountValue,
      phone: phone || "",
      cartSubtotal,
      cartTotal,
      cartCount: cart.reduce((s, i) => s + i.quantity, 0),
    };

    setParkedCarts((prev) => [newEntry, ...prev]);
    setCart([]);
    setPhone("");
    setDiscountValue("");
    setAmount("0");
    setShowParkModal(false);
    setParkLabel("");
    showToast?.(`Order for "${finalLabel}" put on hold.`, "success");
  };

  // ── Resume Parked Cart ────────────────────────────────
  const handleResumeParkedCart = (entry) => {
    if (cart.length > 0) {
      const autoParked = {
        id: "parked_" + Date.now(),
        createdAt: new Date().toISOString(),
        timeStr: new Date().toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" }),
        label: `Customer #${parkedCarts.length + 1}`,
        cart: [...cart],
        discountType,
        discountValue,
        phone: phone || "",
        cartSubtotal,
        cartTotal,
        cartCount: cart.reduce((s, i) => s + i.quantity, 0),
      };
      setParkedCarts((prev) => [autoParked, ...prev.filter((p) => p.id !== entry.id)]);
      showToast?.(`Current cart held as "${autoParked.label}". Resumed "${entry.label}".`, "info");
    } else {
      setParkedCarts((prev) => prev.filter((p) => p.id !== entry.id));
      showToast?.(`Resumed order for "${entry.label}".`, "info");
    }

    setCart(entry.cart || []);
    setDiscountType(entry.discountType || "percent");
    setDiscountValue(entry.discountValue || "");
    if (entry.phone) setPhone(entry.phone);
    setShowParkedListModal(false);
  };

  // ── Discard Parked Cart ───────────────────────────────
  const handleDiscardParkedCart = (id, label, e) => {
    e?.stopPropagation();
    setParkedCarts((prev) => prev.filter((p) => p.id !== id));
    showToast?.(`Discarded order "${label}".`, "info");
  };

  // ── Search actions / Barcode Enter keypress ───────────
  const selectSuggestion = (item) => {
    addToCart(item);
    setSearch("");
    setShowDropdown(false);
    searchRef.current?.focus();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => 
        suggestions.length > 0 ? (prev + 1) % suggestions.length : -1
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => 
        suggestions.length > 0 ? (prev - 1 + suggestions.length) % suggestions.length : -1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      
      const query = search.trim();
      if (!query) {
        if (cart.length > 0 && !showPaymentModal) {
          setShowPaymentModal(true);
        }
        return;
      }

      // Barcode scanner exact SKU match check first
      const exactSkuMatch = inventory.find(
        (item) => item.sku?.toLowerCase() === query.toLowerCase()
      );

      if (exactSkuMatch) {
        selectSuggestion(exactSkuMatch);
        return;
      }

      // If active selection via arrow keys exists
      if (activeSuggestionIdx >= 0 && suggestions[activeSuggestionIdx]) {
        selectSuggestion(suggestions[activeSuggestionIdx]);
      } else if (suggestions.length === 1) {
        // If there's only one suggestion, auto-select it
        selectSuggestion(suggestions[0]);
      }
    } else if (e.key === "Escape") {
      setShowDropdown(false);
    }
  };

  // ── General keyboard shortcuts ────────────────────────
  const handleKeyDown = useCallback((e) => {
    if (e.key === "Escape") {
      setShowPaymentModal(false);
      setShowCustomItemModal(false);
    }
    if (e.key === "/" && !showPaymentModal && !showCustomItemModal && document.activeElement !== searchRef.current) {
      e.preventDefault();
      searchRef.current?.focus();
    }
  }, [showPaymentModal, showCustomItemModal]);

  useEffect(() => {
    if (activeView !== "checkout") return;
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeView, handleKeyDown]);

  // ── Barcode scanner callback ────────────────────────────────────────────
  const handleBarcodeScan = useCallback((scannedText) => {
    const query = scannedText.trim();
    if (!query) return;

    // Try exact SKU match first (most common in retail)
    const exactSkuMatch = inventory.find(
      (item) => item.sku?.toLowerCase() === query.toLowerCase()
    );
    if (exactSkuMatch) {
      addToCart(exactSkuMatch);
      return;
    }

    // Fallback: partial name / SKU match
    const partialMatch = inventory.find(
      (item) =>
        item.sku?.toLowerCase().includes(query.toLowerCase()) ||
        item.name?.toLowerCase().includes(query.toLowerCase())
    );
    if (partialMatch) {
      addToCart(partialMatch);
      return;
    }

    // No match found – show in the search bar so staff can handle manually
    setSearch(query);
    setShowDropdown(true);
  }, [inventory, addToCart]);

  // ── Cash payment ───────────────────────────────────

  const handleCashPayment = async () => {
    const tendered = Number(tenderedAmount);
    if (cartTotal <= 0 || tendered < cartTotal) return;
    const balance = tendered - cartTotal;
    setCashLoading(true);
    try {
      await onCashPaymentStart?.();
      const { db, firestoreModule } = await getFirebaseClient();
      const now = new Date();
      const txRef = firestoreModule.doc(firestoreModule.collection(db, "transactions"));
      const transactionData = {
        uid: effectiveUserUid,
        operatorId: isOperator ? operatorProfile?.id || null : null,
        operatorName: isOperator ? operatorProfile?.name || "Operator" : "Admin",
        amount: cartTotal,
        subtotal: cartSubtotal,
        discount: discountAmount,
        saleSavings,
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
        items: cart.map((c) => ({
          id: c.id,
          name: c.name,
          quantity: c.quantity,
          unitCost: c.unitCost,
          onSale: c.onSale || false,
          originalUnitCost: c.originalUnitCost || null,
        })),
      };
      await firestoreModule.setDoc(txRef, transactionData);

      const batch = firestoreModule.writeBatch(db);
      for (const item of cart) {
        if (item.sku === "CUSTOM") continue;
        const ref = firestoreModule.doc(db, "inventory", effectiveUserUid, "items", item.id);
        const inv = inventory.find((i) => i.id === item.id);
        if (inv && inv.quantity >= item.quantity)
          batch.update(ref, { quantity: inv.quantity - item.quantity });
      }
      await batch.commit();

      // Increment paymentMetrics for cash sales so dailyMetrics stays accurate
      const cashDate = now.toISOString().split("T")[0];
      const adminMetricRef = firestoreModule.doc(db, "paymentMetrics", effectiveUserUid, "daily", cashDate);
      firestoreModule.setDoc(adminMetricRef, {
        uid: effectiveUserUid,
        date: cashDate,
        total: firestoreModule.increment(cartTotal),
        count: firestoreModule.increment(1),
        updatedAt: firestoreModule.serverTimestamp(),
      }, { merge: true }).catch(e => console.error("Cash metrics update failed:", e));

      if (isOperator && operatorProfile?.id) {
        const opMetricRef = firestoreModule.doc(db, "paymentMetrics", `operator_${operatorProfile.id}`, "daily", cashDate);
        firestoreModule.setDoc(opMetricRef, {
          operatorId: operatorProfile.id,
          adminUid: effectiveUserUid,
          date: cashDate,
          total: firestoreModule.increment(cartTotal),
          count: firestoreModule.increment(1),
          updatedAt: firestoreModule.serverTimestamp(),
        }, { merge: true }).catch(e => console.error("Operator cash metrics update failed:", e));
      }

      const completedTransaction = { ...transactionData, id: txRef.id };
      setLatestReceiptTransaction(completedTransaction);
      onTransactionComplete?.(completedTransaction);
    } catch (err) {
      console.error("Cash payment failed:", err);
    } finally {
      setCashLoading(false);
    }
  };

  const handleMpesaSubmit = (e) => {
    e.preventDefault();
    if (cartTotal <= 0) return;
    // Save a snapshot of the cart for use in the Mpesa receipt
    const cartSnapshot = {
      items: cart.map((c) => ({
        id: c.id,
        name: c.name,
        quantity: c.quantity,
        unitCost: c.unitCost,
        onSale: c.onSale || false,
        originalUnitCost: c.originalUnitCost || null,
      })),
      subtotal: cartSubtotal,
      discount: discountAmount,
      saleSavings,
    };
    onCartSnapshot?.(cartSnapshot);
    setAmount(String(cartTotal));
    handleSubmit(e, { amount: cartTotal, cartSnapshot });
  };

  if (activeView !== "checkout") return null;

  const tendered = Number(tenderedAmount);
  const changeDue = tendered - cartTotal;
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  // Quick cash tender options
  const getQuickCashOptions = () => {
    if (cartTotal <= 0) return [];
    const baseAmount = Math.ceil(cartTotal);
    const options = new Set();
    
    options.add(baseAmount);
    
    if (baseAmount % 50 !== 0) options.add(baseAmount + (50 - (baseAmount % 50)));
    if (baseAmount % 100 !== 0) options.add(baseAmount + (100 - (baseAmount % 100)));
    
    [50, 100, 200, 500, 1000, 2000, 5000].forEach((note) => {
      if (note >= baseAmount) {
        options.add(note);
      }
    });

    return Array.from(options).sort((a, b) => a - b).slice(0, 5);
  };

  // Split payment calculations & quick chips
  const numSplitCash = Math.max(0, Number(splitCashAmount) || 0);
  const validSplitCash = Math.min(cartTotal, numSplitCash);
  const splitMpesaAmount = Math.max(0, cartTotal - validSplitCash);
  const numSplitTendered = Number(splitTenderedAmount) || 0;
  const splitChangeDue = numSplitTendered > validSplitCash ? numSplitTendered - validSplitCash : 0;

  const getQuickSplitCashOptions = () => {
    if (cartTotal <= 1) return [];
    const opts = new Set();
    const half = Math.round(cartTotal / 2);
    if (half > 0 && half < cartTotal) opts.add(half);
    [50, 100, 200, 500, 1000, 2000].forEach((amt) => {
      if (amt < cartTotal) opts.add(amt);
    });
    return Array.from(opts).sort((a, b) => a - b).slice(0, 5);
  };

  const handleSplitSubmit = (e) => {
    e.preventDefault();
    if (cartTotal <= 0) return;

    if (validSplitCash <= 0) {
      showToast?.("Please enter a cash amount greater than 0.", "error");
      return;
    }

    if (splitMpesaAmount <= 0) {
      showToast?.("Cash portion covers the full amount. Switch to Cash tab.", "info");
      return;
    }

    const cleanPhone = String(phone || "").trim();
    if (!cleanPhone) {
      showToast?.("Enter customer phone number for M-Pesa STK push.", "error");
      return;
    }

    const cartSnapshot = {
      items: cart.map((c) => ({
        id: c.id,
        name: c.name,
        quantity: c.quantity,
        unitCost: c.unitCost,
        onSale: c.onSale || false,
        originalUnitCost: c.originalUnitCost || null,
      })),
      subtotal: cartSubtotal,
      discount: discountAmount,
      saleSavings,
      paymentMethod: "SPLIT",
      totalAmount: cartTotal,
      splitCash: validSplitCash,
      splitMpesa: splitMpesaAmount,
      splitTendered: numSplitTendered > 0 ? numSplitTendered : validSplitCash,
      splitChange: splitChangeDue,
    };

    onCartSnapshot?.(cartSnapshot);
    setAmount(String(splitMpesaAmount));
    handleSubmit(e, {
      amount: splitMpesaAmount,
      totalAmount: cartTotal,
      paymentMethod: "SPLIT",
      splitCash: validSplitCash,
      splitMpesa: splitMpesaAmount,
      splitTendered: numSplitTendered > 0 ? numSplitTendered : validSplitCash,
      splitChange: splitChangeDue,
      cartSnapshot,
    });
  };

  return (
    <>
      {/* ══════════════════════════════════════════════
          CUSTOM ITEM MODAL
      ══════════════════════════════════════════════ */}
      {showCustomItemModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={() => setShowCustomItemModal(false)}
        >
          <div 
            className="w-full max-w-md rounded-3xl p-6 shadow-2xl animate-scale-up bg-slate-900 border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/5 mb-4">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <PlusCircle className="text-emerald-400" size={20} />
                Add Custom Item
              </h3>
              <button 
                onClick={() => setShowCustomItemModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={addCustomItem} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1.5">Item Name</label>
                <input
                  type="text"
                  placeholder="e.g. Custom Service"
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  className="w-full rounded-xl border border-white/8 bg-white/5 px-4 py-3 text-sm font-semibold text-white outline-none focus:border-emerald-500/40"
                  required
                />
              </div>
              
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1.5">Unit Price (KES)</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={customItemPrice}
                  onChange={(e) => setCustomItemPrice(e.target.value)}
                  className="w-full rounded-xl border border-white/8 bg-white/5 px-4 py-3 text-sm font-semibold text-white outline-none focus:border-emerald-500/40"
                  min="1"
                  required
                />
              </div>
              
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black py-3.5 text-xs font-black uppercase tracking-wider transition-all duration-150"
              >
                Add to Cart
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          PARK / HOLD CART MODAL
      ══════════════════════════════════════════════ */}
      {showParkModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={() => setShowParkModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl p-6 shadow-2xl animate-scale-up bg-slate-900 border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/5 mb-4">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <PauseCircle className="text-amber-400" size={20} />
                Hold Cart
              </h3>
              <button
                onClick={() => setShowParkModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Place this order ({cartCount} {cartCount === 1 ? "item" : "items"} · KES {cartTotal.toLocaleString()}) on hold so you can ring up the next customer.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleParkCart();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  Order Label / Customer Note
                </label>
                <input
                  type="text"
                  placeholder="e.g. Customer #1, Table 4, Red cap"
                  value={parkLabel}
                  onChange={(e) => setParkLabel(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white outline-none focus:border-amber-400/50"
                  autoFocus
                />
              </div>

              {/* Quick Preset Labels */}
              <div className="flex flex-wrap gap-2 pt-1">
                {[`Customer #${parkedCarts.length + 1}`, "Table 1", "Counter", "Aisle Grab"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setParkLabel(preset)}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5 transition"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="flex gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setShowParkModal(false)}
                  className="flex-1 py-3 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 text-xs font-bold uppercase tracking-wider transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase tracking-wider transition active:scale-95 shadow-lg shadow-amber-500/20"
                >
                  Hold Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          PARKED / HELD CARTS LIST MODAL
      ══════════════════════════════════════════════ */}
      {showParkedListModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={() => setShowParkedListModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl p-6 shadow-2xl animate-scale-up bg-slate-900 border border-white/10 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/5 mb-4 flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-400">
                  <Layers size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Orders On Hold</h3>
                  <span className="text-xs text-slate-400">
                    {parkedCarts.length} {parkedCarts.length === 1 ? "order" : "orders"} waiting to be resumed
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowParkedListModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-white/10">
              {parkedCarts.length === 0 ? (
                <div className="py-12 text-center text-slate-500">
                  <Layers size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-bold">No orders on hold</p>
                  <p className="text-xs mt-1">When you hold a cart, it will appear here.</p>
                </div>
              ) : (
                parkedCarts.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-white/10 transition-all flex flex-col gap-3 group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-white">{entry.label}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                            {entry.cartCount} {entry.cartCount === 1 ? "item" : "items"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1">
                          <Clock size={12} />
                          <span>Held at {entry.timeStr}</span>
                          {entry.phone && <span>· Customer: {entry.phone}</span>}
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-base font-black text-emerald-400 tabular-nums">
                          KES {Number(entry.cartTotal).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Items preview snippet */}
                    <div className="text-xs text-slate-400 truncate bg-black/30 px-3 py-1.5 rounded-lg border border-white/5">
                      {entry.cart.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={(e) => handleDiscardParkedCart(entry.id, entry.label, e)}
                        className="text-xs font-bold text-red-400/80 hover:text-red-400 hover:bg-red-500/10 px-3 py-1.5 rounded-lg transition flex items-center gap-1"
                      >
                        <Trash2 size={13} /> Discard
                      </button>

                      <button
                        onClick={() => handleResumeParkedCart(entry)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black uppercase tracking-wider transition active:scale-95 shadow-md shadow-emerald-500/20"
                      >
                        <PlayCircle size={15} /> Resume Order
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════
          PAYMENT MODAL
      ══════════════════════════════════════════════ */}
      {showPaymentModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center animate-fade-in"
          style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(16px)" }}
          onClick={(e) => e.target === e.currentTarget && setShowPaymentModal(false)}
        >
          <div className="w-full sm:max-w-lg rounded-t-[2.5rem] sm:rounded-[2.5rem] overflow-hidden shadow-2xl animate-slide-up"
            style={{ background: "linear-gradient(160deg,#0d1a14 0%,#080d0b 100%)", border: "1px solid rgba(255,255,255,0.07)" }}>

            <div className="flex justify-center pt-3 pb-1 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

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

            <div className="mx-7 mt-5 rounded-2xl px-5 py-4 flex items-center justify-between"
              style={{ background: "linear-gradient(135deg,rgba(16,185,129,0.12),rgba(16,185,129,0.04))", border: "1px solid rgba(16,185,129,0.18)" }}>
              <div>
                <p className="text-[10px] font-bold text-emerald-500/70 uppercase tracking-widest">Amount Due</p>
                <p className="text-4xl font-black text-white mt-0.5 tabular-nums">
                  <span className="text-lg font-bold text-emerald-500/60 mr-1">KES</span>
                  {cartTotal.toLocaleString()}
                </p>
                {discountAmount > 0 && (
                  <p className="text-[10px] text-emerald-400/80 font-semibold mt-1">
                    (Saved KES {discountAmount.toLocaleString()} discount)
                  </p>
                )}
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

            <div className="grid grid-cols-3 gap-2 px-5 sm:px-7 mt-5">
              {[
                { id: "cash", label: "Cash", Icon: Wallet,
                  active: "bg-white text-black shadow-xl",
                  inactive: "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5" },
                { id: "mpesa", label: "M-Pesa", Icon: Phone,
                  active: "bg-emerald-500 text-black shadow-xl shadow-emerald-500/25",
                  inactive: "bg-emerald-500/8 text-emerald-400 hover:bg-emerald-500/15 border border-emerald-500/20" },
                { id: "split", label: "Split", Icon: Split,
                  active: "bg-cyan-400 text-black shadow-xl shadow-cyan-400/25",
                  inactive: "bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/15 border border-cyan-500/20" },
              ].map(({ id, label, Icon, active, inactive }) => (
                <button key={id} type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`flex items-center justify-center gap-1.5 sm:gap-2 py-3 rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider transition-all duration-200 ${paymentMethod === id ? active : inactive}`}>
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>

            {paymentMethod === "cash" && (
              <div className="px-7 pt-4 pb-7 space-y-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Quick Cash Tender</p>
                  <div className="flex flex-wrap gap-2">
                    {getQuickCashOptions().map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setTenderedAmount(String(opt))}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold font-mono transition-all border ${
                          tendered === opt
                            ? "bg-emerald-500 text-black border-emerald-500"
                            : "bg-white/5 text-slate-300 border-white/5 hover:bg-white/10"
                        }`}
                      >
                        KES {opt.toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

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

            {paymentMethod === "split" && (
              <form onSubmit={handleSplitSubmit} className="px-5 sm:px-7 pt-4 pb-7 space-y-3.5">
                {/* Visual split balance indicator */}
                <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-2xl bg-white/[0.03] border border-white/5">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <Wallet size={12} className="text-white" /> Cash Portion
                    </span>
                    <p className="text-lg font-black text-white tabular-nums">
                      <span className="text-xs text-slate-500 mr-1">KES</span>
                      {validSplitCash.toLocaleString()}
                    </p>
                  </div>
                  <div className="space-y-0.5 text-right">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center justify-end gap-1">
                      <Phone size={12} className="text-emerald-400" /> M-Pesa STK
                    </span>
                    <p className="text-lg font-black text-emerald-400 tabular-nums">
                      <span className="text-xs text-emerald-500/70 mr-1">KES</span>
                      {splitMpesaAmount.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Step 1: Cash Amount */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      1. Cash Amount Collected
                    </label>
                    {validSplitCash >= cartTotal && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("cash")}
                        className="text-[10px] text-amber-400 font-bold underline"
                      >
                        Covers full total (Switch to Cash)
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-bold">KES</span>
                    <input
                      type="number"
                      value={splitCashAmount}
                      onChange={(e) => setSplitCashAmount(e.target.value)}
                      placeholder="e.g. 500"
                      max={cartTotal}
                      min="0"
                      className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-3.5 pl-14 text-lg font-black text-white outline-none transition focus:border-cyan-400/40 focus:bg-white/8 placeholder-slate-700"
                      required
                    />
                  </div>

                  {/* Quick Preset Cash Chips */}
                  {getQuickSplitCashOptions().length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {getQuickSplitCashOptions().map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSplitCashAmount(String(opt))}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono transition-all border ${
                            numSplitCash === opt
                              ? "bg-cyan-400 text-black border-cyan-400"
                              : "bg-white/5 text-slate-300 border-white/5 hover:bg-white/10"
                          }`}
                        >
                          KES {opt.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Optional: Cash Tendered & Change */}
                {validSplitCash > 0 && (
                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Cash Tendered Note (Optional)
                      </span>
                      {splitChangeDue > 0 && (
                        <span className="text-xs font-black text-emerald-400">
                          Change: KES {splitChangeDue.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs font-bold">KES</span>
                      <input
                        type="number"
                        value={splitTenderedAmount}
                        onChange={(e) => setSplitTenderedAmount(e.target.value)}
                        placeholder={`e.g. ${validSplitCash} (exact cash)`}
                        min={validSplitCash}
                        className="w-full rounded-xl border border-white/5 bg-white/5 px-3 py-2 pl-11 text-xs font-bold text-white outline-none focus:border-white/20 placeholder-slate-600"
                      />
                    </div>
                  </div>
                )}

                {/* Step 2: Customer Phone for M-Pesa remainder */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                    2. Customer M-Pesa Number (for KES {splitMpesaAmount.toLocaleString()})
                  </label>
                  <div className="relative">
                    <Phone size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0712 345 678"
                      className="w-full rounded-2xl border border-white/8 bg-white/5 px-4 py-3.5 pl-11 text-base font-bold text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/8 placeholder-slate-700"
                      required
                    />
                  </div>
                </div>

                {paymentFeedbackText && (
                  <div className={`px-4 py-3 rounded-2xl text-xs font-medium border border-white/5 bg-white/5 ${paymentFeedbackClasses}`}>
                    {paymentFeedbackText}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    loading ||
                    !hasPaymentConfig ||
                    cartTotal === 0 ||
                    validSplitCash <= 0 ||
                    splitMpesaAmount <= 0
                  }
                  className="w-full rounded-2xl bg-cyan-400 hover:bg-cyan-300 py-4 text-sm font-black uppercase tracking-widest text-black transition-all duration-200 active:scale-95 disabled:opacity-30 disabled:grayscale flex items-center justify-center gap-2 shadow-lg shadow-cyan-400/20"
                >
                  {loading ? (
                    "Sending M-Pesa Prompt…"
                  ) : (
                    <>
                      <Zap size={17} /> Request M-Pesa (KES {splitMpesaAmount.toLocaleString()})
                    </>
                  )}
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
          BARCODE SCANNER MODAL
      ══════════════════════════════════════════════ */}
      <BarcodeScanner
        isOpen={showScanner}
        onClose={() => setShowScanner(false)}
        onScan={handleBarcodeScan}
        inventory={inventory}
      />

      {/* ══════════════════════════════════════════════
          MAIN POS LAYOUT (FULL SCREEN ORDER PANEL)
      ══════════════════════════════════════════════ */}
      <div className="flex flex-col h-[calc(100dvh-12rem)] md:h-[calc(100vh-11rem)] gap-4 select-none min-h-0 w-full overflow-hidden">
        
        {/* Top Header */}
        <div className="flex items-center justify-between px-1 flex-shrink-0 gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-shrink">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
              <Barcode size={18} className="text-emerald-400" />
            </div>
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider block truncate">Checkout Desk</span>
              <span className="text-[10px] font-bold text-slate-500 hidden sm:flex items-center gap-1">
                <Keyboard size={10} /> Scanner-Ready Input
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <div className="hidden md:block">
              <LiveClock />
            </div>

            {/* ── Camera Scan Button ─────────────────────────────── */}
            <button
              onClick={() => setShowScanner(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-200 active:scale-95"
              style={{
                background: "linear-gradient(135deg,rgba(16,185,129,0.15),rgba(16,185,129,0.06))",
                border: "1px solid rgba(16,185,129,0.25)",
                color: "#34d399",
              }}
              title="Open camera barcode scanner"
            >
              <ScanLine size={14} />
              <span className="hidden sm:inline">Scan</span>
            </button>

            {/* ── Hold / Park Cart Button ─────────────────────────── */}
            {cart.length > 0 && (
              <button
                onClick={() => {
                  setParkLabel(`Customer #${parkedCarts.length + 1}`);
                  setShowParkModal(true);
                }}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 active:scale-95 bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20"
                title="Put current cart on hold to serve next customer"
              >
                <PauseCircle size={14} />
                <span className="hidden sm:inline">Hold Cart</span>
              </button>
            )}

            {/* ── View Parked Carts Button ────────────────────────── */}
            {parkedCarts.length > 0 && (
              <button
                onClick={() => setShowParkedListModal(true)}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 active:scale-95 bg-blue-500/15 border border-blue-500/40 text-blue-400 hover:bg-blue-500/25 animate-pulse"
                title="View parked orders on hold"
              >
                <Layers size={14} />
                <span className="hidden sm:inline">On Hold ({parkedCarts.length})</span>
                <span className="sm:hidden font-bold">({parkedCarts.length})</span>
              </button>
            )}

            {cart.length > 0 && (
              <button 
                onClick={clearCart}
                className="text-[11px] font-bold text-slate-500 hover:text-red-400 transition-colors uppercase tracking-wider px-1.5 py-1"
                title="Clear current cart"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Global Smart Search & Google-like Suggestions */}
        <div className="relative z-20 flex-shrink-0 mt-1 md:mt-0">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setShowDropdown(true);
              }}
              onFocus={() => setShowDropdown(true)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Scan barcode SKU or search product name..."
              className="w-full bg-white/5 border border-white/5 rounded-2xl px-5 py-4 pl-12 pr-24 text-base font-bold text-white placeholder-slate-500 outline-none focus:border-emerald-500/50 focus:bg-white/10 transition shadow-inner"
            />
            {/* Right side actions inside the search bar */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="text-slate-500 hover:text-white transition-colors p-1"
                >
                  <X size={16} />
                </button>
              )}
              {/* Camera scan trigger – always visible in search bar */}
              <button
                onClick={() => setShowScanner(true)}
                title="Open barcode scanner"
                className="flex items-center justify-center w-8 h-8 rounded-xl transition-all duration-200 active:scale-90"
                style={{
                  background: "rgba(16,185,129,0.12)",
                  border: "1px solid rgba(16,185,129,0.25)",
                }}
              >
                <ScanLine size={15} className="text-emerald-400" />
              </button>
            </div>
          </div>

          {/* Google Search Style Instant suggestions */}
          {showDropdown && suggestions.length > 0 && (
            <div 
              ref={dropdownRef}
              className="absolute left-0 right-0 top-full mt-2 bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto"
            >
              {suggestions.map((item, idx) => {
                const outOfStock = Number(item.quantity) === 0;
                const onSale = isOnActiveSale(item);
                const salePrice = onSale ? getEffectiveUnitCost(item) : null;
                return (
                  <button
                    key={item.id}
                    onClick={() => selectSuggestion(item)}
                    disabled={outOfStock}
                    className={`w-full flex items-center justify-between px-5 py-3.5 text-left border-b border-white/5 transition-colors ${
                      idx === activeSuggestionIdx ? "bg-emerald-500/10 text-emerald-400 font-bold" : "text-slate-300 hover:bg-white/5"
                    } ${outOfStock ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold truncate">{item.name}</p>
                        {onSale && (
                          <span className="shrink-0 text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 animate-pulse">
                            SALE
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        SKU: {item.sku || "N/A"} · {item.category || "General"}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0 pl-4">
                      {onSale ? (
                        <div>
                          <p className="text-sm font-black text-emerald-400">KES {Number(salePrice).toLocaleString()}</p>
                          <p className="text-[10px] text-slate-500 line-through">KES {Number(item.unitCost).toLocaleString()}</p>
                        </div>
                      ) : (
                        <p className="text-sm font-black text-white">KES {Number(item.unitCost).toLocaleString()}</p>
                      )}
                      <p className={`text-[10px] font-bold ${outOfStock ? "text-red-400" : "text-slate-500"}`}>
                        {outOfStock ? "Out of stock" : `${item.quantity} units left`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Full Screen Order Panel / Cart view */}
        <div 
          className="flex-1 flex flex-col md:flex-row gap-0 md:gap-5 min-h-0 relative"
        >
          {/* Middle Section: Order Items List */}
          <div 
            className="flex-1 flex flex-col min-h-0 bg-white/[0.016] md:rounded-[2rem] shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)] md:shadow-none pb-32 md:pb-0 z-0 overflow-hidden"
            style={{ border: "1px solid rgba(255,255,255,0.05)", borderBottom: "none" }}
          >
            <div className="px-4 sm:px-5 py-3 border-b border-white/5 flex items-center justify-between flex-shrink-0 bg-white/[0.01]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-white uppercase tracking-wider">Cart Items</span>
                <span className="text-xs font-black text-slate-400 bg-white/5 px-2.5 py-0.5 rounded-full">
                  {cartCount} {cartCount === 1 ? "Item" : "Items"}
                </span>
              </div>

              {/* Mobile-friendly quick action on the cart header */}
              {cart.length > 0 && (
                <div className="flex items-center gap-2 sm:hidden">
                  <button
                    onClick={() => {
                      setParkLabel(`Customer #${parkedCarts.length + 1}`);
                      setShowParkModal(true);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/25 active:scale-95 transition"
                  >
                    <PauseCircle size={12} />
                    <span>Hold</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 sm:p-4 space-y-1 scrollbar-thin scrollbar-thumb-white/10">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-500 text-center px-6 pb-20">
                  <div className="w-16 h-16 rounded-full bg-white/[0.02] flex items-center justify-center text-slate-400 opacity-50">
                    <ShoppingCart size={32} />
                  </div>
                  <div>
                    <p className="text-base font-bold text-slate-400">Order list is empty</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-[250px] mx-auto leading-relaxed">
                      Scan a barcode or use the search bar above to add products.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-col px-2">
                    {cart.map((item, idx) => (
                      <div 
                        key={item.id}
                        className="flex flex-col py-3.5 border-b border-dashed border-white/10 w-full min-w-0"
                      >
                        <div className="flex items-start justify-between gap-3 w-full min-w-0">
                          <div className="flex-1 min-w-0 pr-2">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="text-sm md:text-base font-black text-white truncate max-w-full tracking-tight">{item.name}</p>
                              {item.onSale && (
                                <span className="shrink-0 text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                  SALE
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 font-medium truncate">
                              SKU: {item.sku} 
                              {item.onSale && item.originalUnitCost ? (
                                <> <span className="mx-1.5 opacity-30">•</span> <span className="line-through">KES {Number(item.originalUnitCost).toLocaleString()}</span> → <span className="text-emerald-400 font-bold">KES {Number(item.unitCost).toLocaleString()}</span></>
                              ) : (
                                <> <span className="mx-1.5 opacity-30">•</span> KES {Number(item.unitCost).toLocaleString()} / unit</>
                              )}
                            </p>
                          </div>
                          
                          {/* Line Total */}
                          <div className="text-right shrink-0">
                            <span className="text-sm sm:text-base font-black text-white tabular-nums tracking-tight">
                              KES {(item.quantity * Number(item.unitCost)).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center justify-between mt-3">
                          <div className="flex items-center bg-black/40 rounded-full md:rounded-xl border border-white/5 p-1 shadow-inner">
                            <button onClick={() => updateQty(item.id, -1)} className="w-8 h-8 flex items-center justify-center rounded-full md:rounded-lg text-white hover:bg-white/10 transition-colors active:scale-95">
                              <Minus size={15} strokeWidth={2.5} />
                            </button>
                            <span className="w-8 text-center text-sm font-black text-white tabular-nums">{item.quantity}</span>
                            <button onClick={() => updateQty(item.id, 1)} className="w-8 h-8 flex items-center justify-center rounded-full md:rounded-lg text-white hover:bg-white/10 transition-colors active:scale-95">
                              <Plus size={15} strokeWidth={2.5} />
                            </button>
                          </div>

                          <button onClick={() => updateQty(item.id, -item.quantity)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-red-400 hover:bg-red-500/20 transition-colors active:scale-95 text-[10px] font-bold uppercase tracking-widest">
                            <Trash2 size={13} /> Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="px-2 pt-4 pb-8">
                    <button
                      type="button"
                      onClick={() => setShowCustomItemModal(true)}
                      className="w-full py-4 rounded-[1.25rem] border-2 border-dashed border-white/15 bg-white/5 text-emerald-400 font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-colors hover:bg-white/10 active:scale-[0.98]"
                    >
                      <PlusCircle size={18} /> Add Custom Item
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Bottom Section: Sticky Checkout Footer */}
          <div 
            className="absolute md:relative bottom-0 left-0 right-0 w-full md:w-[360px] flex-shrink-0 flex flex-col justify-between p-5 md:p-6 space-y-4 z-20 shadow-[0_-20px_40px_-15px_rgba(0,0,0,0.5)] md:shadow-none bg-black/60 md:bg-white/[0.02] border-t md:border border-white/10 md:rounded-[2rem]"
            style={{ backdropFilter: "blur(20px)" }}
          >
            {/* Quick Mobile Handle */}
            <div className="flex justify-center md:hidden mb-[-8px]">
              <div className="w-12 h-1.5 rounded-full bg-white/10"></div>
            </div>

            {/* Discount Entry - Hidden on Mobile */}
            <div className="hidden md:block">
              {cart.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <Percent size={12} className="text-emerald-400" /> Apply Discount
                    </span>
                    <div className="flex gap-1 bg-white/5 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => setDiscountType("percent")}
                        className={`px-2.5 py-0.5 text-[10px] font-bold rounded ${discountType === "percent" ? "bg-emerald-500 text-black" : "text-slate-400"}`}
                      >
                        %
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscountType("amount")}
                        className={`px-2.5 py-0.5 text-[10px] font-bold rounded ${discountType === "amount" ? "bg-emerald-500 text-black" : "text-slate-400"}`}
                      >
                        KES
                      </button>
                    </div>
                  </div>
                  
                  <div className="relative">
                    <input
                      type="number"
                      placeholder={discountType === "percent" ? "e.g. 10" : "e.g. 150"}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="w-full bg-white/5 border border-white/5 rounded-xl px-3 py-2.5 text-xs font-semibold text-white outline-none focus:border-emerald-500/30"
                      min="0"
                    />
                    {discountValue && (
                      <button 
                        onClick={() => setDiscountValue("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Totals Summary (Desktop detailed view) */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between text-sm text-slate-400 font-semibold">
                  <span>Subtotal</span>
                  <span className="tabular-nums">KES {cartSubtotal.toLocaleString()}</span>
                </div>
                {saleSavings > 0 && (
                  <div className="flex justify-between text-sm text-emerald-400 font-semibold">
                    <span className="flex items-center gap-1"><span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/25">PROMO</span> Savings</span>
                    <span className="tabular-nums">- KES {saleSavings.toLocaleString()}</span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div className="flex justify-between text-sm text-emerald-400 font-semibold">
                    <span>Manual Discount</span>
                    <span className="tabular-nums">- KES {discountAmount.toLocaleString()}</span>
                  </div>
                )}
                {(discountAmount > 0 || saleSavings > 0) && (
                  <div className="flex justify-between text-xs text-slate-600 font-bold">
                    <span>Total Savings</span>
                    <span className="tabular-nums text-emerald-500/80">- KES {(discountAmount + saleSavings).toLocaleString()}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile-Optimized Clean Total */}
            <div className="md:border-t md:border-white/10 md:pt-4 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Total Amount</span>
                <span className="text-xs font-bold text-slate-500">{cartCount} {cartCount === 1 ? 'Item' : 'Items'}</span>
              </div>
              <div className="text-right">
                <span className="text-sm font-bold text-slate-400 mr-1.5">KES</span>
                <span className="text-3xl md:text-4xl font-black text-white tabular-nums tracking-tighter">
                  {cartTotal.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <button
              onClick={() => setShowPaymentModal(true)}
              disabled={cart.length === 0}
              className="w-full rounded-[1.25rem] py-4.5 text-sm md:text-base font-black uppercase tracking-widest transition-all duration-200 active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
              style={{
                background: cart.length > 0
                  ? "linear-gradient(135deg,#10b981,#059669)"
                  : "rgba(255,255,255,0.05)",
                color: cart.length > 0 ? "#000" : "#64748b",
              }}
            >
              <CheckCircle2 size={18} strokeWidth={2.5} />
              Process Order
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
