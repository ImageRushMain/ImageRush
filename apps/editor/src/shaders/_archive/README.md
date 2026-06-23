# Archived: experimental WebGPU / WGSL shader stack

These files are an **unused, experimental WebGPU track**. They are archived here,
not deleted, so the work isn't lost — but they are **out of the build path** and
must not be imported by anything in `src/`.

## What's here
- `neon_glow.wgsl`, `glitch.wgsl`, `chroma_shift.wgsl`, `path_warp.wgsl` — WGSL
  (WebGPU) fragment/compute shaders.
- `WebGPUTextRenderer.ts` — a standalone WebGPU text renderer that consumes the
  `.wgsl` files. Never wired into `PixiCanvasEngine` or the export pipeline.

## Why they were archived
The production text-preset stack is **PixiJS v7 + GLSL ES fragment shaders on
WebGL2** (see `packages/ui/src/graphics/shaders.ts` → `CINEMATIC_GLOW_GLSL` /
`VORTEX_SEQUENCE_GLSL`, instantiated as `PIXI.Filter` in
`apps/editor/src/engine/PixiCanvasEngine.ts`). That stack powers both the live
preview and the export pipeline (via `apps/editor/src/lib/export/textRender.ts`).

WGSL is the **WebGPU** shading language — a different language from GLSL, and
not compatible with `PIXI.Filter` (PixiJS v7 filters are GLSL-only). Running
these would require a separate raw-WebGPU device + pipeline alongside PixiJS.
Keeping them in `src/shaders/` made it look like a second, parallel pipeline
that was half-wired, which is how the dead `NoiseDissolveFilter` reference and
other confusion crept in.

## Architectural decision (recorded in AGENT.md §3/§4)
**Standardize on PixiJS + GLSL** for the entire preset catalog. Reserve
WebGPU/WGSL as a future escape hatch for one or two flagship effects that
genuinely need **compute shaders** (e.g. a true GPU-particle vortex or a
fluid-sim ink wave) — WebGL has no compute stage, so those are the only cases
where WGSL strictly beats GLSL. Until such an effect is specced, do not bring
these files back into `src/`.

If/when a compute effect is added, the plan is to run it as a **separate
composited WebGPU canvas layered over the PixiJS WebGL canvas** (one GPU context
per canvas), not to replace the GLSL stack.
