package com.oorja.backend.controller;

import com.oorja.backend.dto.request.RoiRequest;
import com.oorja.backend.dto.response.RoiResponse;
import com.oorja.backend.service.RoiService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/roi")
@RequiredArgsConstructor
@Validated
public class RoiController {

    private final RoiService service;

    @PostMapping("/calculate")
    public RoiResponse calculate(@Valid @RequestBody RoiRequest request) {
        return service.calculate(request);
    }

    @GetMapping("/suggest-size")
    public Map<String, Double> suggestSize(@RequestParam @Positive double monthlyUnits) {
        return Map.of("systemKw", service.suggestSizeKw(monthlyUnits));
    }
}
