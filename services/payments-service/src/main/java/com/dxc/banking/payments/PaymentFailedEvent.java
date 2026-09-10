package com.dxc.banking.payments;

public record PaymentFailedEvent(Long paymentId, String reason) {
}
