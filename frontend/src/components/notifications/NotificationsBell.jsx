import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api.js";
import Button from "../Button.jsx";
import Modal from "../Modal.jsx";

export default function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get("/api/notifications")).data.notifications
  });

  const unreadCount = useMemo(() => (q.data ?? []).filter((n) => !n.readAt).length, [q.data]);

  const markRead = useMutation({
    mutationFn: async (id) => (await api.put(`/api/notifications/${id}/read`)).data.notification,
    onSuccess: (_data, id) => {
      qc.setQueryData(["notifications"], (prev) =>
        (prev ?? []).map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
      );
    }
  });

  useEffect(() => {
    if (!open) return;
    q.refetch();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} className="relative">
        Notifications
        {unreadCount ? (
          <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-xs text-white">
            {unreadCount}
          </span>
        ) : null}
      </Button>
      <Modal title="Notifications" open={open} onClose={() => setOpen(false)}>
        <div className="space-y-2">
          {(q.data ?? []).slice(0, 50).map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border border-slate-800 p-3 ${
                n.readAt ? "bg-slate-950" : "bg-slate-900/40"
              }`}
            >
              <div className="text-sm">{n.message}</div>
              <div className="mt-2 flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  {new Date(n.createdAt).toLocaleString()}
                </div>
                {!n.readAt ? (
                  <Button variant="ghost" onClick={() => markRead.mutate(n.id)}>
                    Mark read
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
          {!q.isLoading && (q.data ?? []).length === 0 ? (
            <div className="text-sm text-slate-400">No notifications.</div>
          ) : null}
        </div>
      </Modal>
    </>
  );
}

