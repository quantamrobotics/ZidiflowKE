export default function Spinner({ className = "border-slate-900/30 border-t-slate-900" }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 ${className}`}
    />
  );
}
