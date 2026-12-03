<?php
declare(strict_types=1);

/**
 * UniEvents — Immutable Audit Trail Logger
 * Persists governance mutations (ROLE_UPDATED, EVENT_CANCELLED, MANUAL_CHECKIN, CERT_REVOKED).
 */
final class AuditLogger
{
    public static function log(
        PDO $pdo,
        ?int $actorId,
        string $actionType,
        string $targetTable,
        int $targetId,
        ?array $metadata = null
    ): void {
        $encodedMeta = null;
        if ($metadata !== null) {
            $encodedMeta = json_encode(
                $metadata,
                JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
            );
        }

        $ipAddress = self::resolveClientIp();

        $stmt = $pdo->prepare(
            'INSERT INTO audit_logs (actor_user_id, action_type, target_table, target_id, metadata, ip_address)
             VALUES (:actor_user_id, :action_type, :target_table, :target_id, :metadata, :ip_address)'
        );

        $stmt->execute([
            ':actor_user_id' => $actorId,
            ':action_type'   => substr(trim($actionType), 0, 60),
            ':target_table'  => substr(trim($targetTable), 0, 50),
            ':target_id'     => $targetId,
            ':metadata'      => $encodedMeta,
            ':ip_address'    => $ipAddress,
        ]);
    }

    private static function resolveClientIp(): ?string
    {
        $remoteAddr = $_SERVER['REMOTE_ADDR'] ?? null;
        if (!is_string($remoteAddr) || trim($remoteAddr) === '') {
            return null;
        }
        return substr(trim($remoteAddr), 0, 45);
    }
}
