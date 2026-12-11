import type { AspectRatioId, CropRect, Rotation } from "@/features/editor/types";

const ASPECT_RATIOS: Record<Exclude<AspectRatioId, "original">, number> = {
  "9:16": 9 / 16,
  "1:1": 1,
  "4:5": 4 / 5,
};

/** Computes the source-video crop rect (normalized 0-1) for a target
 * aspect ratio and a pan offset. Crops the axis the video has "extra" of
 * relative to the target — e.g. a 16:9 landscape clip cropped to 9:16
 * portrait crops horizontally (keeps full height) and panOffset slides
 * that crop window left/right; "original" never crops at all.
 *
 * `rotation` is the *output* rotation (see drawFrame) — a 90°/270°
 * rotation swaps which source axis ends up "vertical" after rotating, so
 * the crop has to target the inverse ratio for the final result to
 * actually match the requested aspect once rotated. */
export function cropRectForAspect(
  aspect: AspectRatioId,
  panOffset: number,
  videoWidth: number,
  videoHeight: number,
  rotation: Rotation = 0,
): CropRect {
  if (aspect === "original" || !videoWidth || !videoHeight) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }

  const rawTarget = ASPECT_RATIOS[aspect];
  const target = rotation === 90 || rotation === 270 ? 1 / rawTarget : rawTarget;
  const videoAspect = videoWidth / videoHeight;

  if (videoAspect > target) {
    // Video is relatively wider than the target — crop width, keep full height.
    const width = target / videoAspect;
    const x = (1 - width) * panOffset;
    return { x, y: 0, width, height: 1 };
  }

  // Video is relatively taller than the target — crop height, keep full width.
  const height = videoAspect / target;
  const y = (1 - height) * panOffset;
  return { x: 0, y, width: 1, height };
}

/** Whether this aspect ratio actually needs a pan control for this
 * video's natural dimensions — no point showing a pan slider for "9:16"
 * on a clip that's already exactly 9:16. */
export function aspectNeedsPan(
  aspect: AspectRatioId,
  videoWidth: number,
  videoHeight: number,
  rotation: Rotation = 0,
): boolean {
  if (aspect === "original" || !videoWidth || !videoHeight) return false;
  const rect = cropRectForAspect(aspect, 0, videoWidth, videoHeight, rotation);
  return rect.width < 0.999 || rect.height < 0.999;
}

/** Where the crop window lands after dragging the picture. The picture
 * follows the finger: drag it up and you see more of its bottom. Works
 * from the offset at the start of the drag and how far the finger has
 * moved since, so a press never jumps the frame to wherever it landed.
 *
 * `dx`/`dy` are the finger's movement in screen px; `viewWidth` and
 * `viewHeight` are the on-screen size of the cropped preview. Rotation
 * is the output rotation (clockwise, as drawFrame draws it), which
 * changes which screen direction a source axis runs in. */
export function panOffsetAfterDrag({
  aspect,
  startOffset,
  dx,
  dy,
  viewWidth,
  viewHeight,
  sourceWidth,
  sourceHeight,
  rotation = 0,
}: {
  aspect: AspectRatioId;
  startOffset: number;
  dx: number;
  dy: number;
  viewWidth: number;
  viewHeight: number;
  sourceWidth: number;
  sourceHeight: number;
  rotation?: Rotation;
}): number {
  const rect = cropRectForAspect(aspect, 0.5, sourceWidth, sourceHeight, rotation);
  const axisIsX = rect.width < 0.999;
  const visible = axisIsX ? rect.width : rect.height;
  if (visible >= 0.999) return startOffset;

  // The finger's movement along the source axis being panned.
  const sideways = rotation === 90 || rotation === 270;
  let along: number;
  if (axisIsX) along = rotation === 0 ? dx : rotation === 90 ? dy : rotation === 180 ? -dx : -dy;
  else along = rotation === 0 ? dy : rotation === 90 ? -dx : rotation === 180 ? -dy : dx;

  // On-screen length of that axis's visible part, and of the hidden rest.
  const shown = axisIsX !== sideways ? viewWidth : viewHeight;
  const hidden = shown * (1 / visible - 1);
  if (hidden <= 0) return startOffset;
  return Math.min(1, Math.max(0, startOffset - along / hidden));
}
