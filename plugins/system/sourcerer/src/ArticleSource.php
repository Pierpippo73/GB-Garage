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

use Joomla\Registry\Registry as JRegistry;
use RegularLabs\Library\ArrayHelper as RL_Array;
use RegularLabs\Library\DB as RL_DB;
use RegularLabs\Library\PluginTag as RL_PluginTag;
use RegularLabs\Library\RegEx as RL_RegEx;
use RegularLabs\Plugin\System\Sourcerer\Integration\Falang;
use RegularLabs\Plugin\System\Sourcerer\Integration\YoothemeSource;
use WeakMap;

final class ArticleSource
{
    public const  TOKEN_BYTES      = 16;
    private const MARKER           = '___SRC_ARTICLE_';
    private const USER_DATA_MARKER = '___SRC_USER_DATA_';
    private const OPEN_SUFFIX      = '_OPEN___';
    private const CLOSE_SUFFIX     = '_CLOSE___';
    private const TOKEN_PATTERN    = '[a-f0-9]{' . (self::TOKEN_BYTES * 2) . '}';
    private static ?WeakMap $markers        = null;
    private static array    $saved_articles = [];
    private static array    $templates      = [];
    private static array    $user_data      = [];

    public static function clean(string $content): string
    {
        $content = self::stripMarkers($content, [self::MARKER, self::USER_DATA_MARKER]);

        return YoothemeSource::clean($content);
    }

    public static function consume(
        string  &$content,
        string  $attributes,
        object  $article,
        ?string &$failure_reason = null
    ): bool
    {
        $block = self::readMarkedBlock($content, self::MARKER);

        if ($block === null)
        {
            $failure_reason = Diagnostics::articleMarkerFailure($content, self::MARKER);
            $content        = self::clean($content);

            return false;
        }

        [$token, $body] = $block;
        $markers  = self::$markers[$article] ?? [];
        $marker   = $markers[$token] ?? null;
        $identity = [(int) ($article->id ?? 0), self::getEditor($article), $attributes];

        // The Builder can render the same saved value for multiple dynamic items.
        if ($marker === $identity)
        {
            unset($markers[$token]);
            self::$markers[$article] = $markers;
        }
        elseif ($marker !== [...$identity, $body]
            && (self::$templates[$token] ?? null) !== [self::MARKER, $attributes, $body])
        {
            $failure_reason = Diagnostics::articleSourceFailure($marker, $identity, isset(self::$templates[$token]));
            $content        = self::clean($content);

            return false;
        }

        $content = $body;

        return true;
    }

    public static function consumeUserData(
        string  &$content,
        string  $attributes,
        ?string &$failure_reason = null,
        ?int    &$denied_owner = null
    ): ?bool
    {
        if ( ! str_starts_with($content, self::USER_DATA_MARKER))
        {
            return null;
        }

        $block = self::readMarkedBlock($content, self::USER_DATA_MARKER);

        if ($block === null)
        {
            $failure_reason = Diagnostics::userDataMarkerFailure();
            $content        = self::clean($content);

            return false;
        }

        [$token, $content] = $block;
        $stored_source = self::$user_data[$token] ?? null;
        [$stored_attributes, $body, $id] = $stored_source ?? ['', '', 0];

        $verified = $attributes === $stored_attributes && $content === $body;
        $trusted  = $verified && Security::userDataOwnerIsTrusted($id);

        if ( ! $trusted)
        {
            $failure_reason = Diagnostics::userDataSourceFailure($stored_source, $attributes, $content);
            $denied_owner   = $verified && $id > 0 ? $id : null;
        }

        return $trusted;
    }

    public static function containsSourceTag(string $text): bool
    {
        return RL_PluginTag::containsTags(
            $text,
            Params::getTags(true),
            false
        );
    }

    public static function getEditor(object $article): int
    {
        return (int) ($article->modified_by ?? 0) ?: (int) ($article->created_by ?? 0);
    }

    public static function getSavedArticle(int $article_id): ?object
    {
        if (array_key_exists($article_id, self::$saved_articles))
        {
            return self::$saved_articles[$article_id];
        }

        $db    = RL_DB::get();
        $query = $db->getQuery(true)
            ->select($db->quoteName([
                'title', 'introtext', 'fulltext', 'metadesc', 'attribs', 'created_by', 'modified_by',
            ]))
            ->from($db->quoteName('#__content'))
            ->where($db->quoteName('id') . ' = ' . $article_id);

        $db->setQuery($query);

        return self::$saved_articles[$article_id] = is_a($db, 'JFalangDatabase')
            ? $db->loadObject('stdClass', false)
            : $db->loadObject();
    }

