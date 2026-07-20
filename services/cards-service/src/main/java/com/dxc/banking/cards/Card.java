package com.dxc.banking.cards;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import java.math.BigDecimal;

@Entity
public class Card {

    public enum Status { ACTIVE, BLOCKED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long accountId;

    private String maskedNumber;

    private BigDecimal dailyLimit;

    @Enumerated(EnumType.STRING)
    private Status status;

    protected Card() {
    }

    public Card(Long accountId, String maskedNumber, BigDecimal dailyLimit) {
        this.accountId = accountId;
        this.maskedNumber = maskedNumber;
        this.dailyLimit = dailyLimit;
        this.status = Status.ACTIVE;
    }

    public Long getId() {
        return id;
    }

    public Long getAccountId() {
        return accountId;
    }

    public String getMaskedNumber() {
        return maskedNumber;
    }

    public BigDecimal getDailyLimit() {
        return dailyLimit;
    }

    public Status getStatus() {
        return status;
    }

    public void block() {
        this.status = Status.BLOCKED;
    }
}
