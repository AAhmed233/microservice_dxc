package com.dxc.banking.payments;

import jakarta.validation.constraints.NotBlank;

public record BeneficiaryRequest(@NotBlank String label, @NotBlank String iban) {
}
