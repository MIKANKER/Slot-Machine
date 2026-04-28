import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Modal from "../Modal.jsx";
import Button from "../Button.jsx";
import Input from "../Input.jsx";
import { api } from "../../lib/api.js";
import { newTxId, rememberTx } from "../../lib/tx.js";

export default function CardModal({ open, onClose, boardId, card, members }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(card?.title ?? "");
  const [description, setDescription] = useState(card?.description ?? "");
  const [color, setColor] = useState(card?.color ?? "gray");
  const [dueDate, setDueDate] = useState(card?.dueDate ? card.dueDate.slice(0, 16) : "");
  const [assigned, setAssigned] = useState(card?.assignedUserIds ?? []);

  // Keep form in sync when opening a different card
  useEffect(() => {
    if (!open) return;
    setTitle(card?.title ?? "");
    setDescription(card?.description ?? "");
    setColor(card?.color ?? "gray");
    setDueDate(card?.dueDate ? card.dueDate.slice(0, 16) : "");
    setAssigned(card?.assignedUserIds ?? []);
  }, [open, card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: async () => {
      const txId = newTxId();
      rememberTx(txId);
      const res = await api.patch(
        `/api/cards/${card.id}`,
        {
          title,
          description,
          color,
          dueDate: dueDate ? new Date(dueDate).toISOString() : null,
          assignedUserIds: assigned
        },
        { headers: { "x-tx-id": txId } }
      );
      return res.data.card;
    },
    onSuccess: (updated) => {
      qc.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        return { ...prev, cards: prev.cards.map((c) => (c.id === updated.id ? updated : c)) };
      });
      onClose?.();
    }
  });

  const del = useMutation({
    mutationFn: async () => {
      const txId = newTxId();
      rememberTx(txId);
      await api.delete(`/api/cards/${card.id}`, { headers: { "x-tx-id": txId } });
    },
    onSuccess: () => {
      qc.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        return { ...prev, cards: prev.cards.filter((c) => c.id !== card.id) };
      });
      onClose?.();
    }
  });

  const memberOptions = members ?? [];

  return (
    <Modal
      title="Edit card"
      open={open}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between">
          <Button variant="danger" onClick={() => del.mutate()} disabled={del.isPending}>
            Delete
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending || !title.trim()}>
              Save
            </Button>
          </div>
        </div>
      }
    >
      {!card ? null : (
        <div className="space-y-3">
          <div>
            <div className="mb-1 text-xs text-slate-400">Title</div>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <div className="mb-1 text-xs text-slate-400">Description</div>
            <textarea
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400/40"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-xs text-slate-400">Color</div>
              <select
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              >
                <option value="gray">Gray</option>
                <option value="sky">Blue</option>
                <option value="emerald">Green</option>
                <option value="amber">Amber</option>
                <option value="rose">Rose</option>
                <option value="violet">Violet</option>
              </select>
            </div>
            <div>
              <div className="mb-1 text-xs text-slate-400">Due date</div>
              <Input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div>
            <div className="mb-1 text-xs text-slate-400">Assigned users</div>
            <div className="space-y-2">
              {memberOptions.map((m) => {
                const checked = assigned.includes(m.id);
                return (
                  <label key={m.id} className="flex items-center gap-2 text-sm text-slate-200">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setAssigned((prev) =>
                          e.target.checked ? [...prev, m.id] : prev.filter((x) => x !== m.id)
                        );
                      }}
                    />
                    <span className="text-slate-200">{m.username}</span>
                    <span className="text-xs text-slate-500">{m.email}</span>
                  </label>
                );
              })}
              {memberOptions.length === 0 ? (
                <div className="text-sm text-slate-400">No members loaded.</div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
