package com.dxc.banking.cards;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record ApproveCardRequest(@NotNull @DecimalMin("0.01") BigDecimal dailyLimit) {
}
