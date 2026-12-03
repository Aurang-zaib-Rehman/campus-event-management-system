<?php
declare(strict_types=1);

/**
 * UniEvents — Pure PHP Stateless HS256 JWT Handler
 * Validates cryptographic signatures with hash_equals() and enforces <= 24h expiry.
 */
final class JwtHandler
{
    private const MAX_TTL_SECONDS = 86400; // 24 hours max per AGENT.md

    /**
     * Sign an HS256 JWT containing mandatory iss, iat, exp, sub, and role claims.
     */
    public static function encode(int $userId, string $role, array $extraClaims = []): string
    {
        $env = Database::getEnv();
        $secret = (string) ($env['JWT_SECRET'] ?? '');
        if (strlen($secret) < 32) {
            throw new RuntimeException('JWT_SECRET must be at least 32 characters long.');
        }

        $issuer = (string) ($env['JWT_ISSUER'] ?? 'unievents-campus-portal');
        $configuredTtl = (int) ($env['JWT_TTL_SECONDS'] ?? self::MAX_TTL_SECONDS);
        $ttl = max(60, min($configuredTtl, self::MAX_TTL_SECONDS));

        $now = time();
        $header = [
            'alg' => 'HS256',
            'typ' => 'JWT',
        ];

        $payload = array_merge($extraClaims, [
            'iss'  => $issuer,
            'iat'  => $now,
            'exp'  => $now + $ttl,
            'sub'  => $userId,
            'role' => $role,
        ]);

        $encodedHeader  = self::base64UrlEncode(json_encode($header, JSON_THROW_ON_ERROR));
        $encodedPayload = self::base64UrlEncode(json_encode($payload, JSON_THROW_ON_ERROR));

        $signingInput = $encodedHeader . '.' . $encodedPayload;
        $signature    = hash_hmac('sha256', $signingInput, $secret, true);

        return $signingInput . '.' . self::base64UrlEncode($signature);
    }

    /**
     * Decode and cryptographically verify an HS256 JWT.
     *
     * @throws RuntimeException When the token is malformed, tampered, or expired.
     */
    public static function decode(string $token): array
    {
        $parts = explode('.', trim($token));
        if (count($parts) !== 3) {
            throw new RuntimeException('Malformed authentication token.');
        }

        [$encodedHeader, $encodedPayload, $encodedSignature] = $parts;

        $headerJson  = self::base64UrlDecode($encodedHeader);
        $payloadJson = self::base64UrlDecode($encodedPayload);
        $signature   = self::base64UrlDecode($encodedSignature);

        if ($headerJson === false || $payloadJson === false || $signature === false) {
            throw new RuntimeException('Invalid token encoding.');
        }

        try {
            $header  = json_decode($headerJson, true, 16, JSON_THROW_ON_ERROR);
            $payload = json_decode($payloadJson, true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new RuntimeException('Corrupted authentication token.');
        }

        if (!is_array($header) || !is_array($payload)) {
            throw new RuntimeException('Invalid token structure.');
        }

        if (($header['alg'] ?? null) !== 'HS256' || ($header['typ'] ?? null) !== 'JWT') {
            throw new RuntimeException('Unsupported token algorithm.');
        }

        $env = Database::getEnv();
        $secret = (string) ($env['JWT_SECRET'] ?? '');
        $expectedSig = hash_hmac('sha256', $encodedHeader . '.' . $encodedPayload, $secret, true);

        if (!hash_equals($expectedSig, $signature)) {
            throw new RuntimeException('Invalid token signature.');
        }

        $issuer = (string) ($env['JWT_ISSUER'] ?? 'unievents-campus-portal');
        if (($payload['iss'] ?? null) !== $issuer) {
            throw new RuntimeException('Untrusted token issuer.');
        }

        $now = time();
        if (!isset($payload['exp']) || !is_int($payload['exp']) || $payload['exp'] <= $now) {
            throw new RuntimeException('Session expired. Please sign in again.');
        }

        if (!isset($payload['sub']) || !is_int($payload['sub']) || !isset($payload['role'])) {
            throw new RuntimeException('Incomplete authentication claims.');
        }

        return $payload;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string|false
    {
        $remainder = strlen($data) % 4;
        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        return base64_decode(strtr($data, '-_', '+/'), true);
    }
}
