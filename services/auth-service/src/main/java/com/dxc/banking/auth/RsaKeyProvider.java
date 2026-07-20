package com.dxc.banking.auth;

import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Generates an ephemeral RSA key pair at startup so the service can sign tokens
 * without a pre-provisioned key. A real deployment would load this from a vault
 * instead, since keys must stay stable across restarts and replicas.
 */
@Component
public class RsaKeyProvider {

    private final RSAKey rsaKey;

    public RsaKeyProvider() throws Exception {
        this.rsaKey = new RSAKeyGenerator(2048)
                .keyID(UUID.randomUUID().toString())
                .generate();
    }

    public RSAKey getSigningKey() {
        return rsaKey;
    }

    public RSAKey getPublicJwk() {
        return rsaKey.toPublicJWK();
    }
}
