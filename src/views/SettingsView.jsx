import { Settings, ShieldCheck, ShieldAlert, Save, RefreshCw, KeyRound, Globe, Building, Layout, Eye, EyeOff, AlertCircle, Pencil, X } from "lucide-react";
import { useState } from "react";

export default function SettingsView({
  activeView,
  formatDateTimeLabel,
  handleSaveSettings,
  handleTestSettings,
  hasPaymentConfig,
  mpesaSettings,
  mpesaSettingsMeta,
  setShowSettingsPanel,
  settingsLoading,
  settingsMessage,
  settingsSaving,
  settingsTesting,
  showSettingsPanel,
  Spinner,
  updateMpesaField,
  user,
}) {
  const [showSecrets, setShowSecrets] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  if (activeView !== "settings") return null;

  const handleEditClick = () => setIsEditing(true);
  const handleCancelEdit = () => {
    setIsEditing(false);
    setShowSecrets(false);
  };

  const SummaryItem = ({ label, value, icon: Icon, isSensitive = false }) => (
    <div className="flex items-center justify-between rounded-2xl border border-white/5 bg-white/[0.02] p-4 transition-all hover:bg-white/[0.04]">
      <div className="flex items-center gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400">
          <Icon size={18} />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</p>
          <p className="mt-0.5 text-sm font-bold text-white truncate max-w-[180px] sm:max-w-md">
            {isSensitive ? "••••••••••••••••" : (value || "Not Set")}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-slide-up">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">System Settings</h1>
          <p className="text-sm text-slate-400">Configure your M-Pesa Daraja integration and business profile.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className={`flex items-center gap-2 rounded-full border px-4 py-2 text-[10px] font-black uppercase tracking-widest ${hasPaymentConfig ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400' : 'border-amber-500/20 bg-amber-500/10 text-amber-400'}`}>
            {hasPaymentConfig ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
            {hasPaymentConfig ? 'Gateway Operational' : 'Action Required'}
          </div>
          {!isEditing && (
            <button 
              onClick={handleEditClick}
              className="flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-black transition hover:bg-emerald-400"
            >
              <Pencil size={14} /> Edit Config
            </button>
          )}
          {isEditing && (
            <button 
              onClick={handleCancelEdit}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {!isEditing ? (
        /* Read-Only Summary View */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 animate-slide-up">
           <SummaryItem label="Business Identity" value={mpesaSettings.businessName} icon={Building} />
           <SummaryItem label="PayBill / Till" value={mpesaSettings.shortcode} icon={KeyRound} />
           <SummaryItem label="Account Reference" value={mpesaSettings.defaultAccountReference} icon={Layout} />
           <SummaryItem label="Payment Description" value={mpesaSettings.defaultTransactionDesc} icon={Layout} />
           
           <div className="sm:col-span-2 mt-4 p-6 rounded-3xl border border-dashed border-white/10 flex flex-col items-center justify-center text-center">
              <p className="text-xs text-slate-500 mb-4">Last verified: {formatDateTimeLabel(mpesaSettingsMeta.lastTestedAt)}</p>
              <button
                onClick={handleTestSettings}
                disabled={settingsTesting}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-xs font-bold text-white transition hover:bg-white/10"
              >
                {settingsTesting ? <Spinner className="h-4 w-4" /> : <><RefreshCw size={14} /> Validate Connection</>}
              </button>
           </div>
        </div>
      ) : (
        /* Edit Mode Form */
        <div className="glass-panel overflow-hidden rounded-[2.5rem] border border-white/5 shadow-2xl">
          <div className="bg-white/[0.02] p-8 sm:p-10">
            <form className="space-y-10">
              {/* Section: Business Identity */}
              <div className="space-y-6">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                  <Building size={18} className="text-emerald-500" />
                  <h2 className="text-sm font-bold uppercase tracking-widest text-white">Business Profile</h2>
                </div>
                <div className="space-y-2">
                  <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Public Business Name</label>
                  <input
                    type="text"
                    value={mpesaSettings.businessName}
                    onChange={(e) => updateMpesaField("businessName", e.target.value)}
                    placeholder="e.g. Acme Corporation"
                    className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-sm font-medium text-white outline-none transition focus:border-emerald-500/40 focus:bg-white/[0.07]"
                  />
                </div>
              </div>

              {/* Section: API Configuration */}
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                  <div className="flex items-center gap-2">
                    <Globe size={18} className="text-emerald-500" />
                    <h2 className="text-sm font-bold uppercase tracking-widest text-white">M-Pesa Daraja API</h2>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setShowSecrets(!showSecrets)}
                    className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:text-white transition-colors"
                  >
                    {showSecrets ? <><EyeOff size={14} /> Hide Keys</> : <><Eye size={14} /> Reveal Keys</>}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Target Environment</label>
                    <select
                      value={mpesaSettings.environment}
                      onChange={(e) => updateMpesaField("environment", e.target.value)}
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-sm font-medium text-white outline-none appearance-none cursor-pointer focus:border-emerald-500/40"
                    >
                      <option value="production" className="bg-slate-900">Production (Live)</option>
                      <option value="sandbox" className="bg-slate-900">Sandbox (Test)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">PayBill / Till Shortcode</label>
                    <input
                      type="text"
                      value={mpesaSettings.shortcode}
                      onChange={(e) => updateMpesaField("shortcode", e.target.value)}
                      placeholder="Enter shortcode"
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-sm font-medium text-white outline-none focus:border-emerald-500/40"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Consumer Key</label>
                    <input
                      type="text"
                      value={mpesaSettings.consumerKey}
                      onChange={(e) => updateMpesaField("consumerKey", e.target.value)}
                      placeholder="API Consumer Key"
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-sm font-medium text-white outline-none focus:border-emerald-500/40"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Consumer Secret</label>
                    <input
                      type={showSecrets ? "text" : "password"}
                      value={mpesaSettings.consumerSecret}
                      onChange={(e) => updateMpesaField("consumerSecret", e.target.value)}
                      placeholder={mpesaSettingsMeta.hasConsumerSecret ? "••••••••••••••••" : "Enter Secret"}
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-sm font-medium text-white outline-none focus:border-emerald-500/40"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">LNM Passkey</label>
                    <input
                      type={showSecrets ? "text" : "password"}
                      value={mpesaSettings.passkey}
                      onChange={(e) => updateMpesaField("passkey", e.target.value)}
                      placeholder={mpesaSettingsMeta.hasPasskey ? "••••••••••••••••" : "Enter Passkey"}
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-sm font-medium text-white outline-none focus:border-emerald-500/40"
                    />
                  </div>
                </div>
              </div>

              {/* Section: Transaction Defaults */}
              <div className="space-y-6">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                  <Layout size={18} className="text-emerald-500" />
                  <h2 className="text-sm font-bold uppercase tracking-widest text-white">Transaction Defaults</h2>
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Account Reference</label>
                    <input
                      type="text"
                      value={mpesaSettings.defaultAccountReference}
                      onChange={(e) => updateMpesaField("defaultAccountReference", e.target.value)}
                      placeholder="e.g. INVOICE"
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-sm font-medium text-white outline-none focus:border-emerald-500/40"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Transaction Description</label>
                    <input
                      type="text"
                      value={mpesaSettings.defaultTransactionDesc}
                      onChange={(e) => updateMpesaField("defaultTransactionDesc", e.target.value)}
                      placeholder="e.g. Payment"
                      className="w-full rounded-2xl border border-white/5 bg-white/5 px-4 py-3.5 text-sm font-medium text-white outline-none focus:border-emerald-500/40"
                    />
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex flex-col gap-6 pt-6 border-t border-white/5">
                {settingsMessage && (
                  <div className={`flex items-start gap-3 rounded-2xl border border-white/5 bg-white/5 p-4 text-xs font-medium ${settingsMessage.includes('successful') ? 'text-emerald-400' : 'text-amber-400'}`}>
                    <AlertCircle size={16} className="shrink-0" />
                    <p>{settingsMessage}</p>
                  </div>
                )}
                
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSaveSettings();
                      setIsEditing(false);
                    }}
                    disabled={settingsSaving || settingsTesting}
                    className="w-full sm:flex-1 flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-4 text-xs font-black uppercase tracking-widest text-black transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {settingsSaving ? <Spinner className="h-4 w-4 border-black/20 border-t-black" /> : <><Save size={14} /> Commit Changes</>}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
