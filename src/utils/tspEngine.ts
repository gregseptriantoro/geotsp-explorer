import { AlgorithmBenchmark, BestRecord, CoordinateNode } from '../types/tsp';

const EARTH_RADIUS_KM = 6371.0088;

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function buildDistanceMatrix(nodes: CoordinateNode[]): number[][] {
  const n = nodes.length;
  const matrix: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dist = haversineDistanceKm(nodes[i], nodes[j]);
      matrix[i][j] = dist;
      matrix[j][i] = dist;
    }
  }
  return matrix;
}

export function computeTourDistance(order: number[], matrix: number[][]): number {
  if (order.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < order.length - 1; i++) {
    total += matrix[order[i]][order[i + 1]];
  }
  total += matrix[order[order.length - 1]][order[0]];
  return total;
}

export function formatDistance(km: number): string {
  if (!Number.isFinite(km)) return '—';
  if (km > 0 && km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(2)} km`;
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms)) return '—';
  if (ms < 1) return `${ms.toFixed(3)} ms`;
  if (ms < 1000) return `${ms.toFixed(2)} ms`;
  return `${(ms / 1000).toFixed(3)} dtk`;
}

export function factorial(n: number): number {
  if (n <= 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) {
    res *= i;
  }
  return res;
}

export function getUniqueTourCount(nodeCount: number, symmetricPruning = true): number {
  if (nodeCount <= 1) return 0;
  if (nodeCount === 2) return 1;
  const total = factorial(nodeCount - 1);
  return symmetricPruning ? Math.floor(total / 2) : total;
}

function nextPermutation(arr: number[]): boolean {
  let i = arr.length - 2;
  while (i >= 0 && arr[i] >= arr[i + 1]) {
    i--;
  }
  if (i < 0) return false;

  let j = arr.length - 1;
  while (arr[j] <= arr[i]) {
    j--;
  }
  const tmp = arr[i];
  arr[i] = arr[j];
  arr[j] = tmp;

  let left = i + 1;
  let right = arr.length - 1;
  while (left < right) {
    const t = arr[left];
    arr[left] = arr[right];
    arr[right] = t;
    left++;
    right--;
  }
  return true;
}

export interface StepperSnapshot {
  evaluatedCount: number;
  totalTours: number;
  currentOrder: number[];
  currentDistance: number;
  bestOrder: number[];
  bestDistance: number;
  worstDistance: number;
  initialDistance: number;
  computeTimeMs: number;
  records: BestRecord[];
  done: boolean;
}

export class ExhaustiveTspStepper {
  private readonly n: number;
  private readonly depotIndex: number;
  private readonly matrix: number[][];
  private readonly symmetricPruning: boolean;
  private readonly rest: number[];
  private hasMore: boolean;

  public evaluatedCount = 0;
  public readonly totalTours: number;
  public currentOrder: number[] = [];
  public currentDistance = 0;
  public bestOrder: number[] = [];
  public bestDistance = Infinity;
  public worstDistance = 0;
  public initialDistance = 0;
  public computeTimeMs = 0;
  public records: BestRecord[] = [];
  public done = false;

  constructor(matrix: number[][], depotIndex = 0, symmetricPruning = true) {
    this.n = matrix.length;
    this.matrix = matrix;
    this.depotIndex = Math.max(0, Math.min(depotIndex, this.n - 1));
    this.symmetricPruning = symmetricPruning;
    this.totalTours = getUniqueTourCount(this.n, symmetricPruning);

    this.rest = [];
    for (let i = 0; i < this.n; i++) {
      if (i !== this.depotIndex) {
        this.rest.push(i);
      }
    }
    this.hasMore = this.n >= 2;
    if (this.n < 2) {
      this.done = true;
    }
  }

  public stepBatch(maxSteps: number, timeBudgetMs = 12): StepperSnapshot {
    if (this.done) {
      return this.getSnapshot();
    }

    const batchStart = performance.now();
    let stepsDone = 0;

    while (stepsDone < maxSteps && this.hasMore) {
      // If symmetric pruning is active and n >= 3, skip mirror reverse tour
      const isCanonical =
        !this.symmetricPruning ||
        this.rest.length < 2 ||
        this.rest[0] < this.rest[this.rest.length - 1];

      if (isCanonical) {
        // Compute distance directly without unnecessary allocations during tight loop
        let dist = 0;
        let prev = this.depotIndex;
        for (let k = 0; k < this.rest.length; k++) {
          const cur = this.rest[k];
          dist += this.matrix[prev][cur];
          prev = cur;
        }
        dist += this.matrix[prev][this.depotIndex];

        this.evaluatedCount++;
        stepsDone++;

        if (this.evaluatedCount === 1) {
          this.initialDistance = dist;
        }
        if (dist > this.worstDistance) {
          this.worstDistance = dist;
        }

        const isLastInBatch = stepsDone >= maxSteps;
        const isNewBest = dist < this.bestDistance - 1e-9;

        if (isNewBest) {
          const order = [this.depotIndex, ...this.rest];
          this.bestDistance = dist;
          this.bestOrder = order;
          this.currentOrder = order;
          this.currentDistance = dist;

          const elapsed = this.computeTimeMs + (performance.now() - batchStart);
          const improvementPct =
            this.initialDistance > 0
              ? ((this.initialDistance - dist) / this.initialDistance) * 100
              : 0;

          this.records.push({
            iteration: this.evaluatedCount,
            order,
            distanceKm: dist,
            elapsedMs: elapsed,
            improvementPct,
          });
        } else if (isLastInBatch) {
          this.currentOrder = [this.depotIndex, ...this.rest];
          this.currentDistance = dist;
        }
      }

      this.hasMore = nextPermutation(this.rest);
      if (!this.hasMore) {
        this.done = true;
        if (this.currentOrder.length === 0 && this.bestOrder.length > 0) {
          this.currentOrder = [...this.bestOrder];
          this.currentDistance = this.bestDistance;
        }
        break;
      }

      if (stepsDone > 0 && (stepsDone & 63) === 0 && performance.now() - batchStart >= timeBudgetMs) {
        this.currentOrder = [this.depotIndex, ...this.rest];
        this.currentDistance = computeTourDistance(this.currentOrder, this.matrix);
        break;
      }
    }

    this.computeTimeMs += performance.now() - batchStart;
    return this.getSnapshot();
  }

  public getSnapshot(): StepperSnapshot {
    return {
      evaluatedCount: this.evaluatedCount,
      totalTours: this.totalTours,
      currentOrder: [...this.currentOrder],
      currentDistance: this.currentDistance,
      bestOrder: [...this.bestOrder],
      bestDistance: this.bestDistance,
      worstDistance: this.worstDistance,
      initialDistance: this.initialDistance,
      computeTimeMs: this.computeTimeMs,
      records: [...this.records],
      done: this.done,
    };
  }
}

export function solveNearestNeighbor(
  matrix: number[][],
  depotIndex = 0
): { order: number[]; distanceKm: number; timeMs: number; evaluatedRoutes: number } {
  const start = performance.now();
  const n = matrix.length;
  if (n < 2) {
    return { order: n === 1 ? [0] : [], distanceKm: 0, timeMs: 0, evaluatedRoutes: 0 };
  }

  const visited = new Uint8Array(n);
  const order: number[] = [depotIndex];
  visited[depotIndex] = 1;
  let current = depotIndex;

  for (let step = 1; step < n; step++) {
    let nearest = -1;
    let nearestDist = Infinity;
    for (let j = 0; j < n; j++) {
      if (!visited[j] && matrix[current][j] < nearestDist) {
        nearestDist = matrix[current][j];
        nearest = j;
      }
    }
    if (nearest === -1) break;
    visited[nearest] = 1;
    order.push(nearest);
    current = nearest;
  }

  const distanceKm = computeTourDistance(order, matrix);
  const timeMs = performance.now() - start;
  return { order, distanceKm, timeMs, evaluatedRoutes: 1 };
}

export function solveTwoOpt(
  matrix: number[][],
  depotIndex = 0
): { order: number[]; distanceKm: number; timeMs: number; evaluatedRoutes: number } {
  const start = performance.now();
  const n = matrix.length;
  if (n < 2) {
    return { order: n === 1 ? [0] : [], distanceKm: 0, timeMs: 0, evaluatedRoutes: 0 };
  }

  const nn = solveNearestNeighbor(matrix, depotIndex);
  const tour = [...nn.order];
  let bestDist = nn.distanceKm;
  let evaluatedRoutes = 1;
  let improved = true;

  while (improved && n >= 4) {
    improved = false;
    for (let i = 1; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        // Reverse segment [i..j]
        const a = tour[i - 1];
        const b = tour[i];
        const c = tour[j];
        const d = tour[(j + 1) % n];

        const before = matrix[a][b] + matrix[c][d];
        const after = matrix[a][c] + matrix[b][d];
        evaluatedRoutes++;

        if (after < before - 1e-9) {
          let left = i;
          let right = j;
          while (left < right) {
            const tmp = tour[left];
            tour[left] = tour[right];
            tour[right] = tmp;
            left++;
            right--;
          }
          bestDist -= before - after;
          improved = true;
        }
      }
    }
  }

  const timeMs = performance.now() - start;
  return {
    order: tour,
    distanceKm: computeTourDistance(tour, matrix),
    timeMs,
    evaluatedRoutes,
  };
}

export function solveHeldKarpDP(
  matrix: number[][],
  depotIndex = 0
): { order: number[]; distanceKm: number; timeMs: number; evaluatedRoutes: number } {
  const start = performance.now();
  const n = matrix.length;
  if (n < 2) {
    return { order: n === 1 ? [0] : [], distanceKm: 0, timeMs: 0, evaluatedRoutes: 0 };
  }
  if (n === 2) {
    const order = [depotIndex, depotIndex === 0 ? 1 : 0];
    return {
      order,
      distanceKm: computeTourDistance(order, matrix),
      timeMs: performance.now() - start,
      evaluatedRoutes: 1,
    };
  }

  const others: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i !== depotIndex) others.push(i);
  }
  const m = others.length; // n - 1
  const size = 1 << m;

  const dp = new Float64Array(size * m).fill(Infinity);
  const parent = new Int8Array(size * m).fill(-1);

  for (let i = 0; i < m; i++) {
    dp[(1 << i) * m + i] = matrix[depotIndex][others[i]];
  }

  let statesEvaluated = m;

  for (let mask = 1; mask < size; mask++) {
    for (let last = 0; last < m; last++) {
      if ((mask & (1 << last)) === 0) continue;
      const curCost = dp[mask * m + last];
      if (!Number.isFinite(curCost)) continue;

      const lastNode = others[last];
      for (let next = 0; next < m; next++) {
        if ((mask & (1 << next)) !== 0) continue;
        const nextMask = mask | (1 << next);
        const newCost = curCost + matrix[lastNode][others[next]];
        const idx = nextMask * m + next;
        statesEvaluated++;
        if (newCost < dp[idx]) {
          dp[idx] = newCost;
          parent[idx] = last;
        }
      }
    }
  }

  const fullMask = size - 1;
  let bestCost = Infinity;
  let bestLast = -1;

  for (let last = 0; last < m; last++) {
    const totalCost = dp[fullMask * m + last] + matrix[others[last]][depotIndex];
    if (totalCost < bestCost) {
      bestCost = totalCost;
      bestLast = last;
    }
  }

  const reversedPath: number[] = [];
  let curMask = fullMask;
  let curLast = bestLast;
  while (curLast !== -1) {
    reversedPath.push(others[curLast]);
    const prevLast = parent[curMask * m + curLast];
    curMask = curMask ^ (1 << curLast);
    curLast = prevLast;
  }

  const order = [depotIndex, ...reversedPath.reverse()];
  const timeMs = performance.now() - start;

  return {
    order,
    distanceKm: computeTourDistance(order, matrix),
    timeMs,
    evaluatedRoutes: statesEvaluated,
  };
}

export function runAllBenchmarks(
  nodes: CoordinateNode[],
  depotIndex: number,
  symmetricPruning = true
): AlgorithmBenchmark[] {
  const n = nodes.length;
  if (n < 2) return [];

  const matrix = buildDistanceMatrix(nodes);
  const nn = solveNearestNeighbor(matrix, depotIndex);
  const twoOpt = solveTwoOpt(matrix, depotIndex);

  let heldKarpResult: ReturnType<typeof solveHeldKarpDP> | null = null;
  if (n <= 14) {
    heldKarpResult = solveHeldKarpDP(matrix, depotIndex);
  }

  let exhaustiveResult: {
    order: number[];
    distanceKm: number;
    timeMs: number;
    evaluatedRoutes: number;
  } | null = null;

  // Run synchronous exhaustive benchmark cleanly up to N = 9 (20,160 unique tours, ~3ms)
  // For N = 10 (181,440 tours, ~35ms), still fast enough synchronously!
  // Beyond N = 10, skip synchronous brute-force in auto-benchmark to prevent browser lag.
  if (n <= 10) {
    const start = performance.now();
    const stepper = new ExhaustiveTspStepper(matrix, depotIndex, symmetricPruning);
    const snap = stepper.stepBatch(5_000_000, 3000);
    const elapsed = performance.now() - start;
    exhaustiveResult = {
      order: snap.bestOrder,
      distanceKm: snap.bestDistance,
      timeMs: elapsed,
      evaluatedRoutes: snap.evaluatedCount,
    };
  }

  const optimalDist =
    exhaustiveResult?.distanceKm ??
    heldKarpResult?.distanceKm ??
    twoOpt.distanceKm;

  const calcGap = (dist: number) =>
    optimalDist > 0 ? Math.max(0, ((dist - optimalDist) / optimalDist) * 100) : 0;

  const results: AlgorithmBenchmark[] = [];

  if (exhaustiveResult) {
    results.push({
      id: 'exhaustive',
      name: 'Exhaustive Search',
      complexity: symmetricPruning ? 'O((N-1)!/2)' : 'O((N-1)!)',
      description: 'Menguji seluruh kemungkinan permutasi rute untuk menjamin solusi optimal global.',
      distanceKm: exhaustiveResult.distanceKm,
      timeMs: exhaustiveResult.timeMs,
      gapPct: calcGap(exhaustiveResult.distanceKm),
      order: exhaustiveResult.order,
      evaluatedRoutes: exhaustiveResult.evaluatedRoutes,
      isOptimal: true,
    });
  } else {
    results.push({
      id: 'exhaustive',
      name: 'Exhaustive Search',
      complexity: symmetricPruning ? 'O((N-1)!/2)' : 'O((N-1)!)',
      description: 'Terlalu banyak permutasi untuk dievaluasi instan pada N > 10 titik.',
      distanceKm: optimalDist,
      timeMs: NaN,
      gapPct: 0,
      order: heldKarpResult?.order ?? twoOpt.order,
      evaluatedRoutes: getUniqueTourCount(n, symmetricPruning),
      isOptimal: true,
      skipped: true,
      skipReason: `${getUniqueTourCount(n, symmetricPruning).toLocaleString('id-ID')} rute (N > 10)`,
    });
  }

  if (heldKarpResult) {
    results.push({
      id: 'held-karp',
      name: 'Held-Karp (Dynamic Prog.)',
      complexity: 'O(N² · 2ᴺ)',
      description: 'Pemrograman dinamis bitmask yang menemukan solusi optimal persis tanpa mengecek ulang sub-rute.',
      distanceKm: heldKarpResult.distanceKm,
      timeMs: heldKarpResult.timeMs,
      gapPct: calcGap(heldKarpResult.distanceKm),
      order: heldKarpResult.order,
      evaluatedRoutes: heldKarpResult.evaluatedRoutes,
      isOptimal: true,
    });
  } else {
    results.push({
      id: 'held-karp',
      name: 'Held-Karp (Dynamic Prog.)',
      complexity: 'O(N² · 2ᴺ)',
      description: 'Dilewati karena batas memori bitmask DP pada N > 14 titik.',
      distanceKm: twoOpt.distanceKm,
      timeMs: NaN,
      gapPct: 0,
      order: twoOpt.order,
      evaluatedRoutes: 0,
      isOptimal: true,
      skipped: true,
      skipReason: 'Batas N ≤ 14 titik',
    });
  }

  results.push({
    id: 'two-opt',
    name: '2-Opt Local Search',
    complexity: 'O(N² · iter)',
    description: 'Memperbaiki rute awal dengan menukar pasangan sisi yang bersilangan hingga konvergen.',
    distanceKm: twoOpt.distanceKm,
    timeMs: twoOpt.timeMs,
    gapPct: calcGap(twoOpt.distanceKm),
    order: twoOpt.order,
    evaluatedRoutes: twoOpt.evaluatedRoutes,
    isOptimal: calcGap(twoOpt.distanceKm) < 0.01,
  });

  results.push({
    id: 'nearest-neighbor',
    name: 'Nearest Neighbor',
    complexity: 'O(N²)',
    description: 'Heuristik rakus (greedy) yang selalu memilih titik terdekat berikutnya secara lokal.',
    distanceKm: nn.distanceKm,
    timeMs: nn.timeMs,
    gapPct: calcGap(nn.distanceKm),
    order: nn.order,
    evaluatedRoutes: nn.evaluatedRoutes,
    isOptimal: calcGap(nn.distanceKm) < 0.01,
  });

  return results;
}
