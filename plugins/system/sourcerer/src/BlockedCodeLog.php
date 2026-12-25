<?php
/**
 * @package         Sourcerer
 * @version         18.2.0
 * 
 * @author          Peter van Westen <info@regularlabs.com>
 * @link            https://regularlabs.com
 * @copyright       Copyright © 2026 Regular Labs All Rights Reserved
 * @license         GNU General Public License version 2 or later
 */

namespace RegularLabs\Plugin\System\Sourcerer;

defined('_JEXEC') or die;

use RegularLabs\Library\Config as RL_Config;
use RegularLabs\Library\Document as RL_Document;
use RegularLabs\Library\Input as RL_Input;
use RegularLabs\Library\RegEx as RL_RegEx;
use RegularLabs\Library\User as RL_User;
use Throwable;

final class BlockedCodeLog
{
    private const FILENAME                = 'regularlabs_sourcerer_blocked.log.php';
    private const MAX_RECORDS             = 1000;
    private const MAX_ENTRIES_PER_REQUEST = 100;
    private const HEADER                  = "<?php die('Forbidden.'); ?>";

    private static int   $entries = 0;
    private static array $pending = [];

    public static function flush(): void
    {
        if (self::$pending === [])
        {
            return;
        }

        $entries       = self::$pending;
        self::$pending = [];

        try
        {
            self::writeEntries($entries);
        }
        catch (Throwable)
        {
            // A logging failure must not change the response.
        }
    }

    public static function forReplacement(
        string  $area,
        string  $stage,
        ?object $article = null,
        ?object $details = null
    ): ?array
    {
        if ( ! self::isEnabled())
        {
            return null;
        }

        $option  = RL_Input::getCmd('option');
        $view    = RL_Input::getCmd('view');
        $route   = [
            'option' => RL_RegEx::matchesEntireString('com_[a-z0-9_]{1,60}', $option) ? $option : '',
            'view'   => RL_RegEx::matchesEntireString('[a-z][a-z0-9_]{0,40}', $view) ? $view : '',
            'id'     => max(0, RL_Input::getInt('id')),
            'Itemid' => max(0, RL_Input::getInt('Itemid')),
        ];
        $query   = http_build_query(
            array_filter($route),
            '',
            '&',
            PHP_QUERY_RFC3986
        );
        $url     = RL_Document::isAdministrator() ? '/administrator/index.php' : '/index.php';
        $context = is_string($details->context ?? null) ? $details->context : '';
        $field   = $details->article_source_field ?? '';

        return array_filter([
            'url'       => $url . ($query === '' ? '' : '?' . $query),
            'component' => $route['option'],
            'area'      => $area === 'head' ? 'head' : Params::getAreaType($area),
            'stage'     => in_array($stage, ['Content', 'Module', 'Final'], true) ? $stage : 'other',
            'context'   => RL_RegEx::matchesEntireString('(?:com|mod)_[a-z0-9_.]{1,70}|text', $context) ? $context : '',
            'article'   => Params::getAreaType($area) === 'articles' ? max(0, (int) ($article->id ?? 0)) : 0,
            'module'    => max(0, (int) ($details->module_id ?? 0)),
            'field'     => in_array($field, [
                'text', 'introtext', 'fulltext', 'title', 'description', 'article_page_title',
            ], true) ? $field : '',
        ]);
    }

    public static function getPath(): string
    {
        $directory = (string) RL_Config::get('log_path');
        $directory = $directory === '' ? JPATH_ADMINISTRATOR . '/logs' : $directory;

        return rtrim($directory, '/\\') . DIRECTORY_SEPARATOR . self::FILENAME;
    }

    public static function isEnabled(): bool
    {
        return (bool) Params::get('log_blocked_code', false);
    }

    public static function record(
        ?array  $context,
        string  $code_type,
        string  $reason,
        ?object $security = null,
        ?int    $denied_owner = null
    ): void
    {
        if ($context === null || self::$entries >= self::MAX_ENTRIES_PER_REQUEST)
        {
            return;
        }

        self::$entries++;

        try
        {
            $event = [
                'datetime'  => gmdate('Y-m-d\TH:i:s\Z'),
                ...$context,
                'code_type' => $code_type,
                'reason'    => $reason,
                ...self::getDeniedGroups($reason, $security, $denied_owner),
            ];

            $encoded = json_encode($event, JSON_HEX_TAG | JSON_THROW_ON_ERROR);

            if (self::$pending === [])
            {
                register_shutdown_function(self::flush(...));
            }

            self::$pending[] = $encoded;
        }
        catch (Throwable)
        {
            // The diagnostic must not change the outcome of the request.
        }
    }

    private static function getDeniedGroups(string $reason, ?object $security, ?int $denied_owner): array
    {
        [$subject, $user_id] = match ($reason)
        {
            'request_user_not_trusted'    => ['request_user', RL_User::getId()],
            'user_data_owner_not_trusted' => ['profile_owner', $denied_owner ?? 0],
            'source_not_trusted'          => [$security->checked_author_role ?? '', $security->checked_author_id ?? 0],
            default                       => ['', 0],
        };

        if ($subject === '')
        {
            return [];
        }

        $groups = $user_id > 0 ? RL_User::getAuthorisedGroups($user_id) : [];
        sort($groups, SORT_NUMERIC);

        return ['group_subject' => $subject, 'group_ids' => $groups];
    }

    private static function publish(string $path, string $content): void
    {
        $temporary = $path . '.' . bin2hex(random_bytes(8)) . '.php';
        $file      = @fopen($temporary, 'xb');

        if ($file === false)
        {
            return;
        }

        try
        {
            $written = @chmod($temporary, 0600) ? @fwrite($file, $content) : false;
            $closed  = @fclose($file);

            if ($closed && $written === strlen($content))
            {
                @rename($temporary, $path);
            }
        }
        finally
        {
            if (is_resource($file))
            {
                @fclose($file);
            }

            if (is_file($temporary))
            {
                @unlink($temporary);
            }
        }
    }

    private static function writeEntries(array $entries): void
    {
        $path = self::getPath();
        $lock = @fopen($path . '.lock', 'c');

        if ($lock === false)
        {
            return;
        }

        try
        {
            // Keep the lock on a separate inode when publishing a complete log by rename.
            if ( ! @flock($lock, LOCK_EX))
            {
                return;
            }

            clearstatcache(true, $path);
            $previous = is_file($path) ? @file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : [];

            if ($previous === false)
            {
                return;
            }

            if (($previous[0] ?? '') === self::HEADER)
            {
                array_shift($previous);
            }

            $retained = array_slice([...$previous, ...$entries], -self::MAX_RECORDS);
            $content  = self::HEADER . "\n" . implode("\n", $retained) . "\n";
            self::publish($path, $content);
        }
        finally
        {
            fclose($lock);
        }
    }
}
