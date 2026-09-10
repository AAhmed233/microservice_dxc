package com.dxc.banking.accounts;

public record PaymentFailedEvent(Long paymentId, String reason) {
}
