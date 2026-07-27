package com.dxc.banking.accounts;

import java.math.BigDecimal;

public record AccountOpeningRequestBody(BigDecimal initialDeposit) {
}
