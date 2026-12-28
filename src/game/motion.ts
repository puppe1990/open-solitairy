export interface RectSnapshot {
  left: number;
  top: number;
  width: number;
  height: number;
  faceUp: boolean;
}

export interface CardFlight {
  id: string;
  dx: number;
  dy: number;
  width: number;
  height: number;
  faceUp: boolean;
  flipped: boolean;
}

const MIN_DELTA_PX = 2;
const DEFAULT_MAX_FLIGHTS = 12;

export function computeCardFlights(
  before: Map<string, RectSnapshot>,
  after: Map<string, RectSnapshot>,
  reducedMotion: boolean,
  maxFlights: number = DEFAULT_MAX_FLIGHTS
): CardFlight[] {
  if (reducedMotion || maxFlights <= 0 || before.size === 0 || after.size === 0) {
    return [];
  }

  const flights: CardFlight[] = [];

  for (const [id, next] of after.entries()) {
    const prev = before.get(id);
    if (!prev) continue;

    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.hypot(dx, dy) < MIN_DELTA_PX) continue;

    flights.push({
      id,
      dx,
      dy,
      width: next.width,
      height: next.height,
      faceUp: next.faceUp,
      flipped: prev.faceUp !== next.faceUp,
    });

    if (flights.length >= maxFlights) break;
  }

  return flights;
}
