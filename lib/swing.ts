// Photographs hanging on chains: each one a small pendulum that trails behind the
// rail when it moves, rocks when brushed and comes to rest.

type Plate = { node: HTMLElement; angle: number; speed: number; stiffness: number; shown: number };

export function hangPlates(scroller: HTMLElement, plates: HTMLElement[]) {
  const all: Plate[] = plates.map((node, i) => ({ node, angle: 0, speed: 0, stiffness: 16 + (i % 5) * 2.6, shown: 0 }));
  let last = scroller.scrollLeft,
    page = window.scrollY,
    pace = 0;

  return {
    /** A hand passing over one plate sets it rocking; `by` is in pixels moved. */
    brush(index: number, by: number) {
      const plate = all[index];
      if (plate) plate.speed = Math.max(-40, Math.min(40, plate.speed - by * 0.35));
    },
    step(dt: number) {
      const left = scroller.scrollLeft,
        top = window.scrollY;
      // Smoothed, because scroll positions arrive in uneven steps.
      pace += ((left - last) / dt - pace) * (1 - Math.exp(-dt * 12));
      const lean = -Math.max(-6, Math.min(6, pace * 0.004));
      // A push from the page scrolling past.
      const jolt = Math.max(-6, Math.min(6, (top - page) * 0.012));
      last = left;
      page = top;
      all.forEach((plate, i) => {
        plate.speed += (-(plate.angle - lean) * plate.stiffness - plate.speed * 1.5) * dt + (i % 2 ? jolt : -jolt) * 0.6;
        plate.angle = Math.max(-11, Math.min(11, plate.angle + plate.speed * dt));
        if (Math.abs(plate.angle - plate.shown) < 0.02) return;
        plate.shown = plate.angle;
        plate.node.style.transform = `rotate(${plate.angle.toFixed(2)}deg)`;
      });
    },
  };
}
