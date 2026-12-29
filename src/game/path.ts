export interface Spot {
  x: number;
  y: number;
}

/** The way is looked for from crossing to crossing of a grid with squares of this size, in world pixels. */
const GRID = 16;
/** The cost of one square straight ahead, and of one square across. */
const [STRAIGHT, ACROSS] = [10, 14];
const TURNS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]] as const;

/** Finds the way around everything that stands on a map. */
export class Paths {
  private readonly columns: number;
  private readonly rows: number;
  /** What is known about every crossing: 0 nothing yet, 1 free, 2 not free. */
  private readonly known: Uint8Array;

  /** isFree: whether somebody can stand at this spot. */
  constructor({ width, height }: { width: number; height: number }, private readonly isFree: (x: number, y: number) => boolean) {
    this.columns = Math.floor(width / GRID) + 1;
    this.rows = Math.floor(height / GRID) + 1;
    this.known = new Uint8Array(this.columns * this.rows);
  }

  /** The corners of the way to a spot. If nothing leads there, the way ends as close to it as possible. */
  find(from: Spot, to: Spot): Spot[] {
    if (this.sees(from, to)) return [to];
    const [start, goal] = [this.crossingAt(from), this.crossingAt(to)];
    const farAway = (crossing: number) => {
      const across = Math.abs((crossing % this.columns) - (goal % this.columns));
      const down = Math.abs(Math.floor(crossing / this.columns) - Math.floor(goal / this.columns));
      return STRAIGHT * Math.abs(across - down) + ACROSS * Math.min(across, down);
    };
    const cost = new Int32Array(this.known.length).fill(-1);
    const before = new Int32Array(this.known.length).fill(-1);
    const done = new Uint8Array(this.known.length);
    // Crossings to go on from, in the order of the length of the whole way through them.
    const open: number[][] = [];
    cost[start] = 0;
    open[farAway(start)] = [start];
    let closest = start;
    for (let length = farAway(start); length < open.length && !done[goal]; length += 1) {
      while (open[length]?.length && !done[goal]) {
        const here = open[length].pop()!;
        if (done[here]) continue;
        done[here] = 1;
        if (farAway(here) < farAway(closest)) closest = here;
        const [column, row] = [here % this.columns, Math.floor(here / this.columns)];
        for (const [right, down] of TURNS) {
          if (!this.canCross(column + right, row + down, goal) || (right && down && !(this.canCross(column + right, row, goal) && this.canCross(column, row + down, goal)))) continue;
          const next = here + right + down * this.columns;
          const total = cost[here] + (right && down ? ACROSS : STRAIGHT);
          if (done[next] || (cost[next] >= 0 && cost[next] <= total)) continue;
          cost[next] = total;
          before[next] = here;
          (open[total + farAway(next)] ??= []).push(next);
        }
      }
    }
    const crossings: Spot[] = done[goal] ? [to] : [];
    for (let at = done[goal] ? before[goal] : closest; at >= 0 && at !== start; at = before[at]) crossings.unshift({ x: (at % this.columns) * GRID, y: Math.floor(at / this.columns) * GRID });
    return this.straighten(from, crossings);
  }

  /** Leaves out every crossing that the way does not have to turn at. */
  private straighten(from: Spot, crossings: Spot[]): Spot[] {
    const way: Spot[] = [];
    for (let index = 0; index < crossings.length; index += 1) {
      while (index + 1 < crossings.length && this.sees(way.at(-1) ?? from, crossings[index + 1])) index += 1;
      way.push(crossings[index]);
    }
    return way;
  }

  /** Whether nothing stands between two spots. */
  private sees(from: Spot, to: Spot): boolean {
    const parts = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 6);
    for (let part = 1; part <= parts; part += 1) if (!this.isFree(from.x + ((to.x - from.x) * part) / parts, from.y + ((to.y - from.y) * part) / parts)) return false;
    return true;
  }

  private crossingAt({ x, y }: Spot): number {
    const [column, row] = [Math.min(this.columns - 1, Math.max(0, Math.round(x / GRID))), Math.min(this.rows - 1, Math.max(0, Math.round(y / GRID)))];
    return row * this.columns + column;
  }

  private canCross(column: number, row: number, goal: number): boolean {
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return false;
    const crossing = row * this.columns + column;
    // The spot to go to is free, even where the crossing next to it is not.
    if (crossing === goal) return true;
    this.known[crossing] ||= this.isFree(column * GRID, row * GRID) ? 1 : 2;
    return this.known[crossing] === 1;
  }
}
