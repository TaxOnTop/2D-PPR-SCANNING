
import { GoogleGenAI, Type } from "@google/genai";
import { InspectionResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SYSTEM_PROMPT = `
You are a high-speed industrial inspection AI. Compare CAD (Left) vs Scan (Right).

CORE ANALYSIS ENGINE:
1. PPR = Scan / CAD.
2. DISCREPANCY: Identify if the local ratio (PPR) of a feature significantly deviates from the overall part's shrinkage (global PPR).
3. COORDINATES: All coordinates must be % (0-100) relative to their respective halves.
4. DEFECTS: ONLY put red bounding boxes (affected_region_mm) around the REAL part (Right).
5. DENSE MEASUREMENTS: Provide 8-12 measurement pairs. For each, give 'cad_start/end' (Left side coordinates) and 'scan_start/end' (Right side coordinates).
6. COMPARISON: Show the "Ideal" blueprint dimensions on the Left and the "Measured" discrepancies on the Right.

OUTPUT: VALID JSON ONLY.
`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    overall_status: { type: Type.STRING, enum: ["PASS", "FAIL"] },
    global_ppr_mean: { type: Type.NUMBER },
    global_ppr_std: { type: Type.NUMBER },
    defects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, enum: ["UNEVEN_SHRINKAGE", "CORE_MISMATCH", "POROSITY", "THERMAL_WARPAGE", "UNBALANCED_EJECTION"] },
          confidence: { type: Type.NUMBER },
          affected_region_mm: {
            type: Type.OBJECT,
            properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, width: { type: Type.NUMBER }, height: { type: Type.NUMBER } }
          },
          local_ppr_stats: {
            type: Type.OBJECT,
            properties: { mean: { type: Type.NUMBER }, std: { type: Type.NUMBER } }
          },
          root_cause_hypothesis: { type: Type.STRING },
          process_recommendation: { type: Type.STRING },
          measurements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                cad_val: { type: Type.NUMBER },
                scan_val: { type: Type.NUMBER },
                ratio: { type: Type.NUMBER },
                deviation_from_nominal_pct: { type: Type.NUMBER },
                unit: { type: Type.STRING, enum: ["mm", "deg", "px"] },
                cad_start: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } } },
                cad_end: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } } },
                scan_start: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } } },
                scan_end: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } } },
                reasoning: { type: Type.STRING }
              },
              required: ["label", "cad_val", "scan_val", "ratio", "cad_start", "cad_end", "scan_start", "scan_end"]
            }
          }
        },
        required: ["type", "confidence", "affected_region_mm", "measurements"]
      }
    },
    orchestration_flags: {
      type: Type.OBJECT,
      properties: {
        reinspect: { type: Type.BOOLEAN },
        route_to_alternate_supplier: { type: Type.BOOLEAN },
        process_adjustment_required: { type: Type.BOOLEAN }
      }
    }
  },
  required: ["overall_status", "global_ppr_mean", "global_ppr_std", "defects", "orchestration_flags"]
};

export async function analyzeInspection(cadImageBase64: string, scanImageBase64: string): Promise<InspectionResult> {
  const model = 'gemini-3-flash-preview';
  
  const cadPart = { inlineData: { mimeType: 'image/png', data: cadImageBase64.split(',')[1] || cadImageBase64 } };
  const scanPart = { inlineData: { mimeType: 'image/png', data: scanImageBase64.split(',')[1] || scanImageBase64 } };

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: "Inspect CAD vs Scan. Dense comparison (10+ points). Focus on ratio discrepancies. Speed over depth." }, cadPart, scanPart] }],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: responseSchema,
      thinkingConfig: { thinkingBudget: 0 }
    }
  });

  return JSON.parse(response.text);
}
