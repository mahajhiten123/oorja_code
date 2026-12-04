package com.oorja.backend.dto.response;

import java.util.List;

public record RoiResponse(
        double grossCost,
        double subsidy,
        double netCost,
        double year1Units,
        double monthlySavings,
        Double paybackYears,          // null if never recovered within system life
        double lifetimeBillSavings,
        double lifetimeNetSavings,
        double roiMultiple,
        double lifetimeUnits,
        double co2Tonnes,
        List<YearRow> years) {
}
