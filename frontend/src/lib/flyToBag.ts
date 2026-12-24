/** Sends a small picture of the ring from the pressed button to the bag in the header. */
export function flyToBag(from: HTMLElement, imageUrl?: string) {
  const bag = document.querySelector<HTMLElement>("[data-bag-button]");
  if (!bag || typeof bag.animate !== "function") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const size = 84;
  const start = from.getBoundingClientRect();
  const end = bag.getBoundingClientRect();
  const x = start.left + start.width / 2 - size / 2;
  const y = start.top + start.height / 2 - size / 2;
  const dx = end.left + end.width / 2 - size / 2 - x;
  const dy = end.top + end.height / 2 - size / 2 - y;

  const ring = document.createElement("span");
  ring.setAttribute("aria-hidden", "true");
  ring.className =
    "pointer-events-none fixed z-[90] rounded-full border-2 border-white bg-blue bg-cover bg-center shadow-float";
  Object.assign(ring.style, {
    left: `${x}px`,
    top: `${y}px`,
    width: `${size}px`,
    height: `${size}px`,
  });
  if (imageUrl) ring.style.backgroundImage = `url("${encodeURI(imageUrl)}")`;
  document.body.append(ring);

  const flight = ring.animate(
    [
      { transform: "translate(0, 0) scale(0.4)", opacity: 0 },
      { transform: "translate(0, -56px) scale(1)", opacity: 1, offset: 0.25 },
      { transform: `translate(${dx * 0.6}px, ${dy * 0.75 - 40}px) scale(0.75)`, offset: 0.65 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0.5 },
    ],
    { duration: 900, easing: "ease-in-out" },
  );
  flight.onfinish = () => {
    ring.remove();
    bag.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.3)" },
        { transform: "scale(0.94)" },
        { transform: "scale(1)" },
      ],
      { duration: 420, easing: "ease-out" },
    );
  };
  flight.oncancel = () => ring.remove();
}
