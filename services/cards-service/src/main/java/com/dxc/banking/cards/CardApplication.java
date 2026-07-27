package com.dxc.banking.cards;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
public class CardApplication {

    public enum Status { PENDING, APPROVED, REJECTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String ownerUsername;

    private Long accountId;

    private BigDecimal requestedDailyLimit;

    @Enumerated(EnumType.STRING)
    private Status status;

    private Long resultingCardId;

    private Instant requestedAt;

    protected CardApplication() {
    }

    public CardApplication(String ownerUsername, Long accountId, BigDecimal requestedDailyLimit) {
        this.ownerUsername = ownerUsername;
        this.accountId = accountId;
        this.requestedDailyLimit = requestedDailyLimit;
        this.status = Status.PENDING;
        this.requestedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public String getOwnerUsername() {
        return ownerUsername;
    }

    public Long getAccountId() {
        return accountId;
    }

    public BigDecimal getRequestedDailyLimit() {
        return requestedDailyLimit;
    }

    public Status getStatus() {
        return status;
    }

    public Long getResultingCardId() {
        return resultingCardId;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public void approve(Long resultingCardId) {
        this.status = Status.APPROVED;
        this.resultingCardId = resultingCardId;
    }

    public void reject() {
        this.status = Status.REJECTED;
    }
}
