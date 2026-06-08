import { Users, UserPlus, Pencil, Trash2, ShieldCheck, ShieldAlert, KeyRound, ArrowRight, Clock, Search, X } from "lucide-react";
import { useState, useMemo } from "react";
import OperatorEditModal from "../components/OperatorEditModal";

export default function OperatorsView({
  activeView,
  newOperator,
  onCreateOperator,
  onDeleteOperator,
  onEditOperator,
  onResetOperatorPin,
  onToggleOperatorStatus,
  operators,
  operatorsLoading,
  operatorSaving,
  setNewOperator,
  Spinner,
}) {
  const [editingOperator, setEditingOperator] = useState(null);
  const [activeAction, setActiveAction] = useState({ id: null, type: null });
  const [searchTerm, setSearchTerm] = useState("");

  const runAction = async (opId, type, actionFn) => {
    setActiveAction({ id: opId, type });
    try {
      await actionFn();
    } finally {
      setActiveAction({ id: null, type: null });
    }
  };

  const filteredOperators = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return operators;
    return operators.filter((op) => {
      const nameParts = op.name.toLowerCase().split(/\s+/);
      const nameMatch = nameParts.some((part) => part.startsWith(term));
      const idMatch = String(op.id || "").toLowerCase().startsWith(term);
      return nameMatch || idMatch;
    });
  }, [operators, searchTerm]);

  if (activeView !== "operators") return null;

  return (
    <>
      <div className="space-y-8 animate-slide-up">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Staff Management</h1>
            <p className="text-sm text-slate-400">Manage operator access and security credentials.</p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-white/5 bg-white/5 px-4 py-2">
             <Users size={16} className="text-slate-500" />
             <span className="text-sm font-bold text-white">
               {operatorsLoading ? <Spinner className="h-3 w-3 border-white/20 border-t-white" /> : operators.length}
             </span>
             <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Total Personnel</span>
          </div>
        </div>

        {/* Add Operator Form */}
        <div className="glass-panel overflow-hidden rounded-[2rem] border border-white/5">
          <div className="border-b border-white/5 bg-white/[0.02] px-6 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <UserPlus size={18} className="text-emerald-500" /> Register New Operator
            </h2>
          </div>
          <form onSubmit={onCreateOperator} className="p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Full Name</label>
                <input
                  type="text"
                  value={newOperator.name}
                  onChange={(e) => setNewOperator({ ...newOperator, name: e.target.value })}
                  placeholder="Staff Member Name"
                  required
                  className="w-full rounded-xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500/40"
                />
              </div>
              <div className="space-y-1.5">
                <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">National ID</label>
                <input
                  type="text"
                  value={newOperator.nationalId}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 8);
                    setNewOperator({ ...newOperator, nationalId: val });
                  }}
                  placeholder="8-Digit ID Number"
                  required
                  className="w-full rounded-xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500/40"
                />
              </div>
              <div className="space-y-1.5">
                <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Phone Number</label>
                <input
                  type="tel"
                  value={newOperator.phone}
                  onChange={(e) => setNewOperator({ ...newOperator, phone: e.target.value })}
                  placeholder="Contact Number"
                  required
                  className="w-full rounded-xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500/40"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={operatorSaving}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {operatorSaving ? <Spinner className="border-black/20 border-t-black" /> : <><UserPlus size={18} /> Add</>}
              </button>
            </div>
          </form>
        </div>

        {/* Search Bar */}
        <div className="relative group">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Search size={18} className="text-slate-500 group-focus-within:text-emerald-500 transition-colors" />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Name or Operator ID..."
            className="w-full rounded-[1.5rem] border border-white/5 bg-white/5 pl-12 pr-12 py-4 text-sm font-medium text-white outline-none focus:border-emerald-500/40 focus:bg-white/[0.07] transition-all shadow-lg"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute inset-y-0 right-4 flex items-center text-slate-500 hover:text-white transition-colors"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Operators List */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {operatorsLoading && operators.length === 0 ? (
            <div className="lg:col-span-2 flex flex-col items-center justify-center py-20">
               <Spinner className="h-10 w-10 border-emerald-500/30 border-t-emerald-500" />
               <p className="mt-4 text-xs font-bold uppercase tracking-widest text-slate-500">Retrieving Staff Data...</p>
            </div>
          ) : filteredOperators.map((op) => (
            <div key={op.id} className="glass-panel group rounded-3xl border border-white/5 bg-white/[0.01] p-6 transition-all hover:border-emerald-500/20 hover:bg-white/[0.03]">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10 text-slate-400 group-hover:bg-emerald-500/10 group-hover:text-emerald-400 group-hover:ring-emerald-500/20 transition-all">
                     <Users size={24} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">{op.name}</h3>
                    <p className="text-xs font-bold uppercase tracking-widest text-emerald-500/70">Operator No: {op.id}</p>
                  </div>
                </div>
                <div className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-widest ${
                  op.status === 'suspended'
                    ? 'border-red-500/20 bg-red-500/10 text-red-400'
                    : op.activeSession
                      ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                      : 'border-amber-500/20 bg-amber-500/10 text-amber-400'
                }`}>
                  {op.status === 'suspended' ? (
                    <ShieldAlert size={10} />
                  ) : op.activeSession ? (
                    <ShieldCheck size={10} />
                  ) : (
                    <Clock size={10} />
                  )}
                  {op.status === 'suspended' ? 'Suspended' : op.activeSession ? 'Online' : 'Offline'}
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 border-y border-white/5 py-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Contact</p>
                  <p className="mt-1 text-sm font-medium text-slate-300">+{op.phone}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">National ID No.</p>
                  <p className="mt-1 text-sm font-medium text-slate-300">{op.nationalId}</p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between">
                 <div className="flex items-center gap-2">
                    <button
                      disabled={operatorSaving}
                      onClick={() => setEditingOperator(op)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/5 bg-white/5 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                      title="Edit Details"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      disabled={operatorSaving}
                      onClick={() => runAction(op.id, 'reset', () => onResetOperatorPin(op))}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/5 bg-white/5 text-slate-400 transition hover:bg-white/10 hover:text-amber-400 disabled:opacity-50"
                      title="Reset Security PIN"
                    >
                      {activeAction.id === op.id && activeAction.type === 'reset' ? <Spinner className="h-3 w-3 border-amber-500/30 border-t-amber-400" /> : <KeyRound size={14} />}
                    </button>
                    <button
                      disabled={operatorSaving}
                      onClick={() => runAction(op.id, 'toggle', () => onToggleOperatorStatus(op))}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/5 bg-white/5 text-slate-400 transition hover:bg-white/10 hover:text-blue-400 disabled:opacity-50"
                      title={op.status === 'active' ? 'Suspend Access' : 'Restore Access'}
                    >
                      {activeAction.id === op.id && activeAction.type === 'toggle' ? (
                        <Spinner className="h-3 w-3 border-blue-500/30 border-t-blue-400" />
                      ) : (
                        op.status === 'active' ? <ShieldAlert size={14} /> : <ShieldCheck size={14} />
                      )}
                    </button>
                 </div>
                 <button
                  disabled={operatorSaving}
                  onClick={() => runAction(op.id, 'delete', () => onDeleteOperator(op))}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/5 bg-white/5 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                  title="Revoke All Access"
                >
                  {activeAction.id === op.id && activeAction.type === 'delete' ? <Spinner className="h-3 w-3 border-red-500/30 border-t-red-400" /> : <Trash2 size={14} />}
                </button>
              </div>
            </div>
          ))}

          {!operatorsLoading && filteredOperators.length === 0 && (
            <div className="lg:col-span-2 flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-white/10 py-20 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white/[0.02] text-slate-600">
                 {searchTerm ? <Search size={32} /> : <Users size={32} />}
              </div>
              <h3 className="text-lg font-bold text-white">
                {searchTerm ? "No matching personnel" : "No personnel registered"}
              </h3>
              <p className="mt-2 max-w-xs text-sm text-slate-500">
                {searchTerm 
                  ? `No results found for "${searchTerm}". Try a different name or ID.`
                  : "Start by adding operators to delegate payment processing for your business."}
              </p>
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm("")}
                  className="mt-6 text-xs font-bold uppercase tracking-widest text-emerald-500 hover:text-emerald-400 transition-colors"
                >
                  Clear Search
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {editingOperator && (
        <OperatorEditModal
          operator={editingOperator}
          onClose={() => setEditingOperator(null)}
          saving={operatorSaving}
          onSave={async (op, data) => {
            await onEditOperator(op, data);
            setEditingOperator(null);
          }}
        />
      )}
    </>
  );
}
