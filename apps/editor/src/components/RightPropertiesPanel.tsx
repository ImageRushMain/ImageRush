import React, { useState, useRef } from "react";
import { deductCredits } from "../lib/api";
import { useEditorStore } from "../store/EditorStore";
import { supabase } from "../lib/supabase";

export const SHADER_OPTIONS = [
  { id: "none", label: "No Effect" },
  { id: "neon_glow", label: "Neon Glow" },
  { id: "glitch", label: "Glitch Disruption" },
  { id: "path_warp", label: "Fluid Ink Wave" },
  { id: "chroma_shift", label: "Chroma-Shift Aberration" },
];

export function RightPropertiesPanel() {
  const selectedElement = useEditorStore((state) =>
    state.elements.find((el) => state.selectedIds.includes(el.id))
  );
  const updateElement = useEditorStore((state) => state.updateElement);
  const saveHistory = useEditorStore((state) => state.saveHistory);


  const templateId = useEditorStore((state) => state.templateId);
  const templateTitle = useEditorStore((state) => state.templateTitle);
  const templateCategory = useEditorStore((state) => state.templateCategory);
  const isAdmin = useEditorStore((state) => state.isAdmin);
  const isPremium = useEditorStore((state) => state.isPremium);
  const updateTemplateDetails = useEditorStore((state) => state.updateTemplateDetails);

  const handleBackgroundUrlChange = (url: string) => {
    if (!url) {
      handlePropertyChange("url", "");
      return;
    }

    if (isPremium || isAdmin) {
      handlePropertyChange("url", url);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (img.width > 1920 || img.height > 1080) {
        alert("Standard Plan Restriction: Background images cannot exceed 1920x1080. Upgrade plan for higher limits.");
        return;
      }
      handlePropertyChange("url", url);
    };
    img.onerror = () => {
      // Allow fallback if CORS prevents dimensions verification
      handlePropertyChange("url", url);
    };
    img.src = url;
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadImage = async () => {
    try {
      if (!isAdmin) {
        if (!window.confirm("Warning: Uploading a custom background deducts 10 credits from your balance. Proceed?")) {
          return;
        }
        const res = await deductCredits(10, "Upload custom image background");
        if (!res.success) throw new Error(res.error?.message || "Failed to deduct credits");
      }
      fileInputRef.current?.click();
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const newUrl = URL.createObjectURL(file);
      handlePropertyChange("url", newUrl);
    }
    if (e.target) {
        e.target.value = "";
    }
  };

  const [isSaving, setIsSaving] = useState(false);

  const handleSaveTemplateDetails = async () => {
    if (!templateId) return;
    setIsSaving(true);
    try {
      const elements = useEditorStore.getState().elements;
      const { error } = await supabase.from("templates")
        .update({
          title: templateTitle,
          category: templateCategory,
          canvas_json: { layers: elements }
        })
        .eq("id", templateId);

      if (error) throw error;
      alert("Template updated successfully in database!");
    } catch (err) {
      console.error(err);
      alert("Failed to update template record.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!selectedElement) {
    return (
      <div className="w-80 h-full bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 p-6 flex flex-col gap-6 z-20 overflow-y-auto">
        <div className="text-zinc-500 text-sm text-center mt-10">Select an element to edit properties</div>

            {/* Template Admin Settings */}
            {isAdmin && templateId && (
              <div className="border-t border-zinc-100 dark:border-zinc-800 pt-6 mt-4 flex flex-col gap-4">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500 font-mono">
                  Admin Template Config
                </h4>

                <div>
                  <label className="text-[10px] text-zinc-400 font-mono">Template Title</label>
                  <input
                    type="text"
                    value={templateTitle}
                    onChange={(e) => updateTemplateDetails({ title: e.target.value })}
                    className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs mt-1 text-neutral-primary dark:text-zinc-100 font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-zinc-400 font-mono">Template Category</label>
                  <select
                    value={templateCategory}
                    onChange={(e) => updateTemplateDetails({ category: e.target.value })}
                    className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-semibold mt-1 text-neutral-primary dark:text-zinc-100"
                  >
                    <option value="display">Display Banners</option>
                    <option value="social">Social Media</option>
                    <option value="3d">3D Materials</option>
                    <option value="experimental">Experimental</option>
                  </select>
                </div>

                <button
                  onClick={handleSaveTemplateDetails}
                  disabled={isSaving}
                  className="w-full bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors py-2 rounded-xl text-xs font-bold font-mono uppercase tracking-widest mt-2"
                >
                  {isSaving ? "Saving..." : "Save Template"}
                </button>
              </div>
            )}
      </div>
    );
  }

  const handlePropertyChange = (key: string, value: any) => {
    updateElement(selectedElement.id, {
      properties: {
        ...selectedElement.properties,
        [key]: value,
      },
    });
  };

  return (
    <div className="w-80 h-full bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 p-6 flex flex-col gap-6 z-20 overflow-y-auto">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
          {selectedElement.type.startsWith("background_") ? "Canvas Background" : "Transform"}
        </h3>
        {selectedElement.type.startsWith("background_") && (
          <div className="mt-2 text-[10px] font-mono text-zinc-300 font-bold uppercase tracking-wider">
            {selectedElement.type === "background_solid" && "Solid Color"}
            {selectedElement.type === "background_image" && "Image"}
          </div>
        )}
        {!selectedElement.type.startsWith("background_") && (
          <div className="grid grid-cols-2 gap-4 mt-3">
            <div>
              <label className="text-[10px] text-zinc-400 font-mono">X Axis</label>
              <input
                type="number"
                value={Math.round(selectedElement.x)}
                onChange={(e) => updateElement(selectedElement.id, { x: Number(e.target.value) })}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 font-mono">Y Axis</label>
              <input
                type="number"
                value={Math.round(selectedElement.y)}
                onChange={(e) => updateElement(selectedElement.id, { y: Number(e.target.value) })}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 font-mono">Width</label>
              <input
                type="number"
                value={Math.round(selectedElement.width)}
                onChange={(e) => updateElement(selectedElement.id, { width: Number(e.target.value) })}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 font-mono">Height</label>
              <input
                type="number"
                value={Math.round(selectedElement.height)}
                onChange={(e) => updateElement(selectedElement.id, { height: Number(e.target.value) })}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-mono"
              />
            </div>
          </div>
        )}
      </div>
