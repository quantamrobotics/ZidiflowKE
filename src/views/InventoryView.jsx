/* eslint-disable no-unused-vars */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  FileSpreadsheet,
  Filter,
  Hash,
  Layers,
  Loader2,
  Package,
  PackageCheck,
  PackageX,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Tag,
  Trash2,
  TrendingDown,
  Upload,
  X,
  XCircle,
  ScanLine,
} from "lucide-react";
import { loadFirebaseClient } from "../firebaseClient";
import BarcodeScanner from "../components/BarcodeScanner";

// ─── Constants ────────────────────────────────────────────────────────────────
const DEFAULT_LOW_STOCK_THRESHOLD = 10;

const EXPECTED_COLUMNS = {
  sku: ["sku", "id", "item id", "item_id", "product id", "product_id", "code", "barcode"],
  name: ["name", "item", "item name", "item_name", "product", "product name", "description", "title"],
  category: ["category", "cat", "type", "group", "department"],
  quantity: ["quantity", "qty", "stock", "units", "on hand", "on_hand", "count", "amount"],
  unitCost: ["unit cost", "unit_cost", "cost", "price", "unit price", "unit_price", "buying price", "purchase price"],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function detectColumn(headers, aliases) {
  for (const alias of aliases) {
    const found = headers.find((h) => h.toLowerCase().trim() === alias.toLowerCase());
    if (found) return found;
  }
  return null;
}

function getStockStatus(item) {
  const q = Number(item.quantity) || 0;
  const threshold = item.lowStockThreshold !== undefined ? Number(item.lowStockThreshold) : DEFAULT_LOW_STOCK_THRESHOLD;
  
  if (q <= 0) return "out";
  if (q <= threshold) return "low";
  return "in";
}

function formatKES(value) {
  const n = Number(value) || 0;
  return new Intl.NumberFormat("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

function isItemOnSale(item) {
  if (!item || !item.salePrice) return false;
  const now = new Date();
  if (item.saleStart && new Date(item.saleStart) > now) return false;
  if (item.saleEnd && new Date(item.saleEnd) < now) return false;
  return true;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-KE").format(Number(value) || 0);
}

function normalizeSku(value) {
  return String(value || "").trim().toLowerCase();
}

function skuIndexId(skuKey) {
  return `sku_${encodeURIComponent(skuKey)}`;
}

function duplicateSkuError(sku) {
  return `An item with SKU/barcode "${sku}" already exists.`;
}

function isDuplicateSkuError(error) {
  return error?.message?.startsWith("An item with SKU/barcode");
}

function StatusBadge({ status }) {
  if (status === "out") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-red-400">
        <PackageX size={10} /> Out of Stock
      </span>
    );
  }
  if (status === "low") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-400">
        <TrendingDown size={10} /> Low Stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-400">
      <PackageCheck size={10} /> In Stock
    </span>
  );
}

