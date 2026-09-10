package com.dxc.banking.payments;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/**
 * Virement entre deux comptes appartenant au MEME utilisateur authentifie.
 * A la difference de {@link PaymentRequest} (paiement vers un beneficiaire),
 * aucune notion de beneficiaire n'intervient ici : les deux comptes sont
 * verifies comme appartenant a l'appelant par le controleur.
 */
public record OwnTransferRequest(
        @NotNull Long fromAccountId,
        @NotNull Long toAccountId,
        @NotNull @DecimalMin(value = "0.01") BigDecimal amount) {
}
