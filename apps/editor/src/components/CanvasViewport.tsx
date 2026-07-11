import { useEffect, useRef } from "react";
import { useEditorStore } from "../store/EditorStore";
import { PixiCanvasEngine } from "../engine/PixiCanvasEngine";

export function CanvasViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const setZoom = useEditorStore((state) => state.setZoom);
  const setPan = useEditorStore((state) => state.setPan);
  const canvasWidth = useEditorStore((state) => state.canvasWidth);
  const canvasHeight = useEditorStore((state) => state.canvasHeight);
  const setSelectedIds = useEditorStore((state) => state.setSelectedIds);
  const fitToContainer = useEditorStore((state) => state.fitToContainer);

  const engineRef = useRef<PixiCanvasEngine | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        fitToContainer(width, height);
      }
    });

    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [fitToContainer, canvasWidth, canvasHeight]);

  useEffect(() => {
    let engine: PixiCanvasEngine | null = null;

    if (canvasContainerRef.current && containerRef.current) {
      engine = new PixiCanvasEngine({
        canvasContainer: canvasContainerRef.current,
        container: containerRef.current,
        width: canvasWidth,
        height: canvasHeight,
        zoom: useEditorStore.getState().zoom,
        panX: useEditorStore.getState().panX,
        panY: useEditorStore.getState().panY,
        onSelectionChange: (ids) => {
          setSelectedIds(ids);
        },
        onViewportChange: (newZoom, newPanX, newPanY) => {
          setZoom(newZoom);
          setPan(newPanX, newPanY);
        },
      });

      engineRef.current = engine;
      engine.initialize();
    }

    return () => {
      engineRef.current = null;
      if (engine) {
        engine.destroy();
      }
    };
  }, [canvasWidth, canvasHeight, setSelectedIds, setZoom, setPan]);

  useEffect(() => {
    const unsubscribe = useEditorStore.subscribe(
      (state) => ({ zoom: state.zoom, panX: state.panX, panY: state.panY }),
      ({ zoom, panX, panY }) => {
        const engine = engineRef.current;
        if (!engine || !engine.viewportManager) return;
        if (Math.abs(engine.viewportManager.zoom - zoom) > 0.0001) {
          engine.viewportManager.setZoom(zoom);
        }
        if (Math.abs(engine.viewportManager.panX - panX) > 0.0001 || Math.abs(engine.viewportManager.panY - panY) > 0.0001) {
          engine.viewportManager.setPan(panX, panY);
        }
      },
      {
        fireImmediately: false,
        equalityFn: (a, b) => a.zoom === b.zoom && a.panX === b.panX && a.panY === b.panY,
      }
    );
    return () => unsubscribe();
  }, []);

  return (
    <div
      ref={containerRef}
      className="flex-1 w-full h-full relative overflow-hidden select-none cursor-grab active:cursor-grabbing"
    >
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#1f2937_1px,transparent_1px),linear-gradient(to_bottom,#1f2937_1px,transparent_1px)] bg-[size:24px_24px] opacity-40 pointer-events-none" />

      <div ref={canvasContainerRef} className="absolute inset-0 block shadow-2xl" />
    </div>
  );
}
