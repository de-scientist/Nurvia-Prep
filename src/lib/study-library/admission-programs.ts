export const ATI_TEAS_PROGRAM_ID = 3 as const;
export const HESI_A2_PROGRAM_ID = 5 as const;

export type AdmissionProgramId = typeof ATI_TEAS_PROGRAM_ID | typeof HESI_A2_PROGRAM_ID;
export type AdmissionPathway = "ATI_TEAS" | "HESI_A2";

export const ADMISSION_PROGRAM_IDS = new Set<number>([
  ATI_TEAS_PROGRAM_ID,
  HESI_A2_PROGRAM_ID,
]);

export const ADMISSION_PROGRAM_NAMES: Record<AdmissionProgramId, string> = {
  [ATI_TEAS_PROGRAM_ID]: "ATI TEAS",
  [HESI_A2_PROGRAM_ID]: "HESI A2",
};

export function isAdmissionPathway(value: unknown): value is AdmissionPathway {
  return value === "ATI_TEAS" || value === "HESI_A2";
}

export function normalizeAdmissionPathway(raw?: string | null): AdmissionPathway | null {
  const val = String(raw ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (val === "ATI_TEAS" || val === "TEAS") return "ATI_TEAS";
  if (val === "HESI_A2" || val === "HESIA2") return "HESI_A2";
  return null;
}

export function parseAdmissionProgramId(raw: unknown): AdmissionProgramId | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") {
    if (raw === ATI_TEAS_PROGRAM_ID || raw === HESI_A2_PROGRAM_ID) return raw;
    return null;
  }
  const str = String(raw).trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  if (num === ATI_TEAS_PROGRAM_ID || num === HESI_A2_PROGRAM_ID) return num;
  return null;
}

export function admissionProgramIdForPathway(pathway: AdmissionPathway): AdmissionProgramId {
  return pathway === "ATI_TEAS" ? ATI_TEAS_PROGRAM_ID : HESI_A2_PROGRAM_ID;
}

export function admissionPathwayForProgramId(programId: AdmissionProgramId): AdmissionPathway {
  return programId === ATI_TEAS_PROGRAM_ID ? "ATI_TEAS" : "HESI_A2";
}
