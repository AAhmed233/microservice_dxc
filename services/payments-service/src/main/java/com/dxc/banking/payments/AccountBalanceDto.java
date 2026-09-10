package com.dxc.banking.payments;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.math.BigDecimal;

/**
 * Reponse partielle de GET /accounts/{id} (accounts-service), utilisee
 * uniquement pour la verification SYNCHRONE de solde suffisant avant de
 * creer un virement. Champs supplementaires (iban, ownerUsername) ignores.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record AccountBalanceDto(Long id, BigDecimal balance) {
}
