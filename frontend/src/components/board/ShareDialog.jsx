import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Modal from "../Modal.jsx";
import Button from "../Button.jsx";
import Input from "../Input.jsx";
import { api } from "../../lib/api.js";
import { newTxId, rememberTx } from "../../lib/tx.js";

export default function ShareDialog({ open, onClose, boardId }) {
  const [email, setEmail] = useState("");
  const qc = useQueryClient();

  const invite = useMutation({
    mutationFn: async () => {
      const txId = newTxId();
      rememberTx(txId);
      const res = await api.post(
        `/api/boards/${boardId}/collaborators`,
        { email: email.trim() },
        { headers: { "x-tx-id": txId } }
      );
      return res.data.board;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["board", boardId] });
      qc.invalidateQueries({ queryKey: ["members", boardId] });
      setEmail("");
      onClose?.();
    }
  });

  return (
    <Modal
      title="Share board"
      open={open}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!email.trim() || invite.isPending} onClick={() => invite.mutate()}>
            Invite
          </Button>
        </div>
      }
    >
      <div className="space-y-2">
        <div className="text-sm text-slate-400">Invite a collaborator by email.</div>
        <Input placeholder="user@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        {invite.error ? (
          <div className="text-sm text-rose-400">
            {invite.error?.response?.data?.error?.message || "Invite failed"}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

