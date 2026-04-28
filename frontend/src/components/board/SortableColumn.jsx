import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useDroppable } from "@dnd-kit/core";

export default function SortableColumn({ id, header, body, footer }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    data: { type: "column", columnId: id }
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `column-drop:${id}`,
    data: { type: "column-drop", columnId: id }
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`w-80 shrink-0 rounded-2xl border border-slate-800 bg-slate-950 ${
        isDragging ? "opacity-70" : ""
      }`}
    >
      <div
        className="flex cursor-grab items-center justify-between border-b border-slate-800 px-3 py-2 active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        {header}
      </div>
      <div ref={setDropRef} className={`px-2 py-2 ${isOver ? "bg-slate-900/20" : ""}`}>
        {body}
      </div>
      <div className="border-t border-slate-800 px-3 py-2">{footer}</div>
    </div>
  );
}
