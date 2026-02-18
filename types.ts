
export enum DefectType {
  UNEVEN_SHRINKAGE = 'UNEVEN_SHRINKAGE',
  CORE_MISMATCH = 'CORE_MISMATCH',
  POROSITY = 'POROSITY',
  THERMAL_WARPAGE = 'THERMAL_WARPAGE',
  UNBALANCED_EJECTION = 'UNBALANCED_EJECTION'
}

export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FeatureMeasurement {
  label: string;
  cad_val: number;
  scan_val: number;
  ratio: number; // PPR: Scan / CAD
  deviation_from_nominal_pct: number;
  unit: 'mm' | 'deg' | 'px';
  // Coordinates relative to their respective halves (0-100)
  cad_start: { x: number, y: number };
  cad_end: { x: number, y: number };
  scan_start: { x: number, y: number };
  scan_end: { x: number, y: number };
  reasoning: string;
}

export interface Defect {
  type: DefectType;
  confidence: number;
  affected_region_mm: Region; // Only on Scan side
  local_ppr_stats: {
    mean: number;
    std: number;
  };
  root_cause_hypothesis: string;
  process_recommendation: string;
  measurements: FeatureMeasurement[];
}

export interface OrchestrationFlags {
  reinspect: boolean;
  route_to_alternate_supplier: boolean;
  process_adjustment_required: boolean;
}

export interface InspectionResult {
  overall_status: 'PASS' | 'FAIL';
  global_ppr_mean: number;
  global_ppr_std: number;
  defects: Defect[];
  orchestration_flags: OrchestrationFlags;
}

export interface ImagePair {
  cad: string | null;
  scan: string | null;
}
