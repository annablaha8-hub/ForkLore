package com.team2c.forklore.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtException;

/** Tests JWT issuance and validation with the configured signing key. */
@SpringBootTest
class JwtServiceTest {

    @Autowired
    private JwtService jwtService;

    @Autowired
    private JwtEncoder encoder;

    @Value("${forklore.jwt.issuer}")
    private String issuer;

    @Test
    void issuesTokenWithUserSubjectAndExpectedIssuer() {
        Jwt token = jwtService.validateToken(jwtService.generateToken(42L));

        assertEquals("42", token.getSubject());
        assertEquals(issuer, token.getClaimAsString("iss"));
        assertTrue(token.getExpiresAt().isAfter(Instant.now()));
    }

    @Test
    void rejectsMalformedAndInvalidSignatureTokens() {
        assertThrows(JwtException.class, () -> jwtService.validateToken("not-a-jwt"));

        String[] parts = jwtService.generateToken(42L).split("\\.");
        parts[2] = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[32]);
        assertThrows(JwtException.class,
                () -> jwtService.validateToken(String.join(".", parts)));
    }

    @Test
    void rejectsExpiredTokens() {
        Instant now = Instant.now();
        String expiredToken = encodeToken(issuer, now.minusSeconds(120), now.minusSeconds(60));

        assertThrows(JwtException.class, () -> jwtService.validateToken(expiredToken));
    }

    @Test
    void rejectsTokensFromAnotherIssuer() {
        Instant now = Instant.now();
        String wrongIssuerToken = encodeToken("other-service", now, now.plusSeconds(60));

        assertThrows(JwtException.class, () -> jwtService.validateToken(wrongIssuerToken));
    }

    private String encodeToken(String tokenIssuer, Instant issuedAt, Instant expiresAt) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(tokenIssuer)
                .subject("42")
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
