package com.dxc.banking.accounts;

import java.math.BigDecimal;

public record PaymentCreatedEvent(Long paymentId, Long fromAccountId, Long toAccountId, BigDecimal amount) {
}