    public static function insertMarkers(
        string $text,
        string $token,
        string $content,
        int    $offset,
        string $prefix = self::MARKER
    ): string
    {
        $marked = $prefix . $token . self::OPEN_SUFFIX . $content . $prefix . $token . self::CLOSE_SUFFIX;

        return substr_replace($text, $marked, $offset, strlen($content));
    }

    public static function protect(object $article, bool $include_body, bool $include_page_title): void
    {
        $article_id = (int) ($article->id ?? 0);

        if ($article_id < 1 || ! isset($article->created_by))
        {
            Diagnostics::recordArticlePreparation($article, '', $article_id < 1 ? 'article_id_missing' : 'article_creator_missing');

            return;
        }

        $fields = ['title', 'description'];

        if ($include_body)
        {
            $body_fields = isset($article->text) && is_string($article->text)
                ? ['text']
                : ['introtext', 'fulltext'];
            $fields      = [...$fields, ...$body_fields];
        }

        foreach ($fields as $field)
        {
            if (isset($article->{$field}) && is_string($article->{$field}))
            {
                $article->{$field} = self::mark($article->{$field}, $field, $article, $article_id);
            }
        }

        if ( ! $include_page_title || ! (($article->params ?? null) instanceof JRegistry))
        {
            return;
        }

        $title = $article->params->get('article_page_title');

        if (is_string($title))
        {
            $article->params->set(
                'article_page_title',
                self::mark($title, 'article_page_title', $article, $article_id)
            );
        }
    }

    public static function protectExactArticleSource(string $source, object $article): string
    {
        return self::markSavedBlocks($source, $source, $article, require_exact_body: true);
    }

    public static function protectTemplate(string $text, int $creator_id, int $modifier_id): string
    {
        if (($modifier_id ?: $creator_id) < 1 || ! self::containsSourceTag($text))
        {
            return $text;
        }

        $security = Security::getForAuthoredContent('articles', $creator_id, $modifier_id);

        if ( ! $security->pass || ! $security->pass_php)
        {
            return $text;
        }

        return self::markTemplateBlocks($text, self::MARKER);
    }

    public static function protectUserData(string $text, int $user_id, array $values): string
    {
        $pattern = Params::getRegex();

        if ( ! RL_RegEx::matchAll($pattern, $text, $matches, null, PREG_SET_ORDER | PREG_OFFSET_CAPTURE))
        {
            return $text;
        }

        $saved_blocks = [];
        foreach (RL_Array::flatten($values) as $value)
        {
            if ( ! is_string($value) || ! RL_RegEx::matchAll($pattern, $value, $blocks))
            {
                continue;
            }

            foreach ($blocks as $block)
            {
                $saved_blocks[serialize([$block['data'], $block['content']])] = true;
            }
        }

        foreach (array_reverse($matches) as $match)
        {
            [$content, $offset] = $match['content'];
            $attributes              = $match['data'][0];
            $key                     = serialize([$attributes, $content]);
            $token                   = bin2hex(random_bytes(self::TOKEN_BYTES));
            self::$user_data[$token] = [$attributes, $content, isset($saved_blocks[$key]) ? $user_id : 0];
            $text                    = self::insertMarkers($text, $token, $content, $offset, self::USER_DATA_MARKER);
        }

        return $text;
    }

    public static function readMarkedBlock(string $content, string $prefix): ?array
    {
        $opening = RL_RegEx::quote($prefix) . '(?<token>' . self::TOKEN_PATTERN . ')' . RL_RegEx::quote(self::OPEN_SUFFIX);
        RL_RegEx::startsWith($opening, $content, $match);

        $token = $match['token'] ?? '';
        $end   = $prefix . $token . self::CLOSE_SUFFIX;

        if ($token === '' || ! str_ends_with($content, $end))
        {
            return null;
        }

        return [$token, substr($content, strlen($match[0]), -strlen($end))];
    }

    public static function stripMarkers(string $content, array $markers): string
    {
        foreach ($markers as $marker)
        {
            if ( ! str_contains($content, $marker))
            {
                continue;
            }

            $pattern = RL_RegEx::quote($markers)
                . self::TOKEN_PATTERN
                . RL_RegEx::quote([self::OPEN_SUFFIX, self::CLOSE_SUFFIX]);

            return RL_RegEx::replace($pattern, '', $content);
        }

        return $content;
    }

    private static function getSavedText(object $saved, string $field): string
    {
        if ($field === 'article_page_title')
        {
            $params = new JRegistry($saved->attribs);

            return (string) $params->get('article_page_title', '');
        }

        return match ($field)
        {
            'text'        => $saved->introtext . ' ' . $saved->fulltext,
            'description' => $saved->metadesc . ' ' . $saved->introtext . ' ' . $saved->fulltext,
            default       => (string) $saved->{$field},
        };
    }

