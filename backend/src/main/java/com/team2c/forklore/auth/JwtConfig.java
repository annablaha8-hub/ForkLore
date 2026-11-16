package com.team2c.forklore.auth;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

/** Configures JWT signing and validation with an externally supplied HMAC key. */
@Configuration
public class JwtConfig {

    /**
     * Decodes and validates the configured Base64 secret.
     *
     * @param encodedSecret the Base64-encoded secret from {@code JWT_SECRET}
     * @return the HMAC signing key
     */
    @Bean
    public SecretKey jwtSecretKey(@Value("${forklore.jwt.secret}") String encodedSecret) {
        byte[] keyBytes;
        try {
            // Configuration carries the secret as Base64 so arbitrary key bytes survive env vars.
            keyBytes = Base64.getDecoder().decode(encodedSecret);
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException("JWT_SECRET must be valid Base64", exception);
        }
        // HS256 requires a sufficiently strong key; fail startup rather than issue weak tokens.
        if (keyBytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must decode to at least 32 bytes");
        }
        return new SecretKeySpec(keyBytes, "HmacSHA256");
    }

    /**
     * Creates the encoder used to sign access tokens.
     *
     * @param secretKey the validated HMAC key
     * @return an HS256 JWT encoder
     */
    @Bean
    public JwtEncoder jwtEncoder(SecretKey secretKey) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(secretKey));
    }

    /**
     * Creates a decoder that verifies signatures, issuer, and standard timestamp claims.
     *
     * @param secretKey the validated HMAC key
     * @param issuer the expected issuer
     * @return a JWT decoder with the expected issuer and HS256 algorithm
     */
    @Bean
    public JwtDecoder jwtDecoder(SecretKey secretKey,
            @Value("${forklore.jwt.issuer}") String issuer) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(secretKey)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
        // In addition to signature and time checks, reject tokens from a different issuer.
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(issuer));
        return decoder;
    }
}
