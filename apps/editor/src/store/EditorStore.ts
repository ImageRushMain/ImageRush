import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

export interface CanvasElement {
  id: string;
  type: "text" | "image" | "shape" | "background_solid" | "background_image" | "background_pattern" | "background_shader";
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  properties: Record<string, any>;
}

export interface HistoryEntry {
  elements: CanvasElement[];
  selectedIds: string[];
}

export interface EditorState {
  elements: CanvasElement[];
  selectedIds: string[];
  history: HistoryEntry[];
  historyIndex: number;
  zoom: number;
  panX: number;
  panY: number;
  canvasWidth: number;
  canvasHeight: number;
  activeTool: string;
  isPreloading: boolean;
  isExporting: boolean;
  templateId: string | null;
  templateTitle: string;
  templateCategory: string;
  isAdmin: boolean;
  isPremium: boolean;
  credits: number;
  previewFormat: "png" | "gif" | "video";
  uploadedBackgrounds: string[];
  hasUploadedThisSession: boolean;
}

export interface EditorActions {
  setElements: (elements: CanvasElement[]) => void;
  addElement: (element: Omit<CanvasElement, "zIndex">) => void;
  updateElement: (id: string, updates: Partial<CanvasElement>) => void;
  removeElement: (id: string) => void;
  setSelectedIds: (ids: string[]) => void;
  clearSelection: () => void;
  undo: () => void;
  redo: () => void;
  saveHistory: () => void;
  setZoom: (zoom: number) => void;
  setPan: (x: number, y: number) => void;
  setCanvasSize: (width: number, height: number) => void;
  fitToContainer: (containerWidth: number, containerHeight: number) => void;
  setActiveTool: (tool: string) => void;
  setPreloading: (preloading: boolean) => void;
  setExporting: (exporting: boolean) => void;
  reorderLayers: (startIndex: number, endIndex: number) => void;
  setTemplateDetails: (details: { id: string | null; title: string; category: string; isAdmin: boolean }) => void;
  updateTemplateDetails: (updates: Partial<{ title: string; category: string }>) => void;
  setPremium: (isPremium: boolean) => void;
  setCredits: (credits: number) => void;
  setPreviewFormat: (format: "png" | "gif" | "video") => void;
  addUploadedBackground: (url: string) => void;
}

export type EditorStore = EditorState & EditorActions;

let historyDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export const useEditorStore = create<EditorStore>()(
  subscribeWithSelector((set, get) => ({
    elements: [],
    selectedIds: [],
    history: [{ elements: [], selectedIds: [] }],
    historyIndex: 0,
    zoom: 1.0,
    panX: 0,
    panY: 0,
    canvasWidth: 1920,
    canvasHeight: 1080,
    activeTool: "select",
    isPreloading: false,
    isExporting: false,
    templateId: null,
    templateTitle: "Untitled Template",
    templateCategory: "display",
    isAdmin: false,
    isPremium: false,
    credits: 0,
    previewFormat: "video",
    uploadedBackgrounds: [],
    hasUploadedThisSession: false,

    setPremium: (isPremium) => set({ isPremium }),
    setCredits: (credits) => set({ credits }),
    setPreviewFormat: (previewFormat) => set({ previewFormat }),
    addUploadedBackground: (url) => set((state) => ({
      uploadedBackgrounds: [...state.uploadedBackgrounds, url],
      hasUploadedThisSession: true
    })),

    setTemplateDetails: (details) => set({
      templateId: details.id,
      templateTitle: details.title,
      templateCategory: details.category,
      isAdmin: details.isAdmin,
    }),

    updateTemplateDetails: (updates) => set((state) => ({
      templateTitle: updates.title !== undefined ? updates.title : state.templateTitle,
      templateCategory: updates.category !== undefined ? updates.category : state.templateCategory,
    })),

    setElements: (elements) => {
      set({ elements });
      get().saveHistory();
    },

    addElement: (element) => {
      const { elements } = get();
      const zIndex = elements.length > 0 ? Math.max(...elements.map((e) => e.zIndex)) + 1 : 0;
      const newElement: CanvasElement = { ...element, zIndex };
      set({ elements: [...elements, newElement], selectedIds: [newElement.id] });
      get().saveHistory();
    },

    updateElement: (id, updates) => {
      const { elements } = get();
      const updated = elements.map((el) => {
        if (el.id === id) {
          if (el.locked && (updates.x !== undefined || updates.y !== undefined || updates.width !== undefined || updates.height !== undefined || updates.rotation !== undefined)) {
            return el; // Prevent transform updates if locked
          }
          
          let newProperties = el.properties;
          if (updates.properties) {
            const props = updates.properties;
            newProperties = { ...el.properties, ...props };
            
            // Check if any independent text property changed
            const textKeys = [
              'textContent', 'textFont', 'fontSize', 'fontColor',
              'letterSpacing', 'textEffect', 'effectColor', 'textAnimation', 'animationConfig'
            ];
            const hasChanged = textKeys.some(
              (key) => props[key] !== undefined && props[key] !== el.properties[key]
            );
            if (hasChanged && el.type === "text") {
              newProperties.appliedPresetId = 'Custom';
            }
          }
          
          return { ...el, ...updates, properties: newProperties };
        }
        return el;
      });
      set({ elements: updated });
      
      if (historyDebounceTimer) {
        clearTimeout(historyDebounceTimer);
      }
      historyDebounceTimer = setTimeout(() => {
        get().saveHistory();
      }, 300);
    },

    removeElement: (id) => {
      const { elements, selectedIds } = get();
      set({
        elements: elements.filter((el) => el.id !== id),
        selectedIds: selectedIds.filter((selId) => selId !== id),
      });
      get().saveHistory();
    },

    setSelectedIds: (ids) => {
      set({ selectedIds: ids });
    },

    clearSelection: () => set({ selectedIds: [] }),

    saveHistory: () => {
      if (historyDebounceTimer) {
        clearTimeout(historyDebounceTimer);
        historyDebounceTimer = null;
      }
      const { elements, selectedIds, history, historyIndex } = get();
      const MAX_HISTORY = 50;
      const newHistory = history.slice(0, historyIndex + 1);
      
      // Deep clone elements to prevent reference mutations
      const copiedElements = structuredClone(elements);
      const copiedSelectedIds = [...selectedIds];

      let nextHistory = [...newHistory, { elements: copiedElements, selectedIds: copiedSelectedIds }];
      if (nextHistory.length > MAX_HISTORY) {
        nextHistory = nextHistory.slice(nextHistory.length - MAX_HISTORY);
      }

      set({
        history: nextHistory,
        historyIndex: nextHistory.length - 1,
      });
    },

    undo: () => {
      if (historyDebounceTimer) clearTimeout(historyDebounceTimer);
      const { history, historyIndex } = get();
      if (historyIndex > 0) {
        const nextIndex = historyIndex - 1;
        const nextEntry = history[nextIndex];
        const nextElements = structuredClone(nextEntry.elements);
        set({
          elements: nextElements,
          historyIndex: nextIndex,
          selectedIds: nextEntry.selectedIds ? [...nextEntry.selectedIds] : [],
        });
      }
    },

    redo: () => {
      if (historyDebounceTimer) clearTimeout(historyDebounceTimer);
      const { history, historyIndex } = get();
      if (historyIndex < history.length - 1) {
        const nextIndex = historyIndex + 1;
        const nextEntry = history[nextIndex];
        const nextElements = structuredClone(nextEntry.elements);
        set({
          elements: nextElements,
          historyIndex: nextIndex,
          selectedIds: nextEntry.selectedIds ? [...nextEntry.selectedIds] : [],
        });
      }
    },

    setZoom: (zoom) => {
      const boundedZoom = Math.max(0.1, Math.min(5.0, zoom));
      set({ zoom: boundedZoom });
    },

    setPan: (panX, panY) => set({ panX, panY }),

    setCanvasSize: (canvasWidth, canvasHeight) => set({ canvasWidth, canvasHeight }),

    fitToContainer: (containerWidth, containerHeight) => {
      const { canvasWidth, canvasHeight } = get();
      if (!canvasWidth || !canvasHeight) return;
      const widthRatio = (containerWidth * 0.85) / canvasWidth;
      const heightRatio = (containerHeight * 0.85) / canvasHeight;
      const calculatedZoom = Math.min(widthRatio, heightRatio, 1.0);
      const zoom = Math.max(0.1, Math.min(5.0, calculatedZoom));
      const panX = (containerWidth - canvasWidth * zoom) / 2;
      const panY = (containerHeight - canvasHeight * zoom) / 2;
      set({ zoom, panX, panY });
    },

    setActiveTool: (activeTool) => set({ activeTool }),

    setPreloading: (isPreloading) => set({ isPreloading }),

    setExporting: (isExporting) => set({ isExporting }),

    reorderLayers: (startIndex, endIndex) => {
      const { elements } = get();
      const result = Array.from(elements);
      const [removed] = result.splice(startIndex, 1);
      result.splice(endIndex, 0, removed);

      // Reassign sequential zIndex values to lock dynamic layer orders
      const updated = result.map((el, index) => ({
        ...el,
        zIndex: index,
      }));

      set({ elements: updated });
      get().saveHistory();
    },
  }))
);
