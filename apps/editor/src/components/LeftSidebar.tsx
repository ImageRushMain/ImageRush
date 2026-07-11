import { useState, useEffect, useRef } from "react";
import { useEditorStore } from "../store/EditorStore";
import { supabase } from "../lib/supabase";
import {
  TextT,
  CloudArrowUp,
  FolderSimple,
} from "@phosphor-icons/react";
import { motion, AnimatePresence } from "framer-motion";
import { deductCredits } from "../lib/api";

const SIDEBAR_ITEMS = [
  { id: "templates", label: "Templates", icon: FolderSimple },
  { id: "assets", label: "Assets", icon: TextT },
  { id: "upload", label: "Upload", icon: CloudArrowUp },
];



export function LeftSidebar() {
  const activeTool = useEditorStore((state) => state.activeTool);
  const setActiveTool = useEditorStore((state) => state.setActiveTool);
  const addElement = useEditorStore((state) => state.addElement);
  const isPremiumUser = useEditorStore((state) => state.isPremium);
  const isAdminUser = useEditorStore((state) => state.isAdmin);
  
  const addUploadedBackground = useEditorStore((state) => state.addUploadedBackground);
  const updateElement = useEditorStore((state) => state.updateElement);
  const uploadedBackgrounds = useEditorStore((state) => state.uploadedBackgrounds);

  const [panelOpen, setPanelOpen] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  
  
  const [textPresets, setTextPresets] = useState<any[]>([]);
  const [loadingTextPresets, setLoadingTextPresets] = useState(false);
  const [isUploadingBackground, setIsUploadingBackground] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadTextPresets() {
      if (activeTool === "assets") {
        setLoadingTextPresets(true);
        try {
          const { data, error } = await supabase
            .from("text_presets")
            .select("*");

          if (!isMounted) return;
          if (error) throw error;
          if (data && data.length > 0) {
            setTextPresets(
              data.map((p: any) => ({
                id: p.id,
                label: p.name,
                description: p.effects_json?.description || "Text Preset",
                properties: {
                  textContent: p.name,
                  textFont: p.font_family,
                  fontSize: p.font_size,
                  fontColor: p.fill_color,
                  fontWeight: p.font_weight,
                  ...(typeof p.effects_json === 'string' ? JSON.parse(p.effects_json) : p.effects_json)
                }
              }))
            );
          } else {
            setTextPresets([
  {
    id: "heading",
    label: "Standard Heading",
    description: "Large bold typography",
    properties: {
      textContent: "Heading Text Here",
      textFont: "Outfit",
      fontSize: 64,
      fontColor: "#ffffff",
      fontWeight: "bold",
    }
  },
  {
    id: "tpl-plasma-vortex",
    label: "Plasma Vortex",
    description: "Cinematic 4-stage plasma burst sequence",
    properties: {
      textContent: "PLASMA VORTEX",
      textFont: "Outfit",
      fontSize: 100,
      fontColor: "#ffffff",
      fontWeight: "bold",
      letterSpacing: 2,
      align: "center",
      textEffect: "cinematic_glow",
      effectColor: "#ff0000",
      effectConfig: { glowIntensity: 1.5, edgeFringing: 0.2 },
      textAnimation: "vortex_cinematic_sequence",
      animationConfig: {
        speed: 1.0,
        loop: true,
        scenes: {
          trails: { enabled: true, duration: 1.0, color: "#ff0000" },
          shatter: { enabled: true, duration: 1.0, color: "#ff3333" },
          vortex: { enabled: true, duration: 0.5, color: "#ff0000" },
          reveal: { enabled: true, duration: 0.5, color: "#ff0000" }
        }
      }
    }
  }
]);
          }
        } catch (err) {
          if (!isMounted) return;
          console.error("Failed to load text presets:", err);
          setTextPresets([
  {
    id: "heading",
    label: "Standard Heading",
    description: "Large bold typography",
    properties: {
      textContent: "Heading Text Here",
      textFont: "Outfit",
      fontSize: 64,
      fontColor: "#ffffff",
      fontWeight: "bold",
    }
  },
  {
    id: "tpl-plasma-vortex",
    label: "Plasma Vortex",
    description: "Cinematic 4-stage plasma burst sequence",
    properties: {
      textContent: "PLASMA VORTEX",
      textFont: "Outfit",
      fontSize: 100,
      fontColor: "#ffffff",
      fontWeight: "bold",
      letterSpacing: 2,
      align: "center",
      textEffect: "cinematic_glow",
      effectColor: "#ff0000",
      effectConfig: { glowIntensity: 1.5, edgeFringing: 0.2 },
      textAnimation: "vortex_cinematic_sequence",
      animationConfig: {
        speed: 1.0,
        loop: true,
        scenes: {
          trails: { enabled: true, duration: 1.0, color: "#ff0000" },
          shatter: { enabled: true, duration: 1.0, color: "#ff3333" },
          vortex: { enabled: true, duration: 0.5, color: "#ff0000" },
          reveal: { enabled: true, duration: 0.5, color: "#ff0000" }
        }
      }
    }
  }
]);
        } finally {
          if (isMounted) setLoadingTextPresets(false);
        }
      }
    }
    loadTextPresets();
    return () => { isMounted = false; };
  }, [activeTool]);

  const [templates, setTemplates] = useState<any[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadTemplates() {
      if (activeTool === "templates") {
        setLoadingTemplates(true);
        try {
          const { data, error } = await supabase
            .from("templates")
            .select("id, title, canvas_json, visibility_tier")
            .eq("is_public", true);

          if (!isMounted) return;
          if (error) throw error;
          if (data) {
            setTemplates(
              data.map((t: any) => ({
                id: t.id,
                title: t.title,
                visibility_tier: t.visibility_tier || "all",
                url: t.canvas_json?.background?.url || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150"
              }))
            );
          }
        } catch (err: any) {
          if (!isMounted) return;
          console.error("Failed to load templates:", err);
          setTemplates([
            {
              id: "8c9c0c1b-f728-4ad0-bb2e-744043b44b82",
              title: "Plasma Vortex Charge",
              visibility_tier: "all",
              url: "/assets/dark_sky_background.png"
            },
            {
              id: "blank-yt-thumbnail",
              title: "Blank YouTube Thumbnail",
              visibility_tier: "all",
              url: "https://images.unsplash.com/photo-1618005198143-e528346d9a59?w=150"
            },
            {
              id: "blank-insta-post",
              title: "Blank Instagram Post",
              visibility_tier: "all",
              url: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=150"
            },
            {
              id: "blank-tiktok-bg",
              title: "Blank TikTok Background",
              visibility_tier: "all",
              url: "https://images.unsplash.com/photo-1618005198143-e528346d9a59?w=150"
            }
          ]);
        } finally {
          if (isMounted) setLoadingTemplates(false);
        }
      }
    }
    loadTemplates();
    return () => { isMounted = false; };
  }, [activeTool]);

  const handleToolSelect = (toolId: string) => {
    if (activeTool === toolId && panelOpen) {
      setPanelOpen(false);
      setActiveTool("select");
    } else {
      setActiveTool(toolId);
      setPanelOpen(true);
    }
  };

  const handleAddTextElement = (presetId: string, label: string, initialProps: Record<string, any>) => {
    addElement({
      id: crypto.randomUUID(),
      type: "text",
      name: label,
      x: 100,
      y: 100,
      width: presetId === "heading" ? 600 : 400,
      height: presetId === "heading" ? 100 : 50,
      rotation: 0,
      opacity: 1.0,
      locked: false,
      visible: true,
      properties: {
        textContent: initialProps.textContent || "Text Here",
        textFont: initialProps.textFont || "Outfit",
        fontSize: initialProps.fontSize || 24,
        fontColor: initialProps.fontColor || "#ffffff",
        letterSpacing: initialProps.letterSpacing || 0,
        textEffect: initialProps.textEffect || "none",
        effectColor: initialProps.effectColor || "#4f46e5",
        textAnimation: initialProps.textAnimation || "none",
        animationConfig: initialProps.animationConfig || { speed: 1.0 },
        appliedPresetId: presetId,
        fontWeight: initialProps.fontWeight || "normal",
        align: "left",
        ...initialProps
      },
    });
  };

  const handleUploadClick = () => {
    if (isAdminUser) {
      fileInputRef.current?.click();
    } else {
      const proceed = window.confirm("Warning: Uploading a custom background costs 10 credits. Do you want to proceed?");
      if (proceed) {
        fileInputRef.current?.click();
      }
    }
  };

  const handleBackgroundUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Non-admin users are charged 10 credits per upload (admins upload free).
      // NOTE: this does NOT upload to any server. The file is converted to a
      // session-only blob: URL (URL.createObjectURL) per PRD §5 "Zero Server
      // Storage Policy" — it exists only in this tab's memory and disappears on
      // reload, exactly as the on-screen caution tag claims. Permanent template
      // backgrounds are written into canvas_json by the Publish flow, not here.
      if (!isAdminUser) {
        try {
          const res = await deductCredits(10.0, "Custom background upload");
          if (!res.success) {
            alert("Failed to deduct credits: " + (res.error?.message || "Insufficient balance"));
            e.target.value = "";
            return;
          }
          if (res.remainingBalance !== undefined) {
            useEditorStore.getState().setCredits(res.remainingBalance);
          }
        } catch (err) {
          console.error("Deduction error:", err);
          alert("Deduction failed, upload aborted.");
          e.target.value = "";
          return;
        }
      }

      setIsUploadingBackground(true);
      try {
        // Create a session-only object URL. This is never sent to the cloud,
        // so it satisfies the zero-server-storage requirement and auto-revokes
        // when the tab unloads. We keep it alive for the session via the store.
        const objectUrl = URL.createObjectURL(file);
        addUploadedBackground(objectUrl);
        
        const state = useEditorStore.getState();
        const existingBg = state.elements.find(el => el.type.startsWith("background_"));
        if (existingBg) {
          updateElement(existingBg.id, { type: "background_image", properties: { ...existingBg.properties, type: "image", url: objectUrl } });
        } else {
          addElement({
            id: crypto.randomUUID(),
            type: "background_image",
            name: "Background",
            x: 0,
            y: 0,
            width: state.canvasWidth,
            height: state.canvasHeight,
            rotation: 0,
            opacity: 1.0,
            zIndex: -999999,
            locked: true,
            visible: true,
            properties: { type: "image", url: objectUrl }
          });
        }
      } catch (error) {
        console.error("Error creating session background URL:", error);
        alert("Failed to load the background image.");
      } finally {
        setIsUploadingBackground(false);
        e.target.value = "";
      }
    }
  };

  const isUserPremiumOrAdmin = isPremiumUser || isAdminUser;

  return (
    <div className="flex h-full z-20 relative">
      {/* Icon strip */}
      <div className="w-[72px] h-full bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 flex flex-col items-center py-4 gap-2">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTool === item.id && panelOpen;
          return (
            <button
              key={item.id}
              onClick={() => handleToolSelect(item.id)}
              className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all ${
                isActive
                  ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              <Icon size={22} weight={isActive ? "fill" : "regular"} />
              <span className="text-[9px] font-medium tracking-tight text-center px-1 leading-tight">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Slide-out Panel */}
      <AnimatePresence>
        {panelOpen && activeTool !== "select" && (
          <motion.div
            initial={{ opacity: 0, x: -320 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -320 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="w-80 h-full bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 p-6 flex flex-col gap-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                {activeTool === "templates" ? "Templates" : activeTool === "assets" ? "Assets" : "Upload"}
              </h3>
              <button
                onClick={() => setPanelOpen(false)}
                className="text-xs text-zinc-400 hover:text-zinc-600"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1">
              {activeTool === "templates" && (
                <div className="flex flex-col gap-4">
                  {loadingTemplates ? (
                    <span className="text-xs font-mono text-zinc-400 animate-pulse">Loading templates...</span>
                  ) : templates.length === 0 ? (
                    <span className="text-xs font-mono text-zinc-400">No templates found.</span>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {templates.map((template) => (
                        <div key={template.id} className="flex flex-col border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden hover:border-indigo-500 hover:shadow-lg transition-all bg-white dark:bg-zinc-900 cursor-pointer" onClick={() => {
                          if (template.visibility_tier === "premium" && !isUserPremiumOrAdmin) {
                            alert("Please upgrade to a PRO or ULTRA plan to use premium templates.");
                            setShowUpgradeModal(true);
                            return;
                          }
                          if (window.confirm("Warning: Loading this template will overwrite your current canvas. Do you want to proceed?")) {
                            window.location.href = `?template=${template.id}`;
                          }
                        }}>
                          <div className="aspect-video w-full bg-zinc-100 dark:bg-zinc-800 relative">
                            <img src={template.url} className="w-full h-full object-cover" />
                          </div>
                          <div className="p-4 flex flex-col gap-3">
                            <div>
                              <h4 className="text-sm font-bold text-zinc-900 dark:text-white truncate">{template.title}</h4>
                              <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest mt-1">{template.visibility_tier || "Standard"}</p>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                window.open(`/?previewTemplate=${template.id}`, '_blank');
                              }}
                              className="w-full py-2 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white rounded-lg text-xs font-semibold transition-colors"
                            >
                              Preview
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTool === "assets" && (
                <div className="flex flex-col gap-4">
                  {/* Text Folder */}
                  <details className="group" open>
                    <summary className="flex items-center justify-between cursor-pointer list-none py-2 font-semibold text-sm text-zinc-900 dark:text-white uppercase tracking-widest">
                      <span>Text Presets</span>
                      <span className="transition group-open:rotate-180">
                        <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="24"><path d="M6 9l6 6 6-6"></path></svg>
                      </span>
                    </summary>
                    <div className="flex flex-col gap-3 mt-3">
                      {loadingTextPresets ? (
                        <span className="text-xs font-mono text-zinc-400 animate-pulse">Loading presets...</span>
                      ) : (
                        textPresets.map((preset) => {
                          const isPresetDisabled = false;
                          return (
                            <button
                              key={preset.id}
                              onClick={() => {
                                if (isPresetDisabled) {
                                  setShowUpgradeModal(true);
                                } else {
                                  handleAddTextElement(preset.id, preset.label, preset.properties);
                                }
                              }}
                              className={`w-full text-left p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all relative ${
                                isPresetDisabled ? "opacity-50 grayscale bg-zinc-50 dark:bg-zinc-800/40" : ""
                              }`}
                            >
                              <span className="text-sm font-bold block text-zinc-900 dark:text-white">{preset.label}</span>
                              <span className="text-[10px] text-zinc-400">{preset.description}</span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </details>

                  {/* Background Folder */}
                  <details className="group">
                    <summary className="flex items-center justify-between cursor-pointer list-none py-2 font-semibold text-sm text-zinc-900 dark:text-white uppercase tracking-widest border-t border-zinc-200 dark:border-zinc-800">
                      <span>Background Elements</span>
                      <span className="transition group-open:rotate-180">
                        <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="24"><path d="M6 9l6 6 6-6"></path></svg>
                      </span>
                    </summary>
                    <div className="flex flex-col gap-3 mt-3">
                       <button onClick={() => addElement({
                         id: crypto.randomUUID(), type: "shape", name: "Solid Background",
                         x: 0, y: 0, width: 800, height: 800, rotation: 0, opacity: 1, locked: false, visible: true,
                         properties: { shape: "rectangle", fill: "#333333" }
                       })} className="w-full text-left p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all">
                          <span className="text-sm font-bold block text-zinc-900 dark:text-white">Standard Background</span>
                          <span className="text-[10px] text-zinc-400">Solid color shape</span>
                       </button>
                       <button onClick={() => addElement({
                         id: crypto.randomUUID(), type: "image", name: "Image Background",
                         x: 0, y: 0, width: 800, height: 800, rotation: 0, opacity: 1, locked: false, visible: true,
                         properties: { url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800" }
                       })} className="w-full text-left p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all">
                          <span className="text-sm font-bold block text-zinc-900 dark:text-white">Blank Image Background</span>
                          <span className="text-[10px] text-zinc-400">Image layer</span>
                       </button>
                    </div>
                  </details>
                </div>
              )}

              {activeTool === "upload" && (
                <div className="flex flex-col gap-4">
                  {/* Yellow Caution Tag */}
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 flex flex-col gap-1">
                    <span className="text-xs font-bold text-amber-500 font-mono uppercase tracking-wider">Caution Tag</span>
                    <span className="text-[10.5px] text-amber-600 dark:text-amber-400 leading-normal">
                      {isAdminUser
                        ? "Admin upload is free. Backgrounds are session-only object URLs (not stored on a server) and disappear on reload."
                        : "Caution: Uploading a background costs 10 credits. Backgrounds are session-only object URLs (not stored on a server) and disappear on reload."}
                    </span>
                  </div>

                  <div
                    onClick={isUploadingBackground ? undefined : handleUploadClick}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (!isUploadingBackground) handleUploadClick();
                      }
                    }}
                    className={`flex flex-col items-center justify-center border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl p-6 transition-all ${
                      isUploadingBackground ? "opacity-50 cursor-not-allowed" : "hover:border-indigo-500 cursor-pointer"
                    }`}
                  >
                    {isUploadingBackground ? (
                      <div className="w-8 h-8 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin"></div>
                    ) : (
                      <>
                        <CloudArrowUp size={32} className="text-zinc-400 hover:text-indigo-500" />
                        <span className="text-xs font-semibold mt-2 text-zinc-500">Upload Background Image</span>
                        <span className="text-[9px] text-zinc-400 mt-1 font-mono">PNG, JPG, WebP</span>
                      </>
                    )}
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      className="hidden"
                      onChange={handleBackgroundUpload}
                    />
                  </div>

                  {/* In-Memory Uploaded Backgrounds Grid */}
                  {uploadedBackgrounds.length > 0 && (
                    <div className="flex flex-col gap-2 mt-2">
                      <span className="text-[10px] text-zinc-400 font-mono uppercase tracking-wider">Session Uploads</span>
                      <div className="grid grid-cols-3 gap-2">
                        {uploadedBackgrounds.map((url, i) => (
                          <button
                            key={i}
                            onClick={() => {
                              const state = useEditorStore.getState();
                              const existingBg = state.elements.find(el => el.type.startsWith("background_"));
                              if (existingBg) {
                                updateElement(existingBg.id, { type: "background_image", properties: { ...existingBg.properties, type: "image", url } });
                              } else {
                                addElement({
                                  id: crypto.randomUUID(),
                                  type: "background_image",
                                  name: "Background",
                                  x: 0,
                                  y: 0,
                                  width: state.canvasWidth,
                                  height: state.canvasHeight,
                                  rotation: 0,
                                  opacity: 1.0,
                                  zIndex: -999999,
                                  locked: true,
                                  visible: true,
                                  properties: { type: "image", url }
                                });
                              }
                            }}
                            className="aspect-square border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden hover:border-indigo-500 transition-all relative group"
                          >
                            <img src={url} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all text-white text-[9px] font-mono">
                              Apply
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Premium Template Billing Upgrade Modal */}
      {showUpgradeModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center z-[9999]">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl flex flex-col items-center gap-4 text-center">
            <div className="w-12 h-12 rounded-full bg-indigo-950/40 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <FolderSimple size={24} />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold tracking-tight text-white uppercase font-mono">
                Premium Template Design
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Upgrade to a PRO or ULTRA plan to unlock all premium template designs!
              </p>
            </div>
            <div className="flex w-full gap-3 mt-2">
              <button
                onClick={() => setShowUpgradeModal(false)}
                className="flex-1 py-2 rounded-xl border border-zinc-800 hover:border-zinc-600 text-zinc-400 hover:text-white transition-all text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowUpgradeModal(false);
                  const marketingUrl = import.meta.env.VITE_MARKETING_URL || (import.meta.env.DEV ? "http://localhost:3000" : "https://imagerush.com");
                  window.location.href = `${marketingUrl}/#pricing`;
                }}
                className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all text-xs font-semibold shadow-md shadow-indigo-500/20"
              >
                Upgrade Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
