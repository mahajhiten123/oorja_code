package com.oorja.backend.dto.request;

import jakarta.validation.constraints.*;

/** subsidy == null means "estimate the residential PM Surya Ghar subsidy automatically". */
public record RoiRequest(
        @DecimalMin("0.5") @DecimalMax("1000") double systemKw,
        @PositiveOrZero double costPerKw,
        @PositiveOrZero Double subsidy,
        @PositiveOrZero double tariff,
        @DecimalMin("1") @DecimalMax("8") double sunHours,
        @DecimalMin("0.5") @DecimalMax("1") double performanceFactor,
        @DecimalMin("0") @DecimalMax("20") double tariffEscalationPct,
        @DecimalMin("0") @DecimalMax("5") double degradationPct,
        @PositiveOrZero double annualOm,
        @PositiveOrZero double inverterCost,
        @Min(1) @Max(30) int inverterYear,
        @Min(5) @Max(30) int lifeYears) {
}
