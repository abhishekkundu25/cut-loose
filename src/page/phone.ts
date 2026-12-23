/** A finger that comes in this near to the side would leave the page. */
const EDGE = 28;

/** Keeps the browser from zooming, scrolling and going back while somebody swipes. */
export function keepStill(canvas: HTMLElement): void {
  for (const type of ["gesturestart", "gesturechange", "dblclick", "contextmenu"]) addEventListener(type, (event) => event.preventDefault());
  // A touch that does nothing by itself cannot begin a swipe back either, where the browser asks. The blade does not need it.
  canvas.addEventListener("touchstart", (event) => {
    const { clientX: x } = event.changedTouches[0]!;
    if (event.touches.length > 1 || x < EDGE || x > innerWidth - EDGE) event.preventDefault();
  }, { passive: false });
}