    private static function mark(string $text, string $field, object $article, int $article_id): string
    {
        if (str_contains($text, self::MARKER))
        {
            return $text;
        }

        if ( ! self::containsSourceTag($text))
        {
            Diagnostics::recordArticlePreparation($article, $field, 'no_source_tags');

            return $text;
        }

        $saved = self::getSavedArticle($article_id);

        if ( ! $saved || self::getEditor($saved) !== self::getEditor($article))
        {
            Diagnostics::recordArticlePreparation($article, $field, $saved ? 'saved_editor_differs' : 'saved_article_missing');

            return $text;
        }

        if (in_array($field, ['text', 'introtext', 'fulltext'], true))
        {
            $translations = Falang::getSavedArticleBodyTranslations($article);

            if ($translations !== [])
            {
                return self::markTranslatedBody($text, $field, $article, $saved, $translations);
            }
        }

        return self::markSavedBlocks(
            $text,
            self::getSavedText($saved, $field),
            $article,
            field: $field
        );
    }

    private static function markSavedBlocks(
        string  $text,
        string  $saved_text,
        object  $article,
        bool    $require_exact_body = false,
        ?string $field = null
    ): string
    {
        $pattern = Params::getRegex();

        if ( ! RL_RegEx::matchAll($pattern, $saved_text, $authored)
            || ! RL_RegEx::matchAll($pattern, $text, $matches, null, PREG_SET_ORDER | PREG_OFFSET_CAPTURE))
        {
            Diagnostics::recordArticlePreparation($article, $field, empty($authored) ? 'no_saved_blocks' : 'no_complete_blocks');

            return $text;
        }

        $article_id         = (int) $article->id;
        $editor_id          = self::getEditor($article);
        self::$markers      ??= new WeakMap;
        $markers            = self::$markers[$article] ?? [];
        $saved_block_counts = [];
        $matched_count      = 0;

        foreach ($authored as $source)
        {
            $key                      = serialize([$source['data'], $source['content']]);
            $saved_block_counts[$key] = ($saved_block_counts[$key] ?? 0) + 1;
        }

        foreach (array_reverse($matches) as $match)
        {
            [$content, $offset] = $match['content'];
            $attributes = $match['data'][0];
            $key        = serialize([$attributes, $content]);

            if (empty($saved_block_counts[$key]))
            {
                continue;
            }

            $token           = bin2hex(random_bytes(self::TOKEN_BYTES));
            $text            = self::insertMarkers($text, $token, $content, $offset);
            $identity        = [$article_id, $editor_id, $attributes];
            $markers[$token] = $require_exact_body ? [...$identity, $content] : $identity;
            $saved_block_counts[$key]--;
            $matched_count++;
        }

        self::$markers[$article] = $markers;

        Diagnostics::recordArticleMatches($article, $field, $matched_count, count($matches));

        return $text;
    }

    private static function markTemplateBlocks(string $text, string $prefix): string
    {
        if ( ! RL_RegEx::matchAll(Params::getRegex(), $text, $matches, null, PREG_SET_ORDER | PREG_OFFSET_CAPTURE))
        {
            return $text;
        }

        foreach (array_reverse($matches) as $match)
        {
            [$content, $offset] = $match['content'];
            $token                   = bin2hex(random_bytes(self::TOKEN_BYTES));
            self::$templates[$token] = [$prefix, $match['data'][0], $content];
            $text                    = self::insertMarkers($text, $token, $content, $offset, $prefix);
        }

        return $text;
    }

    private static function markTranslatedBody(
        string $text,
        string $field,
        object $article,
        object $saved,
        array  $translations
    ): string
    {
        $introtext = (string) ($article->introtext ?? '');
        $fulltext  = (string) ($article->fulltext ?? '');

        $body_fields = match (true)
        {
            $field !== 'text'                           => [$field => $text],
            $text === $introtext . ' ' . $fulltext      => ['introtext' => $introtext, 'fulltext' => $fulltext],
            $text === $introtext && $text !== $fulltext => ['introtext' => $introtext],
            $text === $fulltext && $text !== $introtext => ['fulltext' => $fulltext],
            default                                     => [],
        };

        if ($body_fields === [])
        {
            Diagnostics::recordArticlePreparation($article, $field, 'falang_body_fields_do_not_match');

            return $text;
        }

        foreach ($body_fields as $body_field => $body)
        {
            $source = array_key_exists($body_field, $translations)
                ? $translations[$body_field]
                : (string) $saved->{$body_field};

            if ($source === null)
            {
                continue;
            }

            $body_fields[$body_field] = self::markSavedBlocks($body, $source, $article);
        }

        Diagnostics::recordArticlePreparation($article, $field, 'falang_body_checked');

        return implode(' ', $body_fields);
    }

}
