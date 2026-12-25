<?php

declare(strict_types=1);

namespace Krag\Pagepoke;

/** Answers the browser part, finds pages by address, and writes the marks that make them clickable. */
class Editor
{
    private ?bool $may = null;

    /**
     * @param callable(): bool $allow says whether this visitor may edit. Ask your own login here.
     * @param string $path where the editor answers, with the folder the site is in
     */
    public function __construct(public readonly Site $site, private $allow, public readonly string $path = '/__edit') {}

    public function allowed(): bool
    {
        return $this->may ??= ($this->allow)() === true;
    }

    /** For a plain PHP site: answers and stops when the visit is for the editor or an old address. Otherwise does nothing. */
    public function run(): void
    {
        $path = explode('?', (string) ($_SERVER['REQUEST_URI'] ?? '/'), 2)[0];
        if ($path === $this->path || str_starts_with($path, $this->path.'/')) {
            [$status, $type, $body] = $this->answer((string) $_SERVER['REQUEST_METHOD'], $path, $_GET, [
                'host' => $_SERVER['HTTP_HOST'] ?? '', 'origin' => $_SERVER['HTTP_ORIGIN'] ?? '', 'content-type' => $_SERVER['CONTENT_TYPE'] ?? '',
            ], (string) file_get_contents('php://input'));
            http_response_code($status);
            header("Content-Type: $type");
            header('X-Content-Type-Options: nosniff');
            header('Cache-Control: '.($type === 'application/json' ? 'no-store' : 'no-cache'));
            echo $body;
            exit;
        }
        if ($to = $this->forward($path)) {
            // Checked again on every visit, because the page may move back one day.
            header('Cache-Control: no-cache');
            header('Location: '.$to, true, 301);
            exit;
        }
    }

    /** Where an old address leads now, or null. */
    public function forward(string $path): ?string
    {
        return $path === '/' ? null : $this->site->forwards()[rtrim($path, '/')] ?? null;
    }

    /**
     * The same without touching PHP's own output, for a framework.
     *
     * @param array<string, mixed> $query
     * @param array<string, string> $headers host, origin and content-type, in small letters
     * @return array{0: int, 1: string, 2: string} status, type and body
     */
    public function answer(string $method, string $path, array $query, array $headers, string $body): array
    {
        $json = fn (int $status, mixed $data) => [$status, 'application/json', json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)];
        if ($path === "$this->path/pagepoke.js") {
            return [200, 'text/javascript; charset=utf-8', (string) file_get_contents(dirname(__DIR__, 2).'/js/dist/pagepoke.js')];
        }
        if (! $this->allowed()) {
            return $json(403, ['error' => 'You may not edit this site. Sign in again.']);
        }
        try {
            if ($method === 'GET') {
                $page = $query['page'] ?? 'home';

                return $json(200, $this->site->state(is_string($page) ? $page : 'home'));
            }
            // Another website open in the same browser must not be able to change this one.
            $origin = parse_url($headers['origin'] ?? '');
            $from = is_array($origin) ? ($origin['host'] ?? '').(isset($origin['port']) ? ':'.$origin['port'] : '') : '';
            if ($method !== 'POST' || $from === '' || strcasecmp($from, $headers['host'] ?? '') !== 0 || ! str_starts_with($headers['content-type'] ?? '', 'application/json')) {
                return $json(403, ['error' => 'Not allowed.']);
            }
            if (strlen($body) > 8_000_000) {
                return $json(413, ['error' => 'That is too big.']);
            }
            $change = json_decode($body, true, 32);

            return is_array($change) ? $json(200, $this->site->change($change)) : $json(400, ['error' => 'That was not valid JSON.']);
        } catch (EditError $e) {
            return $json($e instanceof Behind ? 409 : 400, ['error' => $e->getMessage()]);
        } catch (\Throwable $e) {
            error_log((string) $e);

            return $json(500, ['error' => 'Something went wrong on the server.']);
        }
    }

    /** The page at this address, or null. A page that isn't shown yet opens only for people who may edit. */
    public function page(string $path): ?Page
    {
        $path = rtrim($path, '/') ?: '/';
        foreach ($this->site->all() as $id => $data) {
            if ($id !== 'site' && $data['address'] === $path && (empty($data['draft']) || $this->allowed())) {
                return new Page($this, (string) $id, $data);
            }
        }

        return null;
    }
}
