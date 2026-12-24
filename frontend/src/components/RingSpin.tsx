import { useEffect, useRef, useState, type PointerEvent } from "react";

/** A film of the ring turning. Plays by itself, and turns by hand when dragged. */
export function RingSpin({ src, name, canDrag }: { src: string; name: string; canDrag: boolean }) {
  const video = useRef<HTMLVideoElement | null>(null);
  const drag = useRef<{ x: number; time: number; resume: boolean } | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const film = video.current;
    if (!film || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Only spend battery and data while the ring is on screen.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void film.play().catch(() => undefined);
      else film.pause();
    });
    observer.observe(film);
    return () => observer.disconnect();
  }, [src]);

  function start(event: PointerEvent<HTMLDivElement>) {
    const film = video.current;
    if (!canDrag || !film || !film.duration) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, time: film.currentTime, resume: !film.paused };
    film.pause();
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const film = video.current;
    if (!drag.current || !film) return;
    // One full width is one full turn, in either direction.
    const turn = (event.clientX - drag.current.x) / event.currentTarget.clientWidth;
    const time = drag.current.time + turn * film.duration;
    film.currentTime = ((time % film.duration) + film.duration) % film.duration;
  }
  function end() {
    if (drag.current?.resume) void video.current?.play().catch(() => undefined);
    drag.current = null;
  }

  return (
    <div className="relative h-full w-full bg-paper">
      <div
        className={`h-full w-full ${canDrag ? "cursor-grab touch-pan-y select-none active:cursor-grabbing" : ""}`}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <video
          ref={video}
          src={src}
          muted
          loop
          playsInline
          preload="auto"
          draggable={false}
          aria-label={`${name}, turning slowly`}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="pointer-events-none h-full w-full object-cover"
        />
      </div>
      {canDrag ? (
        <span className="pointer-events-none absolute left-4 top-4 bg-white/90 px-2.5 py-1 text-[13px] font-medium text-midnight">
          Drag to turn
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => {
          const film = video.current;
          if (!film) return;
          if (film.paused) void film.play().catch(() => undefined);
          else film.pause();
        }}
        aria-label={playing ? "Pause the video" : "Play the video"}
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-midnight transition-colors hover:border-blue hover:text-blue"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={playing ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5v14l11-7z"} />
        </svg>
      </button>
    </div>
  );
}
