package com.dxc.banking.payments;

import org.springframework.security.oauth2.jwt.Jwt;

public final class Roles {

    private Roles() {
    }

    public static boolean isAdmin(Jwt jwt) {
        var roles = jwt.getClaimAsStringList("roles");
        return roles != null && roles.contains("ROLE_ADMIN");
    }
}
