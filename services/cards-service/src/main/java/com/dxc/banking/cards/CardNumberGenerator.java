package com.dxc.banking.cards;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;

@Component
public class CardNumberGenerator {

    private final SecureRandom random = new SecureRandom();

    public String generateMasked() {
        String lastFour = String.format("%04d", random.nextInt(10_000));
        return "**** **** **** " + lastFour;
    }
}
