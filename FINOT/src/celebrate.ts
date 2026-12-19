import confetti from "canvas-confetti";

const puzzlePath =
  "M22 8h20c-7-22 30-22 23 0h20q9 0 9 9v19c-22-7-22 31 0 24v18q0 9-9 9H65c7 22-30 22-23 0H22q-9 0-9-9V60c22 7 22-31 0-24V17q0-9 9-9Z";

let puzzle: confetti.Shape | undefined;
try {
  puzzle = confetti.shapeFromPath({ path: puzzlePath });
} catch {
  puzzle = undefined;
}

const colors = ["#087fe0", "#ffc600", "#ef2b35", "#079b5e", "#fff4d6"];

export function fireFinotCelebration() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const defaults: confetti.Options = {
    colors,
    disableForReducedMotion: true,
    zIndex: 90,
    ticks: 280,
    gravity: 0.82,
    scalar: 1.05,
    shapes: puzzle ? [puzzle, "circle", "square"] : ["circle", "square"],
  };

  confetti({
    ...defaults,
    particleCount: 92,
    spread: 112,
    startVelocity: 53,
    origin: { x: 0.5, y: 0.62 },
    scalar: 1.18,
  });

  window.setTimeout(() => {
    confetti({
      ...defaults,
      particleCount: 42,
      angle: 60,
      spread: 70,
      startVelocity: 52,
      origin: { x: 0, y: 0.72 },
    });
    confetti({
      ...defaults,
      particleCount: 42,
      angle: 120,
      spread: 70,
      startVelocity: 52,
      origin: { x: 1, y: 0.72 },
    });
  }, 360);

  window.setTimeout(() => {
    confetti({
      ...defaults,
      particleCount: 58,
      spread: 150,
      startVelocity: 34,
      gravity: 0.55,
      scalar: 0.72,
      origin: { x: 0.5, y: 0.28 },
    });
  }, 820);
}

export function stopCelebration() {
  confetti.reset();
}
