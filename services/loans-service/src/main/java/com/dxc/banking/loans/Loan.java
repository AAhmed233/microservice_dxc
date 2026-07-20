package com.dxc.banking.loans;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import java.math.BigDecimal;

@Entity
public class Loan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long accountId;

    private BigDecimal principal;

    private BigDecimal annualInterestRate;

    private Integer termMonths;

    private BigDecimal monthlyPayment;

    protected Loan() {
    }

    public Loan(Long accountId, BigDecimal principal, BigDecimal annualInterestRate,
                Integer termMonths, BigDecimal monthlyPayment) {
        this.accountId = accountId;
        this.principal = principal;
        this.annualInterestRate = annualInterestRate;
        this.termMonths = termMonths;
        this.monthlyPayment = monthlyPayment;
    }

    public Long getId() {
        return id;
    }

    public Long getAccountId() {
        return accountId;
    }

    public BigDecimal getPrincipal() {
        return principal;
    }

    public BigDecimal getAnnualInterestRate() {
        return annualInterestRate;
    }

    public Integer getTermMonths() {
        return termMonths;
    }

    public BigDecimal getMonthlyPayment() {
        return monthlyPayment;
    }
}
