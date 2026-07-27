package com.dxc.banking.payments;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

@Entity
public class Beneficiary {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String ownerUsername;

    private String label;

    private String iban;

    private Long accountId;

    protected Beneficiary() {
    }

    public Beneficiary(String ownerUsername, String label, String iban, Long accountId) {
        this.ownerUsername = ownerUsername;
        this.label = label;
        this.iban = iban;
        this.accountId = accountId;
    }

    public Long getId() {
        return id;
    }

    public String getOwnerUsername() {
        return ownerUsername;
    }

    public String getLabel() {
        return label;
    }

    public String getIban() {
        return iban;
    }

    public Long getAccountId() {
        return accountId;
    }
}
