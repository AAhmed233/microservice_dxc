package com.dxc.banking.accounts;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
public class AccountRequest {

    public enum Status { PENDING, APPROVED, REJECTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String username;

    private BigDecimal initialDeposit;

    @Enumerated(EnumType.STRING)
    private Status status;

    private Long resultingAccountId;

    private Instant requestedAt;

    protected AccountRequest() {
    }

    public AccountRequest(String username, BigDecimal initialDeposit) {
        this.username = username;
        this.initialDeposit = initialDeposit;
        this.status = Status.PENDING;
        this.requestedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public BigDecimal getInitialDeposit() {
        return initialDeposit;
    }

    public Status getStatus() {
        return status;
    }

    public Long getResultingAccountId() {
        return resultingAccountId;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public void approve(Long resultingAccountId) {
        this.status = Status.APPROVED;
        this.resultingAccountId = resultingAccountId;
    }

    public void reject() {
        this.status = Status.REJECTED;
    }
}
