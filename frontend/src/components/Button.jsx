export default function Button({ className = "", variant = "primary", ...props }) {
  const base =
    "inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-slate-400/40";
  const styles =
    variant === "ghost"
      ? "bg-transparent hover:bg-slate-800/60 text-slate-200"
      : variant === "danger"
        ? "bg-rose-600 hover:bg-rose-500 text-white"
        : "bg-sky-600 hover:bg-sky-500 text-white";
  return <button className={`${base} ${styles} ${className}`} {...props} />;
}

