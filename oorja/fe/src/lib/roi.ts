import { API_BASE_URL } from "./api";

export interface RoiRequest {
  systemKw: number;
  costPerKw: number;
  subsidy: number | null; // null = auto-estimate on the server
  tariff: number;
  sunHours: number;
  performanceFactor: number;
  tariffEscalationPct: number;
  degradationPct: number;
  annualOm: number;
  inverterCost: number;
  inverterYear: number;
  lifeYears: number;
}

export interface YearRow {
  year: number;
  units: number;
  tariff: number;
  savings: number;
  cumulative: number;
}

export interface RoiResponse {
  grossCost: number;
  subsidy: number;
  netCost: number;
  year1Units: number;
  monthlySavings: number;
  paybackYears: number | null;
  lifetimeBillSavings: number;
  lifetimeNetSavings: number;
  roiMultiple: number;
  lifetimeUnits: number;
  co2Tonnes: number;
  years: YearRow[];
}

export const RoiApi = {
  async calculate(req: RoiRequest, signal?: AbortSignal): Promise<RoiResponse> {
    const res = await fetch(`${API_BASE_URL}/api/roi/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
    if (!res.ok) throw new Error("Please check your inputs and try again.");
    return res.json();
  },

  async suggestSize(monthlyUnits: number): Promise<number> {
    const res = await fetch(`${API_BASE_URL}/api/roi/suggest-size?monthlyUnits=${encodeURIComponent(monthlyUnits)}`);
    if (!res.ok) throw new Error("Enter your monthly units first.");
    const data = await res.json();
    return data.systemKw;
  },
};
