import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import TopBar from "../components/TopBar.jsx";
import Button from "../components/Button.jsx";
import Input from "../components/Input.jsx";
import Modal from "../components/Modal.jsx";
import { api } from "../lib/api.js";
import { newTxId, rememberTx } from "../lib/tx.js";

export default function BoardsPage() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const navigate = useNavigate();
  const qc = useQueryClient();

  const boardsQ = useQuery({
    queryKey: ["boards"],
    queryFn: async () => (await api.get("/api/boards")).data.boards
  });

  const createBoard = useMutation({
    mutationFn: async ({ title }) => {
      const txId = newTxId();
      rememberTx(txId);
      const res = await api.post("/api/boards", { title }, { headers: { "x-tx-id": txId } });
      return res.data.board;
    },
    onSuccess: (board) => {
      qc.invalidateQueries({ queryKey: ["boards"] });
      setOpen(false);
      setTitle("");
      navigate(`/boards/${board.id}`);
    }
  });

  return (
    <>
      <TopBar />
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xl font-semibold">Boards</div>
            <div className="text-sm text-slate-400">Your workspaces and shared boards.</div>
          </div>
          <Button onClick={() => setOpen(true)}>New board</Button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(boardsQ.data ?? []).map((b) => (
            <Link
              key={b.id}
              to={`/boards/${b.id}`}
              className="group rounded-2xl border border-slate-800 bg-slate-950 p-5 transition hover:border-slate-700"
            >
              <div className="text-sm font-semibold">{b.title}</div>
              <div className="mt-1 text-xs text-slate-500 group-hover:text-slate-400">
                Open board →
              </div>
            </Link>
          ))}
          {!boardsQ.isLoading && (boardsQ.data ?? []).length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-400">
              No boards yet. Create one to get started.
            </div>
          ) : null}
        </div>
      </div>

      <Modal
        title="Create board"
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!title.trim() || createBoard.isPending}
              onClick={() => createBoard.mutate({ title: title.trim() })}
            >
              Create
            </Button>
          </div>
        }
      >
        <Input placeholder="Board title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Modal>
    </>
  );
}

