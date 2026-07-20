package com.dxc.banking.auth;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Date;
import java.util.List;

@Service
public class JwtService {

    private final RsaKeyProvider rsaKeyProvider;
    private final String issuer;
    private final long expirationMinutes;

    public JwtService(RsaKeyProvider rsaKeyProvider,
                       @Value("${jwt.issuer}") String issuer,
                       @Value("${jwt.expiration-minutes}") long expirationMinutes) {
        this.rsaKeyProvider = rsaKeyProvider;
        this.issuer = issuer;
        this.expirationMinutes = expirationMinutes;
    }

    public String issueToken(String username, List<String> roles) throws JOSEException {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMinutes * 60_000);

        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(username)
                .issuer(issuer)
                .issueTime(now)
                .expirationTime(expiry)
                .claim("roles", roles)
                .build();

        JWSHeader header = new JWSHeader.Builder(JWSAlgorithm.RS256)
                .keyID(rsaKeyProvider.getSigningKey().getKeyID())
                .build();

        SignedJWT signedJWT = new SignedJWT(header, claims);
        signedJWT.sign(new RSASSASigner(rsaKeyProvider.getSigningKey()));
        return signedJWT.serialize();
    }
}
