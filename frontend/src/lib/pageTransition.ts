// Tracks whether the very first page paint has finished. The first page shown
// after a full load renders without the route-change fade so its content (and
// LCP element) is visible immediately; every later route change fades in.
let initialPaintDone = false;

export function markInitialPaintDone(): void {
  initialPaintDone = true;
}

export function shouldFadeOnMount(): boolean {
  return initialPaintDone;
}
