package com.oorja.backend.service;

import com.oorja.backend.dto.request.RoiRequest;
import com.oorja.backend.dto.response.RoiResponse;
import com.oorja.backend.dto.response.YearRow;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class RoiService {

    static final double GRID_KG_CO2_PER_KWH = 0.82;
    static final double UNITS_PER_KW_PER_MONTH = 120;

    /** PM Surya Ghar (residential): Rs 30,000/kW up to 2 kW, Rs 18,000 for the 3rd kW, max Rs 78,000. Verify current values. */
    public double estimateSubsidy(double kw) {
        return Math.min(kw, 2) * 30_000 + Math.min(Math.max(kw - 2, 0), 1) * 18_000;
    }

    public double suggestSizeKw(double monthlyUnits) {
        double kw = Math.round(monthlyUnits / UNITS_PER_KW_PER_MONTH * 2) / 2.0;
        return Math.min(20, Math.max(1, kw));
    }

    public RoiResponse calculate(RoiRequest r) {
        double gross = r.systemKw() * r.costPerKw();
        double subsidy = Math.min(r.subsidy() == null ? estimateSubsidy(r.systemKw()) : r.subsidy(), gross);
        double net = gross - subsidy;

        double year1Units = r.systemKw() * r.sunHours() * 365 * r.performanceFactor();
        double esc = r.tariffEscalationPct() / 100;
        double deg = r.degradationPct() / 100;

        List<YearRow> rows = new ArrayList<>();
        double cumulative = -net, billSavings = 0, totalUnits = 0;
        Double payback = null;

        for (int year = 1; year <= r.lifeYears(); year++) {
            double units = year1Units * Math.pow(1 - deg, year - 1);
            double tariff = r.tariff() * Math.pow(1 + esc, year - 1);
            double bill = units * tariff;
            double savings = bill - r.annualOm() - (year == r.inverterYear() ? r.inverterCost() : 0);

            double before = cumulative;
            cumulative += savings;
            billSavings += bill;
            totalUnits += units;

            if (payback == null && cumulative >= 0) {
                payback = (year - 1) + (-before) / (cumulative - before);
            }
            rows.add(new YearRow(year, units, tariff, savings, cumulative));
        }

        return new RoiResponse(
                gross, subsidy, net, year1Units,
                year1Units / 12 * r.tariff(),
                payback, billSavings, cumulative,
                net > 0 ? cumulative / net : 0,
                totalUnits, totalUnits * GRID_KG_CO2_PER_KWH / 1000,
                rows);
    }
}
