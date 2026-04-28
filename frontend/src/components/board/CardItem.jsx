const colorMap = {
  gray: "bg-slate-500",
  sky: "bg-sky-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  violet: "bg-violet-500"
};

export default function CardItem({ card, onClick }) {
  const due = card.dueDate ? new Date(card.dueDate) : null;
  const dueLabel = due ? due.toLocaleDateString() : null;
  return (
    <button
      onClick={onClick}
      className="w-full rounded-xl border border-slate-800 bg-slate-900/30 p-3 text-left transition hover:border-slate-700 hover:bg-slate-900/50"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-sm font-medium text-slate-100">{card.title}</div>
        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${colorMap[card.color] ?? colorMap.gray}`} />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
        <div>{dueLabel ? `Due: ${dueLabel}` : "No due date"}</div>
        <div>{(card.assignedUserIds ?? []).length ? `${card.assignedUserIds.length} assigned` : ""}</div>
      </div>
    </button>
  );
}

