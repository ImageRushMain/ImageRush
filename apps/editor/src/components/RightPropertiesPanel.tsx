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
      handleBackgroundUrlChange(newUrl);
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
                  <label htmlFor="template-title" className="text-[10px] text-zinc-400 font-mono">Template Title</label>
                  <input id="template-title"
                    type="text"
                    value={templateTitle}
                    onChange={(e) => updateTemplateDetails({ title: e.target.value })}
                    className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs mt-1 text-neutral-primary dark:text-zinc-100 font-semibold"
                  />
                </div>

                <div>
                  <label htmlFor="template-category" className="text-[10px] text-zinc-400 font-mono">Template Category</label>
                  <select id="template-category"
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
              <label htmlFor="x-axis" className="text-[10px] text-zinc-400 font-mono">X Axis</label>
              <input id="x-axis"
                type="number"
                value={Math.round(selectedElement.x)}
                onChange={(e) => updateElement(selectedElement.id, { x: Number(e.target.value) })}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="y-axis" className="text-[10px] text-zinc-400 font-mono">Y Axis</label>
              <input id="y-axis"
                type="number"
                value={Math.round(selectedElement.y)}
                onChange={(e) => updateElement(selectedElement.id, { y: Number(e.target.value) })}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="width" className="text-[10px] text-zinc-400 font-mono">Width</label>
              <input id="width"
                type="number"
                value={Math.round(selectedElement.width)}
                onChange={(e) => updateElement(selectedElement.id, { width: Number(e.target.value) })}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="height" className="text-[10px] text-zinc-400 font-mono">Height</label>
              <input id="height"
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

      <div className="border-t border-zinc-100 dark:border-zinc-800 pt-6">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
          Style Attributes
        </h3>

        {selectedElement.type === "text" && (
          <div className="flex flex-col gap-4 mt-3">
            {/* Applied Preset Indicator */}
            <div className="flex items-center justify-between bg-zinc-550 dark:bg-zinc-800/30 p-2 rounded-lg border border-zinc-150 dark:border-zinc-800">
              <span className="text-[10px] text-zinc-400 font-mono font-semibold">Preset Model:</span>
              <span className="text-[10px] bg-indigo-50 dark:bg-zinc-700 px-2 py-0.5 rounded text-indigo-600 dark:text-indigo-400 font-bold font-mono">
                {selectedElement.properties.appliedPresetId || "Custom"}
              </span>
            </div>

            {/* Text Content */}
            <div>
              <label htmlFor="text-content" className="text-[10px] text-zinc-400 font-mono">Text Content</label>
              <textarea id="text-content"
                value={selectedElement.properties.textContent !== undefined ? selectedElement.properties.textContent : (selectedElement.properties.text || "")}
                onChange={(e) => handlePropertyChange("textContent", e.target.value)}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs"
              />
            </div>

            {/* Font Family selection */}
            <div>
              <label htmlFor="font-family" className="text-[10px] text-zinc-400 font-mono">Font Family</label>
              <select id="font-family"
                value={selectedElement.properties.textFont || selectedElement.properties.fontFamily || "Outfit"}
                onChange={(e) => handlePropertyChange("textFont", e.target.value)}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-semibold mt-1"
              >
                <option value="Outfit">Outfit</option>
                <option value="Arial">Arial</option>
                <option value="Courier New">Courier New</option>
                <option value="Times New Roman">Times New Roman</option>
                <option value="Georgia">Georgia</option>
              </select>
            </div>

            {/* Font Size */}
            <div>
              <label htmlFor="font-size" className="text-[10px] text-zinc-400 font-mono">
                Font Size: {selectedElement.properties.fontSize || 24}px
              </label>
              <input id="font-size"
                type="range"
                min="8"
                max="120"
                value={selectedElement.properties.fontSize || 24}
                onChange={(e) => handlePropertyChange("fontSize", Number(e.target.value))}
                onBlur={() => saveHistory()}
                className="w-full cursor-pointer accent-indigo-600 mt-1"
              />
            </div>

            {/* Fill Color */}
            <div>
              <label htmlFor="fill-color" className="text-[10px] text-zinc-400 font-mono">Fill Color</label>
              <input id="fill-color"
                type="color"
                value={selectedElement.properties.fontColor || selectedElement.properties.fill || "#ffffff"}
                onChange={(e) => handlePropertyChange("fontColor", e.target.value)}
                onBlur={() => saveHistory()}
                className="w-full h-8 rounded-lg cursor-pointer bg-transparent mt-1"
              />
            </div>

            {/* Letter Spacing */}
            <div>
              <label htmlFor="letter-spacing" className="text-[10px] text-zinc-400 font-mono">
                Letter Spacing: {selectedElement.properties.letterSpacing || 0}px
              </label>
              <input id="letter-spacing"
                type="range"
                min="-5"
                max="30"
                value={selectedElement.properties.letterSpacing || 0}
                onChange={(e) => handlePropertyChange("letterSpacing", Number(e.target.value))}
                onBlur={() => saveHistory()}
                className="w-full cursor-pointer accent-indigo-600 mt-1"
              />
            </div>

            {/* Text Effect Selection */}
            <div>
              <label htmlFor="text-effect" className="text-[10px] text-zinc-400 font-mono">Text Effect</label>
              <select id="text-effect"
                value={selectedElement.properties.textEffect || selectedElement.properties.shaderEffect || "none"}
                onChange={(e) => handlePropertyChange("textEffect", e.target.value)}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-semibold mt-1"
              >
                <option value="none">No Effect</option>
                <option value="3d_extrude">3D Extrusion Bevel</option>
                <option value="cinematic_glow">Cinematic Glow Shader</option>
              </select>
            </div>

            {/* Text Animation Selection */}
            <div>
              <label htmlFor="text-animation" className="text-[10px] text-zinc-400 font-mono">Text Animation / Transition</label>
              <select id="text-animation"
                value={selectedElement.properties.textAnimation || "none"}
                onChange={(e) => handlePropertyChange("textAnimation", e.target.value)}
                onBlur={() => saveHistory()}
                className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-semibold mt-1"
              >
                <option value="none">No Animation</option>
                <option value="vortex_cinematic_sequence">Vortex Cinematic Sequence</option>
              </select>
            </div>

            {/* 3D Extrusion Depth & Color Controls */}
            {selectedElement.properties.textEffect === "3d_extrude" && (
              <div className="flex flex-col gap-4 border-t border-zinc-100 dark:border-zinc-800 pt-4 mt-2">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500 font-mono">3D Extrusion Config</h4>
                <div>
                  <label htmlFor="extrusion-depth" className="text-[10px] text-zinc-400 font-mono">Extrusion Depth: {selectedElement.properties.extrusionDepth || 5}px</label>
                  <input id="extrusion-depth"
                    type="range"
                    min="1"
                    max="20"
                    value={selectedElement.properties.extrusionDepth || 5}
                    onChange={(e) => handlePropertyChange("extrusionDepth", Number(e.target.value))}
                    onBlur={() => saveHistory()}
                    className="w-full cursor-pointer accent-indigo-600 mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="extrusion-color" className="text-[10px] text-zinc-400 font-mono">Extrusion Color</label>
                  <input id="extrusion-color"
                    type="color"
                    value={selectedElement.properties.extrusionColor || "#4f46e5"}
                    onChange={(e) => handlePropertyChange("extrusionColor", e.target.value)}
                    onBlur={() => saveHistory()}
                    className="w-full h-8 rounded-lg cursor-pointer bg-transparent mt-1"
                  />
                </div>
              </div>
            )}

            {/* Cinematic Glow Config */}
            {selectedElement.properties.textEffect === "cinematic_glow" && (
              <div className="flex flex-col gap-4 border-t border-zinc-100 dark:border-zinc-800 pt-4 mt-2">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500 font-mono">Cinematic Glow Config</h4>
                <div>
                  <label htmlFor="glow-intensity" className="text-[10px] text-zinc-400 font-mono">Glow Intensity: {(selectedElement.properties.effectConfig?.glowIntensity ?? 1.5).toFixed(2)}</label>
                  <input id="glow-intensity"
                    type="range"
                    min="0.1"
                    max="5.0"
                    step="0.1"
                    value={selectedElement.properties.effectConfig?.glowIntensity ?? 1.5}
                    onChange={(e) => {
                      const currentConf = selectedElement.properties.effectConfig || {};
                      handlePropertyChange("effectConfig", { ...currentConf, glowIntensity: Number(e.target.value) });
                    }}
                    onBlur={() => saveHistory()}
                    className="w-full cursor-pointer accent-indigo-600 mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="edge-fringing" className="text-[10px] text-zinc-400 font-mono">Edge Fringing: {(selectedElement.properties.effectConfig?.edgeFringing ?? 0.2).toFixed(2)}</label>
                  <input id="edge-fringing"
                    type="range"
                    min="0.0"
                    max="1.0"
                    step="0.05"
                    value={selectedElement.properties.effectConfig?.edgeFringing ?? 0.2}
                    onChange={(e) => {
                      const currentConf = selectedElement.properties.effectConfig || {};
                      handlePropertyChange("effectConfig", { ...currentConf, edgeFringing: Number(e.target.value) });
                    }}
                    onBlur={() => saveHistory()}
                    className="w-full cursor-pointer accent-indigo-600 mt-1"
                  />
                </div>
                <div>
                  <label htmlFor="glow-color" className="text-[10px] text-zinc-400 font-mono">Glow Color</label>
                  <input id="glow-color"
                    type="color"
                    value={selectedElement.properties.effectColor || "#ff0000"}
                    onChange={(e) => handlePropertyChange("effectColor", e.target.value)}
                    onBlur={() => saveHistory()}
                    className="w-full h-8 rounded-lg cursor-pointer bg-transparent mt-1"
                  />
                </div>
              </div>
            )}

            {/* Vortex Cinematic Sequence Config */}
            {selectedElement.properties.textAnimation === "vortex_cinematic_sequence" && (
              <div className="flex flex-col gap-4 border-t border-zinc-100 dark:border-zinc-800 pt-4 mt-2">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500 font-mono">Vortex Sequence Config</h4>
                
                {(["trails", "shatter", "vortex", "reveal"] as const).map((sceneKey) => {
                  const scenes = selectedElement.properties.animationConfig?.scenes || {};
                  const scene = scenes[sceneKey] || {};
                  const isEnabled = scene.enabled ?? true;
                  const duration = scene.duration ?? (sceneKey === "trails" || sceneKey === "shatter" ? 1.0 : 0.5);
                  const defaultColor = sceneKey === "shatter" ? "#ff3333" : "#ff0000";
                  const color = scene.color || defaultColor;

                  const updateScene = (updates: Partial<typeof scene>) => {
                    const currentConf = selectedElement.properties.animationConfig || {};
                    const currentScenes = currentConf.scenes || {};
                    handlePropertyChange("animationConfig", {
                      ...currentConf,
                      scenes: {
                        ...currentScenes,
                        [sceneKey]: {
                          ...scene,
                          ...updates,
                        },
                      },
                    });
                  };

                  return (
                    <div key={sceneKey} className="bg-zinc-50 dark:bg-zinc-800/40 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold capitalize font-mono text-zinc-600 dark:text-zinc-300">{sceneKey} Phase</span>
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={(e) => updateScene({ enabled: e.target.checked })}
                          onBlur={() => saveHistory()}
                          className="w-3.5 h-3.5 cursor-pointer accent-indigo-600"
                        />
                      </div>
                      
                      {isEnabled && (
                        <div className="flex flex-col gap-2 mt-1">
                          <div>
                            <div className="flex justify-between text-[9px] text-zinc-400 font-mono">
                              <span>Duration</span>
                              <span>{duration.toFixed(1)}s</span>
                            </div>
                            <input
                              type="range"
                              min="0.1"
                              max="3.0"
                              step="0.1"
                              value={duration}
                              onChange={(e) => updateScene({ duration: Number(e.target.value) })}
                              onBlur={() => saveHistory()}
                              className="w-full h-1 cursor-pointer accent-indigo-600"
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] text-zinc-400 font-mono">Phase Color</span>
                            <input
                              type="color"
                              value={color}
                              onChange={(e) => updateScene({ color: e.target.value })}
                              onBlur={() => saveHistory()}
                              className="w-7 h-5 rounded cursor-pointer bg-transparent border-0"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Animation Config Panel (Speed) */}
            {((selectedElement.properties.textEffect !== "none" && selectedElement.properties.textEffect !== undefined) || (selectedElement.properties.textAnimation !== "none" && selectedElement.properties.textAnimation !== undefined)) && (
              <div className="flex flex-col gap-4 border-t border-zinc-100 dark:border-zinc-800 pt-4 mt-2">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Global Speed settings</h4>
                
                {/* Speed */}
                <div>
                  <label htmlFor="speed" className="text-[10px] text-zinc-400 font-mono">
                    Speed: {((selectedElement.properties.animationConfig?.speed ?? selectedElement.properties.speed) || 1.0).toFixed(1)}x
                  </label>
                  <input id="speed"
                    type="range"
                    min="0.1"
                    max="5.0"
                    step="0.1"
                    value={(selectedElement.properties.animationConfig?.speed ?? selectedElement.properties.speed) || 1.0}
                    onChange={(e) => {
                      const currentConf = selectedElement.properties.animationConfig || {};
                      handlePropertyChange("animationConfig", { ...currentConf, speed: Number(e.target.value) });
                    }}
                    onBlur={() => saveHistory()}
                    className="w-full cursor-pointer accent-indigo-600 mt-1"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {selectedElement.type === "shape" && (
          <div className="flex flex-col gap-4 mt-3">
            <div>
              <label htmlFor="shape-fill" className="text-[10px] text-zinc-400 font-mono">Shape Fill</label>
              <input id="shape-fill"
                type="color"
                value={selectedElement.properties.fill}
                onChange={(e) => handlePropertyChange("fill", e.target.value)}
                onBlur={() => saveHistory()}
                className="w-full h-8 rounded-lg cursor-pointer bg-transparent"
              />
            </div>

            <div>
              <label htmlFor="border-radius" className="text-[10px] text-zinc-400 font-mono">Border Radius</label>
              <input id="border-radius"
                type="range"
                min="0"
                max="100"
                value={selectedElement.properties.borderRadius}
                onChange={(e) => handlePropertyChange("borderRadius", Number(e.target.value))}
                onBlur={() => saveHistory()}
                className="w-full cursor-pointer accent-indigo-600"
              />
            </div>
          </div>
        )}

        {selectedElement.type.startsWith("background_") && (
          <div className="flex flex-col gap-4 mt-3">
            {selectedElement.type === "background_solid" && (
              <>
                <div>
                  <label htmlFor="solid-color-fill" className="text-[10px] text-zinc-400 font-mono">Solid Color Fill</label>
                  <input id="solid-color-fill"
                    type="color"
                    value={selectedElement.properties.fill || "#18181b"}
                    onChange={(e) => handlePropertyChange("fill", e.target.value)}
                    className="w-full h-8 rounded-lg cursor-pointer bg-transparent mt-1"
                  />
                </div>
                <div className="mt-1">
                  <label htmlFor="shader-effect" className="text-[10px] text-zinc-400 font-mono">Shader Effect</label>
                  <select id="shader-effect"
                    value={selectedElement.properties.shaderEffect || "none"}
                    onChange={(e) => handlePropertyChange("shaderEffect", e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-2 text-xs font-semibold mt-1"
                  >
                    {SHADER_OPTIONS.map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {selectedElement.type === "background_image" && (
              <div>
                <button
                  onClick={handleUploadImage}
                  className="w-full bg-zinc-800 border border-zinc-700 text-zinc-100 hover:bg-zinc-700 transition-colors py-2 rounded-lg text-xs font-bold font-mono uppercase tracking-widest mt-2"
                >
                  Upload / Replace Image
                </button>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  style={{ display: "none" }}
                  onChange={handleFileChange}
                />
              </div>
            )}

            {/* Animated & Speed */}
            <div className="border-t border-zinc-100 dark:border-zinc-800 pt-4 mt-2">
              <div className="flex items-center justify-between">
                <label htmlFor="bg-animate-checkbox" className="text-[10px] text-zinc-400 font-mono">Animate Background</label>
                <input id="animate-background"
                  id="bg-animate-checkbox"
                  type="checkbox"
                  checked={selectedElement.properties.animated || false}
                  onChange={(e) => handlePropertyChange("animated", e.target.checked)}
                  className="w-4 h-4 cursor-pointer accent-indigo-600"
                />
              </div>

              {(selectedElement.properties.animated || selectedElement.properties.shaderEffect && selectedElement.properties.shaderEffect !== "none") && (
                <div className="mt-3">
                  <label htmlFor="bg-speed-range" className="text-[10px] text-zinc-400 font-mono">
                    Animation Speed: {(selectedElement.properties.speed ?? 1.0).toFixed(1)}x
                  </label>
                  <input id="speed"
                    id="bg-speed-range"
                    type="range"
                    min="0.1"
                    max="5.0"
                    step="0.1"
                    value={selectedElement.properties.speed ?? 1.0}
                    onChange={(e) => handlePropertyChange("speed", Number(e.target.value))}
                    className="w-full cursor-pointer accent-indigo-600 mt-1"
                  />
                </div>
              )}
            </div>

            {/* 10 Color Matrix & Opacity Properties */}
            <div className="border-t border-zinc-100 dark:border-zinc-800 pt-4 mt-2 flex flex-col gap-4">
              <h4 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Filters</h4>

              {/* Opacity */}
              <div>
                <label htmlFor="opacity" className="text-[10px] text-zinc-400 font-mono">
                  Opacity: {Math.round((selectedElement.properties.opacity ?? 1.0) * 100)}%
                </label>
                <input id="opacity"
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={selectedElement.properties.opacity ?? 1.0}
                  onChange={(e) => handlePropertyChange("opacity", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>

              {/* Brightness */}
              <div>
                <label htmlFor="brightness" className="text-[10px] text-zinc-400 font-mono">
                  Brightness: {Math.round((selectedElement.properties.brightness ?? 1.0) * 100)}%
                </label>
                <input id="brightness"
                  type="range"
                  min="0.0"
                  max="2.0"
                  step="0.05"
                  value={selectedElement.properties.brightness ?? 1.0}
                  onChange={(e) => handlePropertyChange("brightness", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>

              {/* Contrast */}
              <div>
                <label htmlFor="contrast" className="text-[10px] text-zinc-400 font-mono">
                  Contrast: {Math.round((selectedElement.properties.contrast ?? 1.0) * 100)}%
                </label>
                <input id="contrast"
                  type="range"
                  min="0.0"
                  max="2.0"
                  step="0.05"
                  value={selectedElement.properties.contrast ?? 1.0}
                  onChange={(e) => handlePropertyChange("contrast", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>

              {/* Saturation */}
              <div>
                <label htmlFor="saturation" className="text-[10px] text-zinc-400 font-mono">
                  Saturation: {Math.round((selectedElement.properties.saturation ?? 1.0) * 100)}%
                </label>
                <input id="saturation"
                  type="range"
                  min="0.0"
                  max="2.0"
                  step="0.05"
                  value={selectedElement.properties.saturation ?? 1.0}
                  onChange={(e) => handlePropertyChange("saturation", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>

              {/* Hue */}
              <div>
                <label htmlFor="hue-rotation" className="text-[10px] text-zinc-400 font-mono">
                  Hue Rotation: {selectedElement.properties.hue ?? 0}°
                </label>
                <input id="hue-rotation"
                  type="range"
                  min="0"
                  max="360"
                  step="5"
                  value={selectedElement.properties.hue ?? 0}
                  onChange={(e) => handlePropertyChange("hue", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>

              {/* Blur */}
              <div>
                <label htmlFor="blur" className="text-[10px] text-zinc-400 font-mono">
                  Blur: {selectedElement.properties.blur ?? 0}px
                </label>
                <input id="blur"
                  type="range"
                  min="0"
                  max="20"
                  step="1"
                  value={selectedElement.properties.blur ?? 0}
                  onChange={(e) => handlePropertyChange("blur", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>

              {/* Grayscale */}
              <div>
                <label htmlFor="grayscale" className="text-[10px] text-zinc-400 font-mono">
                  Grayscale: {Math.round((selectedElement.properties.grayscale ?? 0) * 100)}%
                </label>
                <input id="grayscale"
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={selectedElement.properties.grayscale ?? 0}
                  onChange={(e) => handlePropertyChange("grayscale", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>

              {/* Sepia */}
              <div>
                <label htmlFor="sepia" className="text-[10px] text-zinc-400 font-mono">
                  Sepia: {Math.round((selectedElement.properties.sepia ?? 0) * 100)}%
                </label>
                <input id="sepia"
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={selectedElement.properties.sepia ?? 0}
                  onChange={(e) => handlePropertyChange("sepia", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>

              {/* Invert */}
              <div>
                <label htmlFor="invert" className="text-[10px] text-zinc-400 font-mono">
                  Invert Colors: {Math.round((selectedElement.properties.invert ?? 0) * 100)}%
                </label>
                <input id="invert"
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={selectedElement.properties.invert ?? 0}
                  onChange={(e) => handlePropertyChange("invert", Number(e.target.value))}
                  className="w-full cursor-pointer accent-indigo-600 mt-1"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
