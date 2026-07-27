package com.dxc.banking.accounts;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;

@Component
public class IbanGenerator {

    private final SecureRandom random = new SecureRandom();

    public String generate() {
        StringBuilder digits = new StringBuilder();
        for (int i = 0; i < 23; i++) {
            digits.append(random.nextInt(10));
        }
        return "FR76" + digits;
    }
}
