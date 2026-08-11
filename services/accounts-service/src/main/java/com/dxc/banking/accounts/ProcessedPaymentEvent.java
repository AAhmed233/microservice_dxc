package com.dxc.banking.accounts;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

import java.time.Instant;

@Entity
public class ProcessedPaymentEvent {

    @Id
    private Long paymentId;

    private Instant processedAt;

    protected ProcessedPaymentEvent() {
    }

    public ProcessedPaymentEvent(Long paymentId) {
        this.paymentId = paymentId;
        this.processedAt = Instant.now();
    }

    public Long getPaymentId() {
        return paymentId;
    }

    public Instant getProcessedAt() {
        return processedAt;
    }
}
