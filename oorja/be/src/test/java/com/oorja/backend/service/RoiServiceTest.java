package com.oorja.backend.service;

import com.oorja.backend.dto.request.RoiRequest;
import com.oorja.backend.dto.response.RoiResponse;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RoiServiceTest {

    private final RoiService service = new RoiService();

    private RoiRequest sample(Double subsidy) {
        return new RoiRequest(3, 60_000, subsidy, 7, 5, 0.8, 4, 0.5, 1_500, 25_000, 12, 25);
    }

    @Test
    void autoSubsidyAndNetCost() {
        RoiResponse r = service.calculate(sample(null));
        assertEquals(180_000, r.grossCost(), 0.01);
        assertEquals(78_000, r.subsidy(), 0.01);
        assertEquals(102_000, r.netCost(), 0.01);
    }

    @Test
    void monthlySavingsAndPayback() {
        RoiResponse r = service.calculate(sample(null));
        assertEquals(2_555, r.monthlySavings(), 1);
        assertNotNull(r.paybackYears());
        assertTrue(r.paybackYears() > 3 && r.paybackYears() < 5);
        assertEquals(25, r.years().size());
        assertTrue(r.lifetimeNetSavings() > 0);
    }

    @Test
    void neverPaysBackWhenTariffIsZero() {
        RoiRequest req = new RoiRequest(3, 60_000, 0.0, 0, 5, 0.8, 4, 0.5, 1_500, 25_000, 12, 25);
        assertNull(service.calculate(req).paybackYears());
    }
}
