import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";

import TopBar from "../components/TopBar.jsx";
import Button from "../components/Button.jsx";
import Input from "../components/Input.jsx";
import { api } from "../lib/api.js";
import { createSocket } from "../lib/socket.js";
import { isKnownTx, newTxId, rememberTx } from "../lib/tx.js";
import { useAuth } from "../state/AuthContext.jsx";
import SortableColumn from "../components/board/SortableColumn.jsx";
import SortableCard from "../components/board/SortableCard.jsx";
import CardItem from "../components/board/CardItem.jsx";
import CardModal from "../components/board/CardModal.jsx";
import ShareDialog from "../components/board/ShareDialog.jsx";

function byOrder(a, b) {
  return (a.order ?? 0) - (b.order ?? 0);
}

function groupCards(cards) {
  const map = new Map();
  for (const c of cards) {
    const arr = map.get(c.columnId) ?? [];
    arr.push(c);
    map.set(c.columnId, arr);
  }
  for (const [k, v] of map) {
    v.sort(byOrder);
    map.set(k, v);
  }
  return map;
}

function applySocketEvent(qc, boardId, evt, payload) {
  qc.setQueryData(["board", boardId], (prev) => {
    if (!prev) return prev;
    const txId = payload?.txId ?? null;
    if (txId && isKnownTx(txId)) return prev;

    if (evt === "column:created") {
      return { ...prev, columns: [...prev.columns, payload.data].sort(byOrder) };
    }
    if (evt === "column:updated") {
      return {
        ...prev,
        columns: prev.columns.map((c) => (c.id === payload.data.id ? { ...c, title: payload.data.title } : c))
      };
    }
    if (evt === "column:deleted") {
      return {
        ...prev,
        columns: prev.columns.filter((c) => c.id !== payload.data.id),
        cards: prev.cards.filter((cd) => cd.columnId !== payload.data.id)
      };
    }
    if (evt === "column:reordered") {
      const orderMap = new Map(payload.data.columnIdsInOrder.map((id, idx) => [id, idx]));
      return {
        ...prev,
        columns: prev.columns
          .map((c) => (orderMap.has(c.id) ? { ...c, order: orderMap.get(c.id) } : c))
          .sort(byOrder)
      };
    }
    if (evt === "card:created") {
      return { ...prev, cards: [...prev.cards, payload.data].sort(byOrder) };
    }
    if (evt === "card:updated") {
      return { ...prev, cards: prev.cards.map((c) => (c.id === payload.data.id ? payload.data : c)) };
    }
    if (evt === "card:deleted") {
      return { ...prev, cards: prev.cards.filter((c) => c.id !== payload.data.id) };
    }
    if (evt === "card:moved") {
      const { cardId, toColumnId, fromColumnId, toCardIdsInOrder, fromCardIdsInOrder } = payload.data;
      const byId = new Map(prev.cards.map((c) => [c.id, { ...c }]));
      // Apply destination ordering and column
      toCardIdsInOrder.forEach((id, idx) => {
        const c = byId.get(id);
        if (c) {
          c.columnId = toColumnId;
          c.order = idx;
          byId.set(id, c);
        }
      });
      if (fromColumnId !== toColumnId) {
        fromCardIdsInOrder.forEach((id, idx) => {
          const c = byId.get(id);
          if (c) {
            c.columnId = fromColumnId;
            c.order = idx;
            byId.set(id, c);
          }
        });
      }
      // Ensure moved card exists
      if (byId.has(cardId)) {
        const moved = byId.get(cardId);
        moved.columnId = toColumnId;
        byId.set(cardId, moved);
      }
      return { ...prev, cards: Array.from(byId.values()) };
    }
    if (evt === "board:collaborators") {
      return {
        ...prev,
        board: { ...prev.board, collaboratorIds: payload.data.collaboratorIds }
      };
    }
    return prev;
  });
}

