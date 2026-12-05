import { useEffect, useState } from "react";
import { Calculator } from "lucide-react";
import { RoiApi, type RoiRequest, type RoiResponse } from "../lib/roi";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

const DEFAULTS: RoiRequest = {
  systemKw: 3,
  costPerKw: 60000,
  subsidy: 0,
  tariff: 7,
  sunHours: 5,
  performanceFactor: 0.8,
  tariffEscalationPct: 4,
  degradationPct: 0.5,
  annualOm: 1500,
  inverterCost: 25000,
  inverterYear: 12,
  lifeYears: 25,
};

function paybackText(y: number) {
  const yrs = Math.floor(y), mo = Math.round((y - yrs) * 12);
  return `${yrs ? yrs + " yr " : ""}${mo ? mo + " mo" : ""}`.trim() || "Under 1 month";
}

export function SolarRoiCalculator() {
  const [form, setForm] = useState<RoiRequest>(DEFAULTS);
  const [units, setUnits] = useState(350);
  const [result, setResult] = useState<RoiResponse | null>(null);
  const [error, setError] = useState("");
  const [suggesting, setSuggesting] = useState(false);

  const set = <K extends keyof RoiRequest>(k: K, v: RoiRequest[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const num = (k: keyof RoiRequest) => (e: React.ChangeEvent<HTMLInputElement>) =>
    set(k, (Number(e.target.value) || 0) as never);

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      RoiApi.calculate(form, ctrl.signal)
        .then((r) => { setResult(r); setError(""); })
        .catch((e: Error) => { if (e.name !== "AbortError") setError(e.message); });
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [form]);

  const onSuggest = () => {
    setSuggesting(true);
    RoiApi.suggestSize(units)
      .then((kw) => { set("systemKw", kw); setError(""); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setSuggesting(false));
  };

  const field = (label: string, key: keyof RoiRequest, step = "any") => (
    <div className="roi-f">
      <label htmlFor={`roi-${key}`}>{label}</label>
      <input id={`roi-${key}`} type="number" step={step} value={form[key] ?? ""} onChange={num(key)} />
    </div>
  );

  return (
    <section className="section roi-section" id="roi-calculator">
      <div className="section-heading">
        <div>
          <span className="kicker">SOLAR ROI CALCULATOR</span>
          <h2>See how fast solar <em>pays you back.</em></h2>
          <p className="roi-lead">
            Enter your system size and electricity tariff to estimate initial installation cost, monthly savings, payback period, and lifetime returns.
          </p>
        </div>
        <div className="roi-badge-pill"><Calculator size={16} /> Live estimate</div>
      </div>

      <div className="roi-grid">
        <div className="roi-card" aria-label="Solar ROI inputs">
          <h3>Your system</h3>
          <p className="roi-sub">Defaults are typical for a home in Rajasthan. Change them to match your quote.</p>

          <div className="roi-f">
            <label htmlFor="roi-kwr">System size <span>{form.systemKw} kW</span></label>
            <input
              id="roi-kwr"
              type="range"
              min={1}
              max={20}
              step={0.5}
              value={form.systemKw}
              onChange={num("systemKw")}
            />
          </div>

          <div className="roi-two">
            <div className="roi-f">
              <label htmlFor="roi-units">Monthly use (units)</label>
              <input
                id="roi-units"
                type="number"
                min={0}
                value={units}
                onChange={(e) => setUnits(Number(e.target.value) || 0)}
              />
            </div>
            <div className="roi-f">
              <label>&nbsp;</label>
              <button className="roi-btn" type="button" onClick={onSuggest} disabled={suggesting}>
                {suggesting ? "Calculating..." : "Suggest size"}
              </button>
            </div>
          </div>

          <div className="roi-two">
            {field("Cost per kW (₹)", "costPerKw")}
            {field("Tariff (₹/unit)", "tariff", "0.1")}
          </div>

          <details className="roi-adv">
            <summary>Advanced assumptions</summary>
            <div className="roi-two">
              {field("Peak sun hours/day", "sunHours", "0.1")}
              {field("Performance factor", "performanceFactor", "0.01")}
              {field("Tariff rise (%/yr)", "tariffEscalationPct", "0.5")}
              {field("Degradation (%/yr)", "degradationPct", "0.1")}
              {field("Upkeep (₹/yr)", "annualOm")}
              {field("Inverter swap (₹)", "inverterCost")}
              {field("Inverter swap year", "inverterYear", "1")}
              {field("System life (years)", "lifeYears", "1")}
            </div>
          </details>
        </div>

        <div aria-label="Solar ROI results" aria-live="polite">
          {error && <p className="roi-err" role="alert">{error}</p>}
          {result && (
            <>
              <div className="roi-kpis">
                <div className="roi-kpi roi-kpi-hero">
                  <div>
                    <small>Estimated lifetime savings (net of cost)</small>
                    <strong>{inr(result.lifetimeNetSavings)}</strong>
                    <p>
                      {form.lifeYears}-year bill savings {inr(result.lifetimeBillSavings)}, minus cost, upkeep and inverter swap
                    </p>
                  </div>
                  <span className="roi-tag">{result.roiMultiple.toFixed(1)}× your investment</span>
                </div>

                <div className="roi-kpi">
                  <small>Initial installation cost</small>
                  <strong>{inr(result.netCost)}</strong>
                  <p>{form.systemKw} kW × {inr(form.costPerKw)}/kW</p>
                </div>

                <div className="roi-kpi">
                  <small>Monthly electricity savings</small>
                  <strong>{inr(result.monthlySavings)}</strong>
                  <p>{Math.round(result.year1Units / 12)} units/month × ₹{form.tariff} (Year 1)</p>
                </div>

                <div className="roi-kpi">
                  <small>Payback period</small>
                  <strong>
                    {result.paybackYears === null ? `Over ${form.lifeYears} yrs` : `${result.paybackYears.toFixed(1)} years`}
                  </strong>
                  <p>
                    {result.paybackYears === null
                      ? "Costs aren’t recovered in the system life"
                      : `${paybackText(result.paybackYears)}, with tariff rise and degradation`}
                  </p>
                </div>

                <div className="roi-kpi">
                  <small>Clean energy over lifetime</small>
                  <strong>{Math.round(result.lifetimeUnits / 1000).toLocaleString("en-IN")} MWh</strong>
                  <p>≈ {result.co2Tonnes.toFixed(0)} tonnes CO₂ avoided</p>
                </div>
              </div>

              <p className="roi-note">
                Estimates only. Actual output depends on shade, tilt, cleaning and your DISCOM’s net-metering rules.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
