package com.dxc.banking.loans;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ApproveLoanRequest(@NotNull @DecimalMin("0") BigDecimal annualInterestRate) {
}
