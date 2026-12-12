export interface CoordinateNode {
  id: string;
  label: string;
  name: string;
  lat: number;
  lng: number;
}

export interface BestRecord {
  iteration: number;
  order: number[];
  distanceKm: number;
  elapsedMs: number;
  improvementPct: number;
}

export type SimulationStatus = 'idle' | 'running' | 'paused' | 'completed';

export type MapStyleId = 'carto-light' | 'osm' | 'topo';

export type AlgorithmId = 'exhaustive' | 'held-karp' | 'two-opt' | 'nearest-neighbor';

export interface AlgorithmBenchmark {
  id: AlgorithmId;
  name: string;
  complexity: string;
  description: string;
  distanceKm: number;
  timeMs: number;
  gapPct: number;
  order: number[];
  evaluatedRoutes: number;
  isOptimal: boolean;
  skipped?: boolean;
  skipReason?: string;
}

export interface PresetCity {
  id: string;
  name: string;
  region: string;
  nodes: Omit<CoordinateNode, 'id' | 'label'>[];
}
