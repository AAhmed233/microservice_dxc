package com.dxc.banking.payments;

public record AccountLookupDto(Long id, String iban, String ownerUsername) {
}
