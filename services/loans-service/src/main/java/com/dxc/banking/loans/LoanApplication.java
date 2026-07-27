package com.dxc.banking.loans;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
public class LoanApplication {

    public enum Status { PENDING, APPROVED, REJECTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String ownerUsername;

    private Long accountId;

    private BigDecimal principal;

    private Integer termMonths;

    @Enumerated(EnumType.STRING)
    private Status status;

    private Long resultingLoanId;

    private Instant requestedAt;

    protected LoanApplication() {
    }

    public LoanApplication(String ownerUsername, Long accountId, BigDecimal principal, Integer termMonths) {
        this.ownerUsername = ownerUsername;
        this.accountId = accountId;
        this.principal = principal;
        this.termMonths = termMonths;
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

    public BigDecimal getPrincipal() {
        return principal;
    }

    public Integer getTermMonths() {
        return termMonths;
    }

    public Status getStatus() {
        return status;
    }

    public Long getResultingLoanId() {
        return resultingLoanId;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public void approve(Long resultingLoanId) {
        this.status = Status.APPROVED;
        this.resultingLoanId = resultingLoanId;
    }

    public void reject() {
        this.status = Status.REJECTED;
    }
}
