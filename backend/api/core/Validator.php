<?php
declare(strict_types=1);

/**
 * UniEvents — Server-Side Schema Whitelisting, Validation & Binary MIME Guard
 */
final class Validator
{
    public const REG_NO_PATTERN = '/^[A-Za-z0-9\-]{4,30}$/';

    public const ALLOWED_IMAGE_MIMES = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
    ];

    /**
     * Parse JSON request body and enforce strict key whitelisting.
     */
    public static function parseJsonBody(array $allowedKeys = []): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        try {
            $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            Response::error('Invalid JSON request payload.', 400);
        }

        if (!is_array($decoded)) {
            Response::error('Request body must be a JSON object.', 400);
        }

        if ($allowedKeys !== []) {
            $unexpected = array_diff(array_keys($decoded), $allowedKeys);
            if ($unexpected !== []) {
                $errors = [];
                foreach ($unexpected as $field) {
                    $errors[(string) $field] = 'Unexpected field is not permitted.';
                }
                Response::error('Request contains unsupported fields.', 400, $errors);
            }
        }

        return $decoded;
    }

    /**
     * Trim string, strip null bytes/control chars, and strip HTML tags.
     */
    public static function sanitizeString(mixed $value, bool $allowNewlines = false): string
    {
        if (!is_string($value) && !is_numeric($value)) {
            return '';
        }

        $str = trim((string) $value);
        $str = str_replace("\0", '', $str);
        $str = strip_tags($str);

        if ($allowNewlines) {
            $str = preg_replace('/[^\P{C}\n\r\t]+/u', '', $str) ?? $str;
        } else {
            $str = preg_replace('/\p{C}+/u', ' ', $str) ?? $str;
            $str = preg_replace('/\s{2,}/', ' ', $str) ?? $str;
        }

        return trim($str);
    }

    public static function requireString(
        array $data,
        string $field,
        string $label,
        int $minLen,
        int $maxLen,
        array &$errors,
        bool $allowNewlines = false
    ): string {
        $value = self::sanitizeString($data[$field] ?? '', $allowNewlines);
        $len = mb_strlen($value, 'UTF-8');

        if ($len === 0) {
            $errors[$field] = "{$label} is required.";
        } elseif ($len < $minLen) {
            $errors[$field] = "{$label} must be at least {$minLen} characters.";
        } elseif ($len > $maxLen) {
            $errors[$field] = "{$label} must not exceed {$maxLen} characters.";
        }

        return $value;
    }

    public static function validateEmail(array $data, string $field, array &$errors): string
    {
        $email = strtolower(self::sanitizeString($data[$field] ?? ''));
        if ($email === '') {
            $errors[$field] = 'Email address is required.';
            return '';
        }

        if (mb_strlen($email, 'UTF-8') > 120 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $errors[$field] = 'Please provide a valid university email address.';
            return '';
        }

        return $email;
    }

    public static function validateRegNo(
        array $data,
        string $field,
        array &$errors,
        bool $required = true
    ): ?string {
        $regNo = strtoupper(self::sanitizeString($data[$field] ?? ''));
        if ($regNo === '') {
            if ($required) {
                $errors[$field] = 'Registration number is required.';
            }
            return null;
        }

        if (!preg_match(self::REG_NO_PATTERN, $regNo)) {
            $errors[$field] = 'Registration number must be 4-30 alphanumeric characters or hyphens (e.g., 23-CS-045).';
            return null;
        }

        return $regNo;
    }

    public static function validatePassword(array $data, string $field, array &$errors): string
    {
        $raw = is_string($data[$field] ?? null) ? $data[$field] : '';
        $len = strlen($raw);

        if ($len === 0) {
            $errors[$field] = 'Password is required.';
            return '';
        }

        if ($len < 8) {
            $errors[$field] = 'Password must be at least 8 characters long.';
            return '';
        }

        if ($len > 128) {
            $errors[$field] = 'Password must not exceed 128 characters.';
            return '';
        }

        if (!preg_match('/[A-Za-z]/', $raw) || !preg_match('/\d/', $raw)) {
            $errors[$field] = 'Password must contain at least one letter and one number.';
            return '';
        }

        return $raw;
    }

    public static function validateInt(
        array $data,
        string $field,
        string $label,
        int $min,
        int $max,
        array &$errors
    ): ?int {
        if (!array_key_exists($field, $data) || $data[$field] === '' || $data[$field] === null) {
            $errors[$field] = "{$label} is required.";
            return null;
        }

        $validated = filter_var($data[$field], FILTER_VALIDATE_INT);
        if ($validated === false) {
            $errors[$field] = "{$label} must be a whole number.";
            return null;
        }

        if ($validated < $min || $validated > $max) {
            $errors[$field] = "{$label} must be between {$min} and {$max}.";
            return null;
        }

        return $validated;
    }

    public static function validateEnum(
        array $data,
        string $field,
        string $label,
        array $allowedValues,
        array &$errors,
        ?string $default = null
    ): ?string {
        $raw = self::sanitizeString($data[$field] ?? '');
        if ($raw === '') {
            if ($default !== null) {
                return $default;
            }
            $errors[$field] = "{$label} is required.";
            return null;
        }

        if (!in_array($raw, $allowedValues, true)) {
            $errors[$field] = "{$label} must be one of: " . implode(', ', $allowedValues) . '.';
            return null;
        }

        return $raw;
    }

    /**
     * Validate event temporal integrity:
     * - event_date >= today (when $requireFutureDate is true)
     * - end_time > start_time
     * - reg_deadline <= CONCAT(event_date, ' ', end_time)
     */
    public static function validateEventSchedule(
        string $eventDate,
        string $startTime,
        string $endTime,
        string $regDeadline,
        array &$errors,
        bool $requireFutureDate = true
    ): void {
        $dateObj = DateTimeImmutable::createFromFormat('!Y-m-d', $eventDate);
        $validDate = $dateObj !== false && $dateObj->format('Y-m-d') === $eventDate;
        if (!$validDate) {
            $errors['event_date'] = 'Event date must follow YYYY-MM-DD format.';
        } elseif ($requireFutureDate) {
            $today = new DateTimeImmutable('today');
            if ($dateObj < $today) {
                $errors['event_date'] = 'Event date cannot be in the past.';
            }
        }

        $startObj = self::parseTime($startTime);
        if ($startObj === null) {
            $errors['start_time'] = 'Start time must follow HH:MM or HH:MM:SS format.';
        }

        $endObj = self::parseTime($endTime);
        if ($endObj === null) {
            $errors['end_time'] = 'End time must follow HH:MM or HH:MM:SS format.';
        }

        if ($startObj !== null && $endObj !== null && $endObj <= $startObj) {
            $errors['end_time'] = 'End time must be later than start time.';
        }

        $normalizedDeadline = str_replace('T', ' ', trim($regDeadline));
        $deadlineObj = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $normalizedDeadline)
            ?: DateTimeImmutable::createFromFormat('Y-m-d H:i', $normalizedDeadline);

        if ($deadlineObj === false) {
            $errors['reg_deadline'] = 'Registration deadline must be a valid date and time.';
        } elseif ($validDate && $endObj !== null) {
            $eventEnd = DateTimeImmutable::createFromFormat(
                'Y-m-d H:i:s',
                $eventDate . ' ' . $endObj->format('H:i:s')
            );
            if ($eventEnd !== false && $deadlineObj > $eventEnd) {
                $errors['reg_deadline'] = 'Registration deadline cannot be after the event end time.';
            }
        }
    }

    private static function parseTime(string $value): ?DateTimeImmutable
    {
        $trimmed = trim($value);
        foreach (['H:i:s', 'H:i'] as $format) {
            $dt = DateTimeImmutable::createFromFormat('!' . $format, $trimmed);
            if ($dt !== false && $dt->format($format) === $trimmed) {
                return $dt;
            }
        }
        return null;
    }

    /**
     * Validate uploaded image binary via finfo_file() and size limits (2MB default).
     */
    public static function validateUploadedImage(array $file, ?int $maxBytes = null): array
    {
        $env = Database::getEnv();
        $limit = $maxBytes ?? (int) ($env['UPLOAD_MAX_BYTES'] ?? 2097152);

        $uploadError = $file['error'] ?? UPLOAD_ERR_NO_FILE;
        if ($uploadError !== UPLOAD_ERR_OK) {
            return ['valid' => false, 'error' => 'Image upload failed. Please try again.'];
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            return ['valid' => false, 'error' => 'Invalid uploaded image file.'];
        }

        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > $limit) {
            $maxMb = round($limit / 1048576, 1);
            return ['valid' => false, 'error' => "Banner image must be smaller than {$maxMb} MB."];
        }

        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        if ($finfo === false) {
            return ['valid' => false, 'error' => 'Unable to inspect uploaded file type.'];
        }

        $mime = finfo_file($finfo, $tmpPath);
        finfo_close($finfo);

        if (!is_string($mime) || !array_key_exists($mime, self::ALLOWED_IMAGE_MIMES)) {
            return ['valid' => false, 'error' => 'Only JPG, PNG, and WebP images are allowed.'];
        }

        if (@getimagesize($tmpPath) === false) {
            return ['valid' => false, 'error' => 'Uploaded file is not a valid image.'];
        }

        return [
            'valid'     => true,
            'mime'      => $mime,
            'extension' => self::ALLOWED_IMAGE_MIMES[$mime],
        ];
    }
}
