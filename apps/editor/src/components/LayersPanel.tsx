
import { useEditorStore } from "../store/EditorStore";
import { useShallow } from "zustand/react/shallow";
import { Eye, EyeSlash, Lock, LockSimpleOpen, Trash } from "@phosphor-icons/react";

export function LayersPanel() {
  const {
    elements,
    selectedIds,
    setSelectedIds,
    updateElement,
    removeElement,
    reorderLayers,
  } = useEditorStore(
    useShallow((state) => ({
      elements: state.elements,
      selectedIds: state.selectedIds,
      setSelectedIds: state.setSelectedIds,
      updateElement: state.updateElement,
      removeElement: state.removeElement,
      reorderLayers: state.reorderLayers,
    }))
  );

  // Sort components descending so that top layers appear on top of list
  const sortedElements = [...elements].sort((a, b) => b.zIndex - a.zIndex);

  const moveLayer = (currentIndex: number, direction: "up" | "down") => {
    const actualIndex = elements.findIndex((el) => el.id === sortedElements[currentIndex].id);
    const destinationIndex = direction === "up" ? actualIndex + 1 : actualIndex - 1;

    if (destinationIndex >= 0 && destinationIndex < elements.length) {
      reorderLayers(actualIndex, destinationIndex);
    }
  };

  return (
    <div className="h-48 w-full bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex flex-col z-10">
      <div className="h-8 border-b border-zinc-100 dark:border-zinc-800 px-4 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/50">
        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
          Layer Hierarchy Manager
        </span>
        <span className="text-[9px] font-mono text-zinc-400">{elements.length} Layers</span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
        {sortedElements.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs font-mono text-zinc-400">
            No active render layers
          </div>
        ) : (
          sortedElements.map((el, idx) => {
            const isSelected = selectedIds.includes(el.id);
            return (
              <div
                key={el.id}
                onClick={() => setSelectedIds([el.id])}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedIds([el.id]);
                  }
                }}
                aria-label={`Select layer ${el.name}`}
                className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all border ${
                  isSelected
                    ? "bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800/40"
                    : "border-transparent hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-mono text-zinc-400">#{el.zIndex}</span>
                  <span className="text-xs font-medium">{el.name}</span>
                </div>

                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    disabled={idx === 0}
                    onClick={() => moveLayer(idx, "up")}
                    className="w-10 h-10 flex items-center justify-center text-xs font-bold border border-zinc-200 rounded disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    aria-label="Move layer up"
                  >
                    ▲
                  </button>
                  <button
                    disabled={idx === sortedElements.length - 1}
                    onClick={() => moveLayer(idx, "down")}
                    className="w-10 h-10 flex items-center justify-center text-xs font-bold border border-zinc-200 rounded disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    aria-label="Move layer down"
                  >
                    ▼
                  </button>

                  {/* Visibility Button */}
                  <button
                    onClick={() => updateElement(el.id, { visible: !el.visible })}
                    className="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    aria-label={el.visible ? "Hide layer" : "Show layer"}
                  >
                    {el.visible ? <Eye size={18} /> : <EyeSlash size={18} />}
                  </button>

                  {/* Lock Button */}
                  <button
                    onClick={() => updateElement(el.id, { locked: !el.locked })}
                    className="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    aria-label={el.locked ? "Unlock layer" : "Lock layer"}
                  >
                    {el.locked ? <Lock size={18} /> : <LockSimpleOpen size={18} />}
                  </button>

                  {/* Delete Button */}
                  <button
                    onClick={() => removeElement(el.id)}
                    className="w-10 h-10 flex items-center justify-center text-rose-400 hover:text-rose-600"
                    aria-label="Delete layer"
                  >
                    <Trash size={18} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