export default function BoardPage() {
  const { boardId } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const auth = useAuth();

  const [shareOpen, setShareOpen] = useState(false);
  const [newColTitle, setNewColTitle] = useState("");
  const [activeCardId, setActiveCardId] = useState(null);
  const [browserNotifs, setBrowserNotifs] = useState(() => {
    try {
      return localStorage.getItem("trellolite_browser_notifs") === "1";
    } catch {
      return false;
    }
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const boardQ = useQuery({
    queryKey: ["board", boardId],
    queryFn: async () => (await api.get(`/api/boards/${boardId}`)).data
  });

  const membersQ = useQuery({
    queryKey: ["members", boardId],
    queryFn: async () => (await api.get(`/api/boards/${boardId}/members`)).data,
    enabled: Boolean(boardId)
  });

  const columns = useMemo(() => (boardQ.data?.columns ?? []).slice().sort(byOrder), [boardQ.data]);
  const cards = useMemo(() => boardQ.data?.cards ?? [], [boardQ.data]);
  const cardsByColumn = useMemo(() => groupCards(cards), [cards]);

  const activeCard = useMemo(
    () => (activeCardId ? cards.find((c) => c.id === activeCardId) : null),
    [activeCardId, cards]
  );

  const createColumn = useMutation({
    mutationFn: async ({ title }) => {
      const txId = newTxId();
      rememberTx(txId);
      const res = await api.post(
        `/api/boards/${boardId}/columns`,
        { title },
        { headers: { "x-tx-id": txId } }
      );
      return res.data.column;
    },
    onSuccess: (col) => {
      qc.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        return { ...prev, columns: [...prev.columns, col].sort(byOrder) };
      });
      setNewColTitle("");
    }
  });

  const createCard = useMutation({
    mutationFn: async ({ columnId, title }) => {
      const txId = newTxId();
      rememberTx(txId);
      const res = await api.post(
        `/api/columns/${columnId}/cards`,
        { title },
        { headers: { "x-tx-id": txId } }
      );
      return res.data.card;
    },
    onSuccess: (card) => {
      qc.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        return { ...prev, cards: [...prev.cards, card] };
      });
    }
  });

  const renameColumn = useMutation({
    mutationFn: async ({ columnId, title }) => {
      const txId = newTxId();
      rememberTx(txId);
      const res = await api.patch(
        `/api/columns/${columnId}`,
        { title },
        { headers: { "x-tx-id": txId } }
      );
      return res.data.column;
    },
    onSuccess: (col) => {
      qc.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          columns: prev.columns.map((c) => (c.id === col.id ? { ...c, title: col.title } : c))
        };
      });
    }
  });

  const reorderColumns = useMutation({
    mutationFn: async (columnIdsInOrder) => {
      const txId = newTxId();
      rememberTx(txId);
      await api.put(
        `/api/boards/${boardId}/columns/reorder`,
        { columnIdsInOrder },
        { headers: { "x-tx-id": txId } }
      );
    }
  });

  const moveCard = useMutation({
    mutationFn: async ({ cardId, fromColumnId, toColumnId, fromIds, toIds }) => {
      const txId = newTxId();
      rememberTx(txId);
      await api.put(
        `/api/cards/${cardId}/move`,
        {
          toColumnId,
          fromColumnId,
          toCardIdsInOrder: toIds,
          fromCardIdsInOrder: fromIds
        },
        { headers: { "x-tx-id": txId } }
      );
    }
  });

  // Realtime sync
  useEffect(() => {
    if (!boardId) return;
    const socket = createSocket();
    socket.emit("board:join", { boardId });

    const events = [
      "column:created",
      "column:updated",
      "column:deleted",
      "column:reordered",
      "card:created",
      "card:updated",
      "card:deleted",
      "card:moved",
      "notification:created",
      "board:collaborators"
    ];

    for (const evt of events) {
      socket.on(evt, (payload) => {
        if (evt === "notification:created") {
          qc.setQueryData(["notifications"], (prev) => {
            const list = prev ?? [];
            const item = payload.data;
            const next = [item, ...list.filter((n) => n.id !== item.id)];
            return next;
          });

          // Optional browser notifications
          if (
            browserNotifs &&
            payload.data.userId === auth.user?.id &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              // eslint-disable-next-line no-new
              new Notification("TrelloLite", { body: payload.data.message });
            } catch {
              // ignore
            }
          }
        }

        applySocketEvent(qc, boardId, evt, payload);

        if (evt === "board:collaborators") {
          qc.invalidateQueries({ queryKey: ["members", boardId] });
        }
      });
    }

    return () => {
      socket.emit("board:leave", { boardId });
      socket.disconnect();
    };
  }, [boardId, browserNotifs, auth.user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Browser notifications preference
  useEffect(() => {
    try {
      localStorage.setItem("trellolite_browser_notifs", browserNotifs ? "1" : "0");
    } catch {
      // ignore
    }
  }, [browserNotifs]);

  const board = boardQ.data?.board;
  const isOwner = board?.role === "OWNER";

  const [colRename, setColRename] = useState({ id: null, title: "" });

  function onDragEnd(event) {
    const { active, over } = event;
    if (!over) return;

    const activeType = active.data.current?.type;
    if (activeType === "column") {
      const activeId = active.id;
      const overId = over.id;
      if (activeId === overId) return;
      const ids = columns.map((c) => c.id);
      const oldIndex = ids.indexOf(activeId);
      const newIndex = ids.indexOf(overId);
      const nextIds = arrayMove(ids, oldIndex, newIndex);
      qc.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        const orderMap = new Map(nextIds.map((id, idx) => [id, idx]));
        return {
          ...prev,
          columns: prev.columns.map((c) => (orderMap.has(c.id) ? { ...c, order: orderMap.get(c.id) } : c)).sort(byOrder)
        };
      });
      reorderColumns.mutate(nextIds);
      return;
    }

    if (activeType === "card") {
      const activeCardId2 = active.id;
      const overType = over.data.current?.type;
      const fromColumnId = active.data.current?.columnId;
      const toColumnId = over.data.current?.columnId;

      if (!fromColumnId || !toColumnId) return;

      const fromCards = (cardsByColumn.get(fromColumnId) ?? []).map((c) => c.id);
      const toCards = (cardsByColumn.get(toColumnId) ?? []).map((c) => c.id);

      let nextFrom = fromCards.slice();
      let nextTo = toCards.slice();

      // Remove from source
      const fromIndex = nextFrom.indexOf(activeCardId2);
      if (fromIndex !== -1) nextFrom.splice(fromIndex, 1);

      if (fromColumnId === toColumnId) {
        if (overType === "column-drop") {
          // Drop on the column body: move to end
          const activeIndex = toCards.indexOf(activeCardId2);
          nextTo = arrayMove(toCards, activeIndex, toCards.length - 1);
        } else {
          const overId = over.id;
          const overIndex = nextTo.indexOf(overId);
          const activeIndex = toCards.indexOf(activeCardId2);
          if (overIndex >= 0 && activeIndex >= 0) {
            nextTo = arrayMove(toCards, activeIndex, overIndex);
          } else {
            nextTo = toCards;
          }
        }
      } else {
        // Insert into destination
        const overIndex = overType === "card" ? nextTo.indexOf(over.id) : nextTo.length;
        nextTo.splice(overIndex < 0 ? nextTo.length : overIndex, 0, activeCardId2);
      }

      qc.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        const byId = new Map(prev.cards.map((c) => [c.id, { ...c }]));
        nextTo.forEach((id, idx) => {
          const c = byId.get(id);
          if (c) {
            c.columnId = toColumnId;
            c.order = idx;
            byId.set(id, c);
          }
        });
        if (fromColumnId !== toColumnId) {
          nextFrom.forEach((id, idx) => {
            const c = byId.get(id);
            if (c) {
              c.columnId = fromColumnId;
              c.order = idx;
              byId.set(id, c);
            }
          });
        }
        return { ...prev, cards: Array.from(byId.values()) };
      });

      moveCard.mutate({
        cardId: activeCardId2,
        fromColumnId,
        toColumnId,
        fromIds: nextFrom,
        toIds: nextTo
      });
    }
  }

  if (boardQ.isError) {
    return (
      <>
        <TopBar />
        <div className="mx-auto max-w-4xl px-4 py-10">
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6">
            <div className="text-lg font-semibold">Board not available</div>
            <div className="mt-1 text-sm text-slate-400">
              {boardQ.error?.response?.data?.error?.message || "Failed to load board"}
            </div>
            <div className="mt-4">
              <Button onClick={() => navigate("/boards")}>Back to boards</Button>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <TopBar />
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">{board?.title ?? "Loading..."}</div>
            <div className="text-sm text-slate-500">
              {board?.role === "OWNER" ? "Owner" : "Collaborator"} ·{" "}
              <label className="ml-2 inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={browserNotifs}
                  onChange={(e) => {
                    if (e.target.checked && "Notification" in window) {
                      Notification.requestPermission().then(() => setBrowserNotifs(true));
                    } else {
                      setBrowserNotifs(false);
                    }
                  }}
                />
                <span>Browser notifications</span>
              </label>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isOwner ? <Button onClick={() => setShareOpen(true)}>Share</Button> : null}
            <Button variant="ghost" onClick={() => navigate("/boards")}>
              Boards
            </Button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-3">
          <Input
            placeholder="New column title"
            value={newColTitle}
            onChange={(e) => setNewColTitle(e.target.value)}
          />
          <Button
            disabled={!newColTitle.trim() || createColumn.isPending}
            onClick={() => createColumn.mutate({ title: newColTitle.trim() })}
          >
            Add column
          </Button>
        </div>

        <div className="mt-4 overflow-x-auto pb-4">
          <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={onDragEnd}>
            <SortableContext items={columns.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
              <div className="flex gap-3">
                {columns.map((col) => {
                  const colCards = cardsByColumn.get(col.id) ?? [];
                  const cardIds = colCards.map((c) => c.id);
                  return (
                    <SortableColumn
                      key={col.id}
                      id={col.id}
                      header={
                        colRename.id === col.id ? (
                          <div className="flex w-full items-center gap-2">
                            <input
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-sm"
                              value={colRename.title}
                              onChange={(e) => setColRename({ id: col.id, title: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  renameColumn.mutate({ columnId: col.id, title: colRename.title.trim() });
                                  setColRename({ id: null, title: "" });
                                }
                                if (e.key === "Escape") setColRename({ id: null, title: "" });
                              }}
                              autoFocus
                            />
                            <Button
                              variant="ghost"
                              onClick={() => {
                                renameColumn.mutate({ columnId: col.id, title: colRename.title.trim() });
                                setColRename({ id: null, title: "" });
                              }}
                            >
                              Save
                            </Button>
                          </div>
                        ) : (
                          <div className="flex w-full items-center justify-between gap-2">
                            <div className="text-sm font-semibold">{col.title}</div>
                            <Button
                              variant="ghost"
                              onClick={() => setColRename({ id: col.id, title: col.title })}
                            >
                              Rename
                            </Button>
                          </div>
                        )
                      }
                      body={
                        <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
                          <div className="space-y-2">
                            {colCards.map((card) => (
                              <SortableCard key={card.id} id={card.id} columnId={col.id}>
                                <CardItem card={card} onClick={() => setActiveCardId(card.id)} />
                              </SortableCard>
                            ))}
                          </div>
                        </SortableContext>
                      }
                      footer={
                        <div className="flex items-center gap-2">
                          <Button
                            className="w-full"
                            variant="ghost"
                            onClick={() => {
                              const title = prompt("Card title");
                              if (title) createCard.mutate({ columnId: col.id, title });
                            }}
                          >
                            + Add card
                          </Button>
                        </div>
                      }
                    />
                  );
                })}
              </div>
            </SortableContext>

            <DragOverlay>
              {/* Keep overlay minimal; dnd-kit handles ghosting */}
            </DragOverlay>
          </DndContext>
        </div>
      </div>

      <CardModal
        open={Boolean(activeCardId)}
        onClose={() => setActiveCardId(null)}
        boardId={boardId}
        card={activeCard}
        members={membersQ.data?.members ?? []}
      />
      <ShareDialog open={shareOpen} onClose={() => setShareOpen(false)} boardId={boardId} />
    </>
  );
}
