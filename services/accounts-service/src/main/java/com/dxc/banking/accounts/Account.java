package com.dxc.banking.accounts;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import java.math.BigDecimal;

@Entity
public class Account {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String iban;

    private BigDecimal balance;

    private String ownerUsername;

    protected Account() {
    }

    @JsonCreator
    public Account(@JsonProperty("iban") String iban, @JsonProperty("balance") BigDecimal balance) {
        this.iban = iban;
        this.balance = balance;
    }

    public Account(String iban, BigDecimal balance, String ownerUsername) {
        this.iban = iban;
        this.balance = balance;
        this.ownerUsername = ownerUsername;
    }

    public Long getId() {
        return id;
    }

    public String getIban() {
        return iban;
    }

    public BigDecimal getBalance() {
        return balance;
    }

    public String getOwnerUsername() {
        return ownerUsername;
    }

    public void debit(BigDecimal amount) {
        this.balance = this.balance.subtract(amount);
    }

    public void credit(BigDecimal amount) {
        this.balance = this.balance.add(amount);
    }
}