// ─── Column Mapper Modal ───────────────────────────────────────────────────────
function ColumnMapperModal({ headers, initialMap, onConfirm, onCancel }) {
  const [map, setMap] = useState(initialMap);

  const fields = [
    { key: "sku", label: "SKU / Item ID", icon: Hash, required: false },
    { key: "name", label: "Item Name", icon: Tag, required: true },
    { key: "category", label: "Category", icon: Layers, required: false },
    { key: "quantity", label: "Quantity", icon: Archive, required: true },
    { key: "unitCost", label: "Unit Cost (KES)", icon: Package, required: true },
  ];

  const isValid = fields.filter((f) => f.required).every((f) => map[f.key]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-lg rounded-[2rem] border border-white/10 bg-[#0a0f0d] shadow-2xl animate-slide-up overflow-hidden"
        style={{ maxHeight: "90vh", overflowY: "auto" }}
      >
        <div className="p-8">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
                <Filter size={20} />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Map Columns</h3>
                <p className="text-[11px] text-slate-500 font-medium">Match your spreadsheet columns to inventory fields</p>
              </div>
            </div>
            <button onClick={onCancel} className="text-slate-500 hover:text-white transition-colors">
              <X size={20} />
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {fields.map(({ key, label, icon: Icon, required }) => (
              <div key={key}>
                <label className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                  <Icon size={12} />
                  {label}
                  {required && <span className="text-red-400">*</span>}
                </label>
                <div className="relative">
                  <select
                    value={map[key] || ""}
                    onChange={(e) => setMap((prev) => ({ ...prev, [key]: e.target.value || null }))}
                    className="w-full cursor-pointer rounded-xl border border-white/5 bg-white/5 px-4 py-2.5 text-xs font-medium text-white outline-none transition focus:border-emerald-500/40 appearance-none"
                  >
                    <option value="" className="bg-slate-900">— Not mapped —</option>
                    {headers.map((h) => (
                      <option key={h} value={h} className="bg-slate-900">{h}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex gap-3">
            <button
              onClick={onCancel}
              className="flex-1 rounded-2xl border border-white/10 bg-white/5 py-3.5 text-sm font-bold text-slate-400 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(map)}
              disabled={!isValid}
              className="flex-1 rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-black transition hover:bg-emerald-400 active:scale-95 disabled:opacity-40"
            >
              Import Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Add / Edit Item Modal ─────────────────────────────────────────────────────
function ItemFormModal({ item, onSave, onCancel, saving, skuError, onSkuChange }) {
  const isEdit = Boolean(item?.id);
  const [form, setForm] = useState({
    sku: item?.sku || "",
    name: item?.name || "",
    category: item?.category || "",
    quantity: item?.quantity ?? "",
    unitCost: item?.unitCost ?? "",
    lowStockThreshold: item?.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD,
    salePrice: item?.salePrice ?? "",
    saleStart: item?.saleStart ?? "",
    saleEnd: item?.saleEnd ?? "",
  });
  const [errors, setErrors] = useState({});
  const [showSkuScanner, setShowSkuScanner] = useState(false);

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: "" }));
    if (field === "sku") onSkuChange();
  };

  /* Called by BarcodeScanner when a barcode is scanned in Add-Item mode */
  const handleSkuScan = (rawText) => {
    update("sku", rawText.trim());
    // autoClose handles closing the modal
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Item name is required.";
    if (form.quantity === "" || isNaN(Number(form.quantity))) e.quantity = "Enter a valid quantity.";
    if (form.unitCost === "" || isNaN(Number(form.unitCost))) e.unitCost = "Enter a valid unit cost.";
    if (form.lowStockThreshold === "" || isNaN(Number(form.lowStockThreshold)) || Number(form.lowStockThreshold) < 0) {
      e.lowStockThreshold = "Enter a valid threshold.";
    }
    
    if (form.salePrice !== "") {
      const sp = Number(form.salePrice);
      if (isNaN(sp) || sp <= 0) {
        e.salePrice = "Enter a valid sale price.";
      } else if (sp >= Number(form.unitCost)) {
        e.salePrice = "Sale price must be less than regular unit cost.";
      }
    }
    
    if (form.saleStart && form.saleEnd) {
      if (new Date(form.saleStart) >= new Date(form.saleEnd)) {
        e.saleEnd = "End date/time must be after start date/time.";
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSave({
      ...form,
      quantity: Number(form.quantity),
      unitCost: Number(form.unitCost),
      lowStockThreshold: Number(form.lowStockThreshold),
      salePrice: form.salePrice !== "" ? Number(form.salePrice) : null,
      saleStart: form.saleStart || null,
      saleEnd: form.saleEnd || null,
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-lg max-h-[90vh] flex flex-col rounded-[2rem] border border-white/10 overflow-hidden shadow-2xl animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/5 bg-white/[0.02] px-8 py-5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
              {isEdit ? <Edit3 size={20} /> : <Plus size={20} />}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">{isEdit ? "Edit Item" : "Add Item"}</h3>
              <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-500/70">
                {isEdit ? `SKU: ${item?.sku || "New"}` : "New Product"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white/5 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* ── SKU Barcode Scanner (auto-close mode) ─────────────────────── */}
        <BarcodeScanner
          isOpen={showSkuScanner}
          onClose={() => setShowSkuScanner(false)}
          onScan={handleSkuScan}
          autoClose
        />

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-8 space-y-6 overflow-y-auto flex-1 scrollbar-thin">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                <Hash size={10} /> SKU / ID
              </label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                  <Hash size={16} />
                </div>
                <input
                  type="text"
                  value={form.sku}
                  onChange={(e) => update("sku", e.target.value)}
                  placeholder="e.g. PRD-001"
                  className={`w-full rounded-2xl border bg-white/5 px-4 py-3.5 pl-12 pr-12 text-sm font-medium text-white outline-none transition focus:bg-white/[0.07] ${
                    skuError ? "border-red-500/40 focus:border-red-500/60" : "border-white/5 focus:border-emerald-500/40"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowSkuScanner(true)}
                  title="Scan barcode to fill SKU"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg transition-all active:scale-90"
                  style={{
                    background: "rgba(16,185,129,0.12)",
                    border: "1px solid rgba(16,185,129,0.22)",
                  }}
                >
                  <ScanLine size={14} className="text-emerald-400" />
                </button>
              </div>
              {skuError && <p className="px-1 mt-1 text-[11px] text-red-400">{skuError}</p>}
            </div>

            <div className="space-y-2">
              <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                <Layers size={10} /> Category
              </label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                  <Layers size={16} />
                </div>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => update("category", e.target.value)}
                  placeholder="e.g. Furniture"
                  className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
              <Tag size={10} /> Item Name <span className="text-red-400">*</span>
            </label>
            <div className="relative group">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                <Tag size={16} />
              </div>
              <input
                type="text"
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                placeholder="e.g. Office Chair"
                required
                className={`w-full rounded-2xl border bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:bg-white/[0.07] ${
                  errors.name ? "border-red-500/40 focus:border-red-500/60" : "border-white/5 focus:border-emerald-500/40"
                }`}
              />
            </div>
            {errors.name && <p className="px-1 mt-1 text-[11px] text-red-400">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                <Archive size={10} /> Qty <span className="text-red-400">*</span>
              </label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                  <Archive size={16} />
                </div>
                <input
                  type="number"
                  value={form.quantity}
                  onChange={(e) => update("quantity", e.target.value)}
                  placeholder="e.g. 50"
                  min="0"
                  required
                  className={`w-full rounded-2xl border bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:bg-white/[0.07] ${
                    errors.quantity ? "border-red-500/40 focus:border-red-500/60" : "border-white/5 focus:border-emerald-500/40"
                  }`}
                />
              </div>
              {errors.quantity && <p className="px-1 mt-1 text-[11px] text-red-400">{errors.quantity}</p>}
            </div>

            <div className="space-y-2">
              <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                <AlertTriangle size={10} /> Low Stock At <span className="text-red-400">*</span>
              </label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                  <AlertTriangle size={16} />
                </div>
                <input
                  type="number"
                  value={form.lowStockThreshold}
                  onChange={(e) => update("lowStockThreshold", e.target.value)}
                  placeholder="e.g. 10"
                  min="0"
                  required
                  className={`w-full rounded-2xl border bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:bg-white/[0.07] ${
                    errors.lowStockThreshold ? "border-red-500/40 focus:border-red-500/60" : "border-white/5 focus:border-emerald-500/40"
                  }`}
                />
              </div>
              {errors.lowStockThreshold && <p className="px-1 mt-1 text-[11px] text-red-400">{errors.lowStockThreshold}</p>}
            </div>

            <div className="space-y-2">
              <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                <Package size={10} /> Price (KES) <span className="text-red-400">*</span>
              </label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                  <Package size={16} />
                </div>
                <input
                  type="number"
                  value={form.unitCost}
                  onChange={(e) => update("unitCost", e.target.value)}
                  placeholder="e.g. 4500"
                  min="0"
                  step="0.01"
                  required
                  className={`w-full rounded-2xl border bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:bg-white/[0.07] ${
                    errors.unitCost ? "border-red-500/40 focus:border-red-500/60" : "border-white/5 focus:border-emerald-500/40"
                  }`}
                />
              </div>
              {errors.unitCost && <p className="px-1 mt-1 text-[11px] text-red-400">{errors.unitCost}</p>}
            </div>
          </div>

          {/* Sale Offer Promotions Area */}
          <div className="border-t border-white/5 pt-5 space-y-4">
            <h4 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
              <TrendingDown size={14} /> Sale Promotion (Optional)
            </h4>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Sale Price (KES)
                </label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                    <TrendingDown size={16} />
                  </div>
                  <input
                    type="number"
                    value={form.salePrice}
                    onChange={(e) => update("salePrice", e.target.value)}
                    placeholder="e.g. 4000"
                    min="0"
                    step="0.01"
                    className={`w-full rounded-2xl border bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:bg-white/[0.07] ${
                      errors.salePrice ? "border-red-500/40 focus:border-red-500/60" : "border-white/5 focus:border-emerald-500/40"
                    }`}
                  />
                </div>
                {errors.salePrice && <p className="px-1 mt-1 text-[11px] text-red-400">{errors.salePrice}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    Promo Starts At
                  </label>
                  <input
                    type="datetime-local"
                    value={form.saleStart}
                    onChange={(e) => update("saleStart", e.target.value)}
                    className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-xs font-medium text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    Promo Ends At
                  </label>
                  <input
                    type="datetime-local"
                    value={form.saleEnd}
                    onChange={(e) => update("saleEnd", e.target.value)}
                    className={`w-full rounded-2xl border bg-white/5 px-4 py-3.5 text-xs font-medium text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07] ${
                      errors.saleEnd ? "border-red-500/40" : "border-white/5 focus:border-emerald-500/40"
                    }`}
                  />
                  {errors.saleEnd && <p className="px-1 mt-1 text-[11px] text-red-400">{errors.saleEnd}</p>}
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-white/5 flex-shrink-0">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 rounded-2xl border border-white/10 bg-white/5 py-4 text-sm font-bold text-slate-400 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-4 text-sm font-bold text-black transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? "Saving..." : isEdit ? "Save Changes" : "Add Item"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Delete Confirm Modal ──────────────────────────────────────────────────────
function DeleteConfirmModal({ item, onConfirm, onCancel, deleting }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-[2rem] border border-red-500/20 bg-[#0a0f0d] shadow-2xl animate-slide-up p-8 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[1.2rem] bg-red-500/10 text-red-400">
          <Trash2 size={28} />
        </div>
        <h3 className="text-lg font-black text-white">Delete Item?</h3>
        <p className="mt-2 text-sm text-slate-400">
          <span className="font-bold text-white">{item.name}</span> will be permanently removed from inventory.
        </p>
        <div className="mt-8 flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-2xl border border-white/10 bg-white/5 py-3.5 text-sm font-bold text-slate-400 transition hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-red-500 py-3.5 text-sm font-bold text-white transition hover:bg-red-400 active:scale-95 disabled:opacity-50"
          >
            {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Clear All Confirm Modal ───────────────────────────────────────────────────
function ClearAllModal({ count, onConfirm, onCancel, clearing }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-[2rem] border border-red-500/20 bg-[#0a0f0d] shadow-2xl animate-slide-up p-8 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[1.2rem] bg-red-500/10 text-red-400">
          <XCircle size={28} />
        </div>
        <h3 className="text-lg font-black text-white">Clear All Inventory?</h3>
        <p className="mt-2 text-sm text-slate-400">
          This will permanently delete all <span className="font-bold text-white">{count} items</span> from your inventory. This action cannot be undone.
        </p>
        <div className="mt-8 flex gap-3">
          <button onClick={onCancel} className="flex-1 rounded-2xl border border-white/10 bg-white/5 py-3.5 text-sm font-bold text-slate-400 transition hover:bg-white/10">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={clearing}
            className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-red-500 py-3.5 text-sm font-bold text-white transition hover:bg-red-400 active:scale-95 disabled:opacity-50"
          >
            {clearing ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
            {clearing ? "Clearing..." : "Clear All"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, colorClass, bgClass, borderClass }) {
  return (
    <div className={`relative overflow-hidden rounded-[1.5rem] border ${borderClass} ${bgClass} p-6 flex flex-col gap-3`}>
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${bgClass} ring-1 ${borderClass} ${colorClass}`}>
        <Icon size={22} />
      </div>
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{label}</p>
        <p className={`mt-1 text-2xl font-black tracking-tight ${colorClass}`}>{value}</p>
        {sub && <p className="mt-0.5 text-[11px] text-slate-500 font-medium">{sub}</p>}
      </div>
    </div>
  );
}

function InventoryLoadingState() {
  return (
    <div className="animate-slide-up space-y-6">
      <div className="rounded-[2rem] border border-white/10 bg-[#0a0f0d] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-6 w-36 rounded-full bg-white/10 animate-pulse" />
            <div className="h-3 w-56 rounded-full bg-white/[0.06] animate-pulse" />
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="h-10 w-28 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 animate-pulse" />
            <div className="h-10 w-28 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
            <div className="h-10 w-28 rounded-2xl border border-white/10 bg-white/5 animate-pulse" />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-6">
              <div className="h-11 w-11 rounded-xl bg-white/10 animate-pulse" />
              <div className="mt-4 h-3 w-20 rounded-full bg-white/[0.06] animate-pulse" />
              <div className="mt-3 h-7 w-24 rounded-full bg-white/10 animate-pulse" />
              <div className="mt-2 h-3 w-28 rounded-full bg-white/[0.05] animate-pulse" />
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <div className="h-10 w-56 rounded-2xl border border-white/10 bg-white/[0.03] animate-pulse" />
          <div className="h-10 w-52 rounded-2xl border border-white/10 bg-white/[0.03] animate-pulse" />
        </div>

        <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-white/10 bg-[#0a0f0d]">
          <div className="h-12 border-b border-white/10 bg-white/[0.02] animate-pulse" />
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-14 rounded-2xl bg-white/[0.03] animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main View ────────────────────────────────────────────────────────────────
export default function InventoryView({ activeView, user, showToast, getFirebaseClient }) {
  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [savingItem, setSavingItem] = useState(false);
  const [skuSaveError, setSkuSaveError] = useState("");
  const [deletingItem, setDeletingItem] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [importing, setImporting] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | in | low | out
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortField, setSortField] = useState("name");
  const [sortDir, setSortDir] = useState("asc");

  const [isDragging, setIsDragging] = useState(false);
  const [uploadPreview, setUploadPreview] = useState(null); // { rows, map, headers, fileName }
  const [showMapper, setShowMapper] = useState(false);
  const [mapperData, setMapperData] = useState(null);

  const [editingItem, setEditingItem] = useState(null); // item object or {} for new
  const [deletingItemData, setDeletingItemData] = useState(null);
  const [showClearAll, setShowClearAll] = useState(false);

  const fileInputRef = useRef(null);
  const dragCounterRef = useRef(0);

  // ── Firestore helpers ──────────────────────────────────────────────────────
  const getInventoryCollection = async () => {
    const { db, firestoreModule } = await getFirebaseClient();
    const uid = user?.uid;
    if (!uid) throw new Error("Not authenticated.");
    return {
      db,
      firestoreModule,
      col: firestoreModule.collection(db, "inventory", uid, "items"),
      skuIndexCol: firestoreModule.collection(db, "inventory", uid, "skuIndex"),
    };
  };

  // ── Load items from Firestore ──────────────────────────────────────────────
  useEffect(() => {
    if (activeView !== "inventory" || !user?.uid) return;

    let active = true;
    let unsubscribe = () => {};

    const listen = async () => {
      try {
        const { db, firestoreModule, col } = await getInventoryCollection();
        const q = firestoreModule.query(col, firestoreModule.orderBy("name", "asc"));
        unsubscribe = firestoreModule.onSnapshot(q, (snap) => {
          if (!active) return;
          setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          setLoadingItems(false);
        }, () => {
          if (active) setLoadingItems(false);
        });
      } catch {
        if (active) setLoadingItems(false);
      }
    };

    listen();
    return () => { active = false; unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, user?.uid]);

  // ── Parse spreadsheet file ─────────────────────────────────────────────────
  const parseFile = useCallback(async (file) => {
    if (!file) return;

    try {
      const XLSX = await import("xlsx");
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target.result;
          const wb = XLSX.read(data, { type: "binary" });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });

          if (rows.length === 0) {
            showToast("The file appears to be empty.", "error");
            return;
          }

          const headers = Object.keys(rows[0]);

          // Auto-detect column mapping
          const autoMap = {
            sku: detectColumn(headers, EXPECTED_COLUMNS.sku),
            name: detectColumn(headers, EXPECTED_COLUMNS.name),
            category: detectColumn(headers, EXPECTED_COLUMNS.category),
            quantity: detectColumn(headers, EXPECTED_COLUMNS.quantity),
            unitCost: detectColumn(headers, EXPECTED_COLUMNS.unitCost),
          };

          const needsManual = !autoMap.name || !autoMap.quantity || !autoMap.unitCost;

          if (needsManual) {
            setMapperData({ headers, rows, autoMap, fileName: file.name });
            setShowMapper(true);
          } else {
            setUploadPreview({ rows, map: autoMap, headers, fileName: file.name });
          }
        } catch {
          showToast("Unable to parse file. Please use a valid .xlsx or .csv file.", "error");
        }
      };
      reader.readAsBinaryString(file);
    } catch {
      showToast("Unable to parse file. Please use a valid .xlsx or .csv file.", "error");
    }
  }, [showToast]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) parseFile(file);
    e.target.value = "";
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    dragCounterRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) parseFile(file);
  };

  // ── Commit import to Firestore ─────────────────────────────────────────────
  const commitImport = async (rows, map) => {
    setImporting(true);
    try {
      const { db, firestoreModule, col, skuIndexCol } = await getInventoryCollection();
      const now = new Date().toISOString();

      const importedSkuKeys = new Set();
      for (const row of rows) {
        const sku = String(map.sku ? row[map.sku] ?? "" : "").trim();
        const skuKey = normalizeSku(sku);
        if (!skuKey) continue;
        if (importedSkuKeys.has(skuKey)) throw new Error(duplicateSkuError(sku));
        importedSkuKeys.add(skuKey);
      }

      const existingInventorySnapshot = { docs: [] };
      const existingSkuKeys = new Set();
      const duplicateSku = rows
        .map((row) => String(map.sku ? row[map.sku] ?? "" : "").trim())
        .find((sku) => sku && existingSkuKeys.has(normalizeSku(sku)));
      if (duplicateSku) throw new Error(duplicateSkuError(duplicateSku));

      // Transactions make each import chunk check current inventory before writing.
      const chunkSize = 200;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const importEntries = chunk.map((row) => ({
          sku: String(map.sku ? row[map.sku] ?? "" : "").trim(),
          row,
        }));
        await firestoreModule.runTransaction(db, async (transaction) => {
          const indexedEntries = importEntries.filter(({ sku }) => normalizeSku(sku));
          const indexSnapshots = await Promise.all(indexedEntries.map(({ sku }) => (
            transaction.get(firestoreModule.doc(skuIndexCol, skuIndexId(normalizeSku(sku))))
          )));
          const conflictIndex = indexSnapshots.findIndex((snapshot) => snapshot.exists());
          if (conflictIndex !== -1) {
            throw new Error(duplicateSkuError(indexedEntries[conflictIndex].sku));
          }

          importEntries.forEach(({ sku, row }) => {
            const ref = firestoreModule.doc(col);
            transaction.set(ref, {
              sku,
              skuKey: normalizeSku(sku),
              name: String(map.name ? row[map.name] ?? "" : "Unnamed").trim(),
              category: String(map.category ? row[map.category] ?? "" : "").trim(),
              quantity: Number(row[map.quantity]) || 0,
              unitCost: Number(row[map.unitCost]) || 0,
              lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
              createdAt: now,
              updatedAt: now,
            });
            if (normalizeSku(sku)) {
              const indexRef = firestoreModule.doc(skuIndexCol, skuIndexId(normalizeSku(sku)));
              transaction.set(indexRef, { itemId: ref.id, skuKey: normalizeSku(sku), createdAt: now });
            }
          });
        });
      }

      setUploadPreview(null);
      showToast(`${rows.length} items imported successfully.`, "success");
    } catch (err) {
      showToast(err.message || "Import failed. Please try again.", "error");
    } finally {
      setImporting(false);
    }
  };

  // ── Save single item (add/edit) ────────────────────────────────────────────
  const handleSaveItem = async (formData) => {
    setSavingItem(true);
    setSkuSaveError("");
    try {
      const { db, firestoreModule, col, skuIndexCol } = await getInventoryCollection();
      const now = new Date().toISOString();
      const sku = String(formData.sku || "").trim();
      const skuKey = normalizeSku(sku);
      const itemId = editingItem?.id;
      const previousSkuKey = normalizeSku(editingItem?.sku);
      
      let hasExistingDuplicate = false;
      if (skuKey) {
        const q = firestoreModule.query(col, firestoreModule.where("skuKey", "==", skuKey));
        const duplicateSnap = await firestoreModule.getDocs(q);
        hasExistingDuplicate = duplicateSnap.docs.some((doc) => doc.id !== itemId);
      }
      
      if (hasExistingDuplicate) throw new Error(duplicateSkuError(sku));

      const itemRef = itemId
        ? firestoreModule.doc(db, "inventory", user.uid, "items", itemId)
        : firestoreModule.doc(col);
      const indexRef = skuKey
        ? firestoreModule.doc(skuIndexCol, skuIndexId(skuKey))
        : null;
      const previousIndexRef = previousSkuKey && previousSkuKey !== skuKey
        ? firestoreModule.doc(skuIndexCol, skuIndexId(previousSkuKey))
        : null;

      await firestoreModule.runTransaction(db, async (transaction) => {
        const [indexSnapshot, previousIndexSnapshot] = await Promise.all([
          indexRef ? transaction.get(indexRef) : Promise.resolve(null),
          previousIndexRef ? transaction.get(previousIndexRef) : Promise.resolve(null),
        ]);
        const indexData = indexSnapshot?.exists() ? indexSnapshot.data() : null;
        if (indexData && indexData.itemId && indexData.itemId !== itemRef.id) {
          const indexedItemRef = firestoreModule.doc(db, "inventory", user.uid, "items", indexData.itemId);
          const indexedItemSnapshot = await transaction.get(indexedItemRef);
          if (indexedItemSnapshot.exists()) {
            throw new Error(duplicateSkuError(sku));
          }
        }

        if (itemId) {
          transaction.update(itemRef, { ...formData, sku, skuKey, updatedAt: now });
        } else {
          transaction.set(itemRef, { ...formData, sku, skuKey, createdAt: now, updatedAt: now });
        }
        if (indexRef) {
          transaction.set(indexRef, { itemId: itemRef.id, skuKey, createdAt: now });
        }
        if (previousIndexRef && previousIndexSnapshot?.exists() && previousIndexSnapshot.data()?.itemId === itemRef.id) {
          transaction.delete(previousIndexRef);
        }
      });

      showToast(itemId ? "Item updated successfully." : "Item added successfully.", "success");
      setEditingItem(null);
    } catch (err) {
      if (isDuplicateSkuError(err)) {
        setSkuSaveError(err.message);
        showToast("Cannot save item: this SKU/barcode already exists.", "error");
      } else {
        showToast(err.message || "Unable to save item.", "error");
      }
    } finally {
      setSavingItem(false);
    }
  };

  // ── Delete single item ─────────────────────────────────────────────────────
  const handleDeleteItem = async () => {
    if (!deletingItemData) return;
    setDeletingItem(true);
    try {
      const { db, firestoreModule, skuIndexCol } = await getInventoryCollection();
      const ref = firestoreModule.doc(db, "inventory", user.uid, "items", deletingItemData.id);
      const skuKey = normalizeSku(deletingItemData.sku);
      const indexRef = skuKey
        ? firestoreModule.doc(skuIndexCol, skuIndexId(skuKey))
        : null;

      await firestoreModule.runTransaction(db, async (transaction) => {
        const indexSnapshot = indexRef ? await transaction.get(indexRef) : null;
        transaction.delete(ref);
        if (indexRef && indexSnapshot?.data().itemId === deletingItemData.id) {
          transaction.delete(indexRef);
        }
      });
      showToast("Item deleted.", "success");
      setDeletingItemData(null);
    } catch (err) {
      showToast(err.message || "Unable to delete item.", "error");
    } finally {
      setDeletingItem(false);
    }
  };

  // ── Clear all items ────────────────────────────────────────────────────────
  const handleClearAll = async () => {
    setClearingAll(true);
    try {
      const { db, firestoreModule, col, skuIndexCol } = await getInventoryCollection();
      const [itemsSnap, skuIndexSnap] = await Promise.all([
        firestoreModule.getDocs(col),
        firestoreModule.getDocs(skuIndexCol),
      ]);
      const chunkSize = 400;
      const docs = [...itemsSnap.docs, ...skuIndexSnap.docs];
      for (let i = 0; i < docs.length; i += chunkSize) {
        const batch = firestoreModule.writeBatch(db);
        docs.slice(i, i + chunkSize).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      setShowClearAll(false);
      showToast("All inventory cleared.", "success");
    } catch (err) {
      showToast(err.message || "Unable to clear inventory.", "error");
    } finally {
      setClearingAll(false);
    }
  };

  // ── Export CSV ─────────────────────────────────────────────────────────────
  const handleExport = async () => {
    if (items.length === 0) return;

    try {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(
        items.map((item) => ({
          SKU: item.sku || "",
          Name: item.name || "",
          Category: item.category || "",
          Quantity: item.quantity ?? 0,
          "Low Stock Threshold": item.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD,
          "Unit Cost (KES)": item.unitCost ?? 0,
          "Total Value (KES)": ((item.quantity ?? 0) * (item.unitCost ?? 0)).toFixed(2),
          Status: getStockStatus(item) === "in" ? "In Stock" : getStockStatus(item) === "low" ? "Low Stock" : "Out of Stock",
          "Last Updated": item.updatedAt ? new Date(item.updatedAt).toLocaleString("en-KE") : "",
        }))
      );
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Inventory");
      XLSX.writeFile(wb, `ZidiFlow_Inventory_${new Date().toISOString().split("T")[0]}.csv`);
    } catch {
      showToast("Unable to export inventory right now.", "error");
    }
  };

  // ── Sorting ────────────────────────────────────────────────────────────────
  const toggleSort = (field) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir("asc"); }
  };

  // ── Derived data ───────────────────────────────────────────────────────────
  const categories = useMemo(() => {
    const cats = [...new Set(items.map((i) => i.category).filter(Boolean))];
    return cats.sort();
  }, [items]);

  const stats = useMemo(() => {
    const totalItems = items.length;
    const inStock = items.filter((i) => getStockStatus(i) === "in").length;
    const lowStock = items.filter((i) => getStockStatus(i) === "low").length;
    const outOfStock = items.filter((i) => getStockStatus(i) === "out").length;
    const totalValue = items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitCost) || 0), 0);
    return { totalItems, inStock, lowStock, outOfStock, totalValue };
  }, [items]);

  const filteredItems = useMemo(() => {
    let result = [...items];

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (i) =>
          (i.name || "").toLowerCase().includes(q) ||
          (i.sku || "").toLowerCase().includes(q) ||
          (i.category || "").toLowerCase().includes(q)
      );
    }

    if (statusFilter !== "all") {
      result = result.filter((i) => getStockStatus(i) === statusFilter);
    }

    if (categoryFilter !== "all") {
      result = result.filter((i) => (i.category || "") === categoryFilter);
    }

    result.sort((a, b) => {
      let av = a[sortField] ?? "";
      let bv = b[sortField] ?? "";
      if (typeof av === "number") return sortDir === "asc" ? av - bv : bv - av;
      return sortDir === "asc"
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });

    return result;
  }, [items, search, statusFilter, categoryFilter, sortField, sortDir]);

  // ─── Render ────────────────────────────────────────────────────────────────
  if (activeView !== "inventory") return null;

  if (loadingItems) {
    return <InventoryLoadingState />;
  }

  // ── Column Mapper Modal ──────────────────────────────────────────────────
  if (showMapper && mapperData) {
    return createPortal(
      <ColumnMapperModal
        headers={mapperData.headers}
        initialMap={mapperData.autoMap}
        onConfirm={(map) => {
          setShowMapper(false);
          setUploadPreview({ rows: mapperData.rows, map, headers: mapperData.headers, fileName: mapperData.fileName });
          setMapperData(null);
        }}
        onCancel={() => { setShowMapper(false); setMapperData(null); }}
      />,
      document.body
    );
  }

  // ── Upload Preview / Confirm ───────────────────────────────────────────────
  if (uploadPreview) {
    const previewRows = uploadPreview.rows.slice(0, 5);
    const { rows, map, fileName } = uploadPreview;
    return (
      <div className="animate-slide-up space-y-6">
        <div className="rounded-[2rem] border border-white/10 bg-[#0a0f0d] p-8">
          <div className="flex items-center gap-4 mb-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
              <FileSpreadsheet size={24} />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">Preview Import</h3>
              <p className="text-sm text-slate-400">{fileName} · <span className="text-emerald-400 font-bold">{rows.length} rows detected</span></p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/5">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5 bg-white/[0.02]">
                  {["SKU", "Name", "Category", "Qty", "Unit Cost"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-slate-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, i) => (
                  <tr key={i} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 text-slate-400 font-mono text-xs">{map.sku ? row[map.sku] : "—"}</td>
                    <td className="px-4 py-3 text-white font-semibold">{map.name ? row[map.name] : "—"}</td>
                    <td className="px-4 py-3 text-slate-400">{map.category ? row[map.category] : "—"}</td>
                    <td className="px-4 py-3 text-slate-300 font-bold">{map.quantity ? row[map.quantity] : "—"}</td>
                    <td className="px-4 py-3 text-slate-300 font-bold">{map.unitCost ? row[map.unitCost] : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 5 && (
            <p className="mt-3 text-center text-[11px] text-slate-500">+ {rows.length - 5} more rows not shown in preview</p>
          )}

          <div className="mt-8 flex gap-4">
            <button
              onClick={() => setUploadPreview(null)}
              className="flex-1 rounded-2xl border border-white/10 bg-white/5 py-4 text-sm font-bold text-slate-400 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              onClick={() => commitImport(rows, map)}
              disabled={importing}
              className="flex-[2] flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-4 text-sm font-bold text-black transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50"
            >
              {importing ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
              {importing ? "Importing..." : `Import ${rows.length} Items`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="animate-slide-up space-y-6"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center border-2 border-dashed border-emerald-400/70 bg-emerald-500/10 backdrop-blur-sm">
          <div className="rounded-3xl border border-emerald-400/30 bg-[#0a0f0d]/90 px-8 py-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
              <Upload size={22} />
            </div>
            <h3 className="text-lg font-black text-white">Drop your inventory file here</h3>
            <p className="mt-1 text-sm text-slate-400">Supported formats: .xlsx, .xls, .csv, .ods</p>
          </div>
        </div>
      )}

      <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv,.ods" className="hidden" onChange={handleFileChange} />

      {/* ── Modals ─────────────────────────────────────────────────────── */}
      {editingItem !== null && createPortal(
        <ItemFormModal
          item={editingItem}
          onSave={handleSaveItem}
          onCancel={() => {
            setSkuSaveError("");
            setEditingItem(null);
          }}
          saving={savingItem}
          skuError={skuSaveError}
          onSkuChange={() => setSkuSaveError("")}
        />,
        document.body
      )}
      {deletingItemData && createPortal(
        <DeleteConfirmModal
          item={deletingItemData}
          onConfirm={handleDeleteItem}
          onCancel={() => setDeletingItemData(null)}
          deleting={deletingItem}
        />,
        document.body
      )}
      {showClearAll && createPortal(
        <ClearAllModal
          count={items.length}
          onConfirm={handleClearAll}
          onCancel={() => setShowClearAll(false)}
          clearing={clearingAll}
        />,
        document.body
      )}

      {/* ── Empty State / Main Inventory View ───────────────────────────── */}
      {items.length === 0 && !loadingItems ? (
        <div className="rounded-[2rem] border border-white/10 bg-[#0a0f0d] p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
            <Package size={24} />
          </div>
          <h3 className="text-lg font-black text-white">Inventory is empty</h3>
          <p className="mt-2 text-sm text-slate-400">Import a spreadsheet or add your first item to get started.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-emerald-400 transition hover:bg-emerald-500/20 hover:scale-105 active:scale-95"
            >
              <Upload size={14} /> Import File
            </button>
            <button
              onClick={() => setEditingItem({})}
              className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-300 transition hover:bg-white/10 hover:scale-105 active:scale-95"
            >
              <Plus size={14} /> Add Item
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* ── Top Action Bar ─────────────────────────────────────────── */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-white">Inventory</h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">{items.length} total items</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-emerald-400 transition hover:bg-emerald-500/20 hover:scale-105 active:scale-95"
              >
                <Upload size={14} /> Import File
              </button>
              <button
                onClick={() => setEditingItem({})}
                className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-300 transition hover:bg-white/10 hover:scale-105 active:scale-95"
              >
                <Plus size={14} /> Add Item
              </button>
              <button
                onClick={handleExport}
                disabled={items.length === 0}
                className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-300 transition hover:bg-white/10 hover:scale-105 active:scale-95 disabled:opacity-40"
              >
                <Download size={14} /> Export CSV
              </button>
              <button
                onClick={() => setShowClearAll(true)}
                disabled={items.length === 0}
                className="flex items-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-red-400 transition hover:bg-red-500/10 hover:scale-105 active:scale-95 disabled:opacity-40"
              >
                <Trash2 size={14} /> Clear All
              </button>
            </div>
          </div>

          {/* ── Stats Cards ────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
            <StatCard
              icon={Package}
              label="Total Products"
              value={formatNumber(stats.totalItems)}
              sub="Unique Items"
              colorClass="text-slate-300"
              bgClass="bg-white/[0.03]"
              borderClass="border-white/10"
            />
            <StatCard
              icon={Tag}
              label="Stock Value"
              value={`KES ${formatKES(stats.totalValue)}`}
              sub="Total Inventory Value"
              colorClass="text-indigo-400"
              bgClass="bg-indigo-500/[0.04]"
              borderClass="border-indigo-500/20"
            />
            <StatCard
              icon={PackageCheck}
              label="In Stock"
              value={formatNumber(stats.inStock)}
              sub="Above threshold"
              colorClass="text-emerald-400"
              bgClass="bg-emerald-500/[0.04]"
              borderClass="border-emerald-500/20"
            />
            <StatCard
              icon={TrendingDown}
              label="Low Stock"
              value={formatNumber(stats.lowStock)}
              sub="At or below threshold"
              colorClass="text-amber-400"
              bgClass="bg-amber-500/[0.04]"
              borderClass="border-amber-500/20"
            />
            <StatCard
              icon={PackageX}
              label="Out of Stock"
              value={formatNumber(stats.outOfStock)}
              sub="0 units"
              colorClass="text-red-400"
              bgClass="bg-red-500/[0.04]"
              borderClass="border-red-500/20"
            />
          </div>

          {/* ── Alerts Banner ──────────────────────────────────────────── */}
          {(stats.outOfStock > 0 || stats.lowStock > 0) && (
            <div className="flex flex-wrap gap-3">
              {stats.outOfStock > 0 && (
                <div className="flex items-center gap-3 rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-3">
                  <PackageX size={16} className="text-red-400 shrink-0" />
                  <p className="text-sm font-semibold text-slate-300">
                    <span className="font-black text-red-400">{stats.outOfStock} item{stats.outOfStock > 1 ? "s" : ""}</span> out of stock — place order immediately !
                  </p>
                </div>
              )}
              {stats.lowStock > 0 && (
                <div className="flex items-center gap-3 rounded-2xl border border-amber-500/20 bg-amber-500/5 px-5 py-3">
                  <AlertTriangle size={16} className="text-amber-400 shrink-0" />
                  <p className="text-sm font-semibold text-slate-300">
                    <span className="font-black text-amber-400">{stats.lowStock} item{stats.lowStock > 1 ? "s" : ""}</span> running low (at or below threshold).
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Filters & Search ───────────────────────────────────────── */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] max-w-[280px] flex-[0_0_220px] sm:flex-[0_0_240px]">
              <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, SKU, or category..."
                className="w-full rounded-2xl border border-white/10 bg-white/5 py-3 pl-10 pr-10 text-sm font-medium text-white outline-none placeholder:text-slate-600 focus:border-emerald-500/40 focus:ring-1 focus:ring-emerald-500/10 transition"
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors">
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="relative min-w-[140px] flex-[0_0_140px]">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full cursor-pointer rounded-xl border border-white/5 bg-white/5 px-4 py-2.5 pr-9 text-xs font-medium text-white outline-none transition focus:border-emerald-500/40 appearance-none"
              >
                <option value="all" className="bg-slate-900">All Statuses</option>
                <option value="in" className="bg-slate-900">In Stock</option>
                <option value="low" className="bg-slate-900">Low Stock</option>
                <option value="out" className="bg-slate-900">Out of Stock</option>
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
            </div>
            {categories.length > 0 && (
              <div className="relative min-w-[160px] flex-[0_0_160px]">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full cursor-pointer rounded-xl border border-white/5 bg-white/5 px-4 py-2.5 pr-9 text-xs font-medium text-white outline-none transition focus:border-emerald-500/40 appearance-none"
                >
                  <option value="all" className="bg-slate-900">All Categories</option>
                  {categories.map((c) => <option key={c} value={c} className="bg-slate-900">{c}</option>)}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
              </div>
            )}
            <p className="ml-auto text-[11px] font-bold text-slate-500">{filteredItems.length} of {items.length} shown</p>
          </div>

          {/* ── Inventory Content ────────────────────────────────────── */}
          <div className="overflow-hidden rounded-[1.5rem] border border-white/5 bg-[#0a0f0d]">
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/5 bg-white/[0.02]">
                    {[
                      { key: "sku", label: "SKU", icon: Hash },
                      { key: "name", label: "Name", icon: Tag },
                      { key: "category", label: "Category", icon: Layers },
                      { key: "quantity", label: "Qty", icon: Archive },
                      { key: "unitCost", label: "Unit Cost", icon: Package },
                      { key: "totalValue", label: "Total Value", icon: null },
                      { key: "status", label: "Status", icon: null, noSort: true },
                      { key: "actions", label: "", icon: null, noSort: true },
                    ].map(({ key, label, icon: Icon, noSort }) => (
                      <th key={key} className="px-4 py-4 text-left">
                        {noSort ? (
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">{label}</span>
                        ) : (
                          <button
                            onClick={() => !noSort && toggleSort(key === "totalValue" ? "quantity" : key)}
                            className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:text-slate-400 transition-colors group"
                          >
                            {Icon && <Icon size={10} />}
                            {label}
                            {sortField === (key === "totalValue" ? "quantity" : key) ? (
                              sortDir === "asc" ? <ChevronUp size={10} className="text-emerald-400" /> : <ChevronDown size={10} className="text-emerald-400" />
                            ) : (
                              <ArrowUpDown size={10} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                            )}
                          </button>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredItems.map((item) => {
                    const status = getStockStatus(item);
                    const activeSale = isItemOnSale(item);
                    const unitPrice = activeSale ? Number(item.salePrice) : Number(item.unitCost);
                    const totalVal = (Number(item.quantity) || 0) * (unitPrice || 0);
                    return (
                      <tr key={item.id} className="group transition-colors hover:bg-white/[0.025]">
                        <td className="px-4 py-4"><span className="font-mono text-xs text-slate-500">{item.sku || "—"}</span></td>
                        <td className="px-4 py-4"><span className="text-sm font-semibold text-white">{item.name}</span></td>
                        <td className="px-4 py-4">
                          {item.category ? (
                            <span className="inline-flex items-center rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-400">{item.category}</span>
                          ) : (
                            <span className="text-slate-700 text-xs">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-sm font-semibold text-slate-300">{Number(item.quantity) || 0}</span>
                        </td>
                        <td className="px-4 py-4">
                          {activeSale ? (
                            <div className="flex flex-col">
                              <span className="text-[11px] text-slate-500 line-through">KES {formatKES(item.unitCost)}</span>
                              <span className="text-sm font-bold text-emerald-400 flex items-center gap-1">
                                KES {formatKES(item.salePrice)}
                                <span className="px-1 py-0.5 rounded text-[8px] bg-emerald-500/20 text-emerald-300 font-black tracking-wide">SALE</span>
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm font-semibold text-slate-300">KES {formatKES(item.unitCost)}</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-sm font-bold text-indigo-400">KES {formatKES(totalVal)}</span>
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={status} />
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setEditingItem(item)}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/10 active:scale-[0.98]"
                            >
                              <Pencil size={12} /> Edit
                            </button>
                            <button
                              onClick={() => setDeletingItemData(item)}
                              className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/5 text-red-400 transition hover:bg-red-500/10 active:scale-[0.98]"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="lg:hidden space-y-3 p-4">
              {filteredItems.map((item) => {
                const status = getStockStatus(item);
                const activeSale = isItemOnSale(item);
                const unitPrice = activeSale ? Number(item.salePrice) : Number(item.unitCost);
                const totalVal = (Number(item.quantity) || 0) * (unitPrice || 0);
                return (
                  <div key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-white">{item.name}</p>
                        <p className="mt-1 font-mono text-[11px] text-slate-500">{item.sku || "—"}</p>
                      </div>
                      <StatusBadge status={status} />
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Category</p>
                        <p className="mt-1 text-slate-300">{item.category || "—"}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Qty</p>
                        <p className="mt-1 text-slate-300">{Number(item.quantity) || 0}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Unit Cost</p>
                        {activeSale ? (
                          <p className="mt-1 text-slate-300">
                            <span className="text-xs text-slate-500 line-through mr-1.5">KES {formatKES(item.unitCost)}</span>
                            <span className="font-bold text-emerald-400">KES {formatKES(item.salePrice)}</span>
                          </p>
                        ) : (
                          <p className="mt-1 text-slate-300">KES {formatKES(item.unitCost)}</p>
                        )}
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Total Value</p>
                        <p className="mt-1 font-bold text-indigo-400">KES {formatKES(totalVal)}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button
                        onClick={() => setEditingItem(item)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/10 active:scale-[0.98]"
                      >
                        <Pencil size={12} /> Edit
                      </button>
                      <button
                        onClick={() => setDeletingItemData(item)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/5 text-red-400 transition hover:bg-red-500/10 active:scale-[0.98]"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Table Footer */}
            <div className="border-t border-white/5 bg-white/[0.01] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-bold text-slate-600">
                Showing {filteredItems.length} item{filteredItems.length !== 1 ? "s" : ""}
              </p>
              <p className="text-[11px] font-bold text-slate-600">
                Filtered value: <span className="text-indigo-400">KES {formatKES(filteredItems.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unitCost) || 0), 0))}</span>
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
