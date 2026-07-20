package com.dxc.banking.cards;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record CardRequest(@NotNull Long accountId, @NotNull @DecimalMin("0.01") BigDecimal dailyLimit) {
}
