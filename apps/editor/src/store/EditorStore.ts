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
    history: [{ elements: [] }],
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
