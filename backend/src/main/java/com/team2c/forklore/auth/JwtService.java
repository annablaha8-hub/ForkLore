package com.team2c.forklore.auth;

import java.time.Duration;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.stereotype.Service;

/** Issues and validates JWT access tokens. */
@Service
public class JwtService {

    private final JwtEncoder encoder;
    private final JwtDecoder decoder;
    private final String issuer;
    private final Duration expiration;

    /**
     * Creates the service using the configured issuer and token lifetime.
     *
     * @param encoder the encoder used to sign tokens
     * @param decoder the decoder used to verify tokens
     * @param issuer the issuer included in and required by tokens
     * @param expiration the token lifetime
     */
    public JwtService(JwtEncoder encoder, JwtDecoder decoder,
            @Value("${forklore.jwt.issuer}") String issuer,
            @Value("${forklore.jwt.expiration}") Duration expiration) {
        if (issuer.isBlank() || expiration.isNegative() || expiration.isZero()) {
            throw new IllegalStateException("JWT issuer and positive expiration are required");
        }
        this.encoder = encoder;
        this.decoder = decoder;
        this.issuer = issuer;
        this.expiration = expiration;
    }

    /**
     * Signs a token with the user ID as its subject and a bounded lifetime.
     *
     * @param userId the authenticated user's database ID
     * @return the compact signed JWT
     */
    public String generateToken(Long userId) {
        if (userId == null) {
            throw new IllegalArgumentException("A user ID is required to issue a JWT");
        }
        Instant issuedAt = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject(userId.toString())
                .issuedAt(issuedAt)
                .expiresAt(issuedAt.plus(expiration))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    /**
     * Verifies a token's signature, issuer, and timestamps.
     *
     * @param token the compact JWT to verify
     * @return the validated JWT and its claims
     * @throws org.springframework.security.oauth2.jwt.JwtException when validation fails
     */
    public Jwt validateToken(String token) {
        return decoder.decode(token);
    }
}
