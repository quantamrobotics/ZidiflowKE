import { X, User, ShieldCheck, Phone, Save, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";

export default function OperatorEditModal({ operator, onClose, onSave, saving }) {
  const [formData, setFormData] = useState({
    name: "",
    nationalId: "",
    phone: ""
  });

  useEffect(() => {
    if (operator) {
      setFormData({
        name: operator.name || "",
        nationalId: operator.nationalId || "",
        phone: operator.phone || ""
      });
    }
  }, [operator]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(operator, formData);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-sm rounded-[2rem] border border-white/10 overflow-hidden shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between border-b border-white/5 bg-white/[0.02] px-8 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
              <User size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Edit Staff Member</h3>
              <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-500/70">ID: {operator?.id}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white/5 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Full Name</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                  <User size={18} />
                </div>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07]"
                  placeholder="Enter name"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">National ID</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                  <ShieldCheck size={18} />
                </div>
                <input
                  type="text"
                  value={formData.nationalId}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 9);
                    setFormData({ ...formData, nationalId: val });
                  }}
                  className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07]"
                  placeholder="8 or 9-Digit ID Number"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Phone Number</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors">
                  <Phone size={18} />
                </div>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 pl-12 text-sm font-medium text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07]"
                  placeholder="07XX XXX XXX"
                  required
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-2xl border border-white/10 bg-white/5 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-4 text-xs font-black uppercase tracking-widest text-black transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <><Save size={16} /> Save</>}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
