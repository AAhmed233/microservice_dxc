package com.dxc.banking.loans;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record LoanApplicationRequest(
        @NotNull Long accountId,
        @NotNull @DecimalMin("1") BigDecimal principal,
        @NotNull @Min(1) Integer termMonths) {
}
