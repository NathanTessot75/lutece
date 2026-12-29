// Two fingers bring the monument closer, up to about three times: further, the
// photo shows a detail that the reference photos do not have. The camera takes
// the zoom as a power of the most it can do, which it does not tell: about 124
// times for the main lens of an iPhone.
const LARGEST_FACTOR = 124;
const MOST_FACTOR = 3;
export const MOST_ZOOM = Math.log(MOST_FACTOR) / Math.log(LARGEST_FACTOR);

/** The zoom of the camera once the fingers have moved apart by this much. */
export function pinched(zoom: number, scale: number): number {
  if (!(scale > 0)) {
    return zoom;
  }
  return Math.min(MOST_ZOOM, Math.max(0, zoom + Math.log(scale) / Math.log(LARGEST_FACTOR)));
}
