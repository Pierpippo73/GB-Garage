<?php
/**
 * @package         Sourcerer
 * @version         18.1.0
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
use WeakMap;

final class ArticleSource
{
    private const MARKER           = '___SRC_ARTICLE_';
    private const USER_DATA_MARKER = '___SRC_USER_DATA_';
    private const YOOTHEME_MARKER  = '___SRC_YOOTHEME_';
    private const MARKERS          = [self::MARKER, self::USER_DATA_MARKER, self::YOOTHEME_MARKER];
    private const OPEN_SUFFIX      = '_OPEN___';
    private const CLOSE_SUFFIX     = '_CLOSE___';
    private const TOKEN_BYTES      = 16;
    private const TOKEN_PATTERN    = '[a-f0-9]{' . (self::TOKEN_BYTES * 2) . '}';

    private const TEMPLATE_LAYOUT_CONTENT_FIELDS = [
        'html' => 'content',
        'text' => 'content',
    ];

    private static array    $saved_articles = [];
    private static array    $templates      = [];
    private static array    $user_data      = [];
    private static ?WeakMap $markers        = null;

    public static function clean(string $content): string
    {
        foreach (self::MARKERS as $marker)
        {
            if ( ! str_contains($content, $marker))
            {
                continue;
            }

            $pattern = RL_RegEx::quote(self::MARKERS)
                . self::TOKEN_PATTERN
                . RL_RegEx::quote([self::OPEN_SUFFIX, self::CLOSE_SUFFIX]);

            return RL_RegEx::replace($pattern, '', $content);
        }

        return $content;
    }

    public static function consume(string &$content, string $attributes, object $article): bool
    {
        $block = self::readMarkedBlock($content, self::MARKER);

        if ($block === null)
        {
            $content = self::clean($content);

            return false;
        }

        [$token, $body] = $block;
        $markers        = self::$markers[$article] ?? [];
        $marker         = $markers[$token] ?? null;
        $identity       = [(int) ($article->id ?? 0), self::getEditor($article), $attributes];

        // The Builder can render the same saved value for multiple dynamic items.
        if ($marker === $identity)
        {
            unset($markers[$token]);
            self::$markers[$article] = $markers;
        }
        elseif ($marker !== [...$identity, $body]
            && (self::$templates[$token] ?? null) !== [self::MARKER, $attributes, $body])
        {
            $content = self::clean($content);

            return false;
        }

        $content = $body;

        return true;
    }

    public static function consumeUserData(string &$content, string $attributes): ?bool
    {
        if ( ! str_starts_with($content, self::USER_DATA_MARKER))
        {
            return null;
        }

        $block = self::readMarkedBlock($content, self::USER_DATA_MARKER);

        if ($block === null)
        {
            $content = self::clean($content);

            return false;
        }

        [$token, $content]                = $block;
        [$stored_attributes, $body, $id] = self::$user_data[$token] ?? ['', '', 0];

        return $attributes === $stored_attributes && $content === $body && Security::userDataOwnerIsTrusted($id);
    }

    public static function consumeYoothemeTemplate(string &$content, string $attributes): bool
    {
        $block = self::readMarkedBlock($content, self::YOOTHEME_MARKER);

        if ($block === null)
        {
            return false;
        }

        [$token, $content] = $block;

        return (self::$templates[$token] ?? null) === [self::YOOTHEME_MARKER, $attributes, $content];
    }

    public static function protect(object $article, bool $include_body, bool $include_page_title): void
    {
        $article_id = (int) ($article->id ?? 0);

        if ($article_id < 1 || ! isset($article->created_by))
        {
            return;
        }

        $fields = ['title', 'description'];

        if ($include_body)
        {
            $body_fields = isset($article->text) && is_string($article->text)
                ? ['text']
                : ['introtext', 'fulltext'];
            $fields = [...$fields, ...$body_fields];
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

    public static function protectBuilderLayout(object $layout, array $parameters): void
    {
        $article = $parameters['article'] ?? null;

        if (($parameters['context'] ?? '') !== 'render'
            || ($parameters['prefix'] ?? '') !== 'page'
            || ($parameters['template'] ?? '') !== 'com_content.article'
            || ! empty($parameters['path'])
            || ! isset($article->id, $article->created_by)
            || ($layout->type ?? '') !== 'layout')
        {
            return;
        }

        $saved = self::getSavedArticle((int) $article->id);

        if ( ! $saved || self::getEditor($saved) !== self::getEditor($article)
            || ! RL_RegEx::startsWith('<!--\s?(?<layout>\{[^\r\n]*\})\s?-->', $saved->fulltext, $match))
        {
            return;
        }

        if ( ! self::matchesSavedLayout($layout, $match['layout']))
        {
            return;
        }

        self::visitLayout($layout, static fn(object $node) => self::markArticleLayoutNode($node, $article));
    }

    public static function protectTemplate(string $text, int $creator_id, int $modifier_id): string
    {
        if (($modifier_id ?: $creator_id) < 1 || ! RL_PluginTag::containsTags($text, Params::getTags(true)))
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
            [$content, $offset]      = $match['content'];
            $attributes             = $match['data'][0];
            $key                    = serialize([$attributes, $content]);
            $token                  = bin2hex(random_bytes(self::TOKEN_BYTES));
            self::$user_data[$token] = [$attributes, $content, isset($saved_blocks[$key]) ? $user_id : 0];
            $text                   = self::insertMarkers($text, $token, $content, $offset, self::USER_DATA_MARKER);
        }

        return $text;
    }

    public static function protectYoothemeTemplateLayout(object $layout, string $saved_layout): void
    {
        if ( ! self::matchesSavedLayout($layout, $saved_layout))
        {
            return;
        }

        self::visitLayout($layout, self::markTemplateLayoutNode(...));
    }

    private static function getEditor(object $article): int
    {
        return (int) ($article->modified_by ?? 0) ?: (int) ($article->created_by ?? 0);
    }

    private static function getSavedArticle(int $article_id): ?object
    {
        if (array_key_exists($article_id, self::$saved_articles))
        {
            return self::$saved_articles[$article_id];
        }

        $db    = RL_DB::get();
        $query = $db->getQuery(true)
            ->select($db->quoteName(['title', 'introtext', 'fulltext', 'metadesc', 'attribs', 'created_by', 'modified_by']))
            ->from($db->quoteName('#__content'))
            ->where($db->quoteName('id') . ' = ' . $article_id);

        return self::$saved_articles[$article_id] = $db->setQuery($query)->loadObject();
    }

    private static function getSavedText(object $saved, string $field): string
    {
        if ($field === 'article_page_title')
        {
            $params = new JRegistry($saved->attribs);

            return (string) $params->get('article_page_title', '');
        }

        return match ($field) {
            'text'        => $saved->introtext . ' ' . $saved->fulltext,
            'description' => $saved->metadesc . ' ' . $saved->introtext . ' ' . $saved->fulltext,
            default       => (string) $saved->{$field},
        };
    }

    private static function mark(string $text, string $field, object $article, int $article_id): string
    {
        if (str_contains($text, self::MARKER) || ! RL_PluginTag::containsTags($text, Params::getTags(true)))
        {
            return $text;
        }

        $saved = self::getSavedArticle($article_id);

        if ( ! $saved || self::getEditor($saved) !== self::getEditor($article))
        {
            return $text;
        }

        return self::markSavedBlocks(
            $text,
            self::getSavedText($saved, $field),
            $article
        );
    }

    private static function markArticleLayoutNode(object $node, object $article): void
    {
        $props = $node->props ?? [];

        foreach ((array) $props as $field => $value)
        {
            if (is_array($props))
            {
                $node->props[$field] = self::markArticleLayoutValue($value, $article);
            }
            elseif (is_object($props))
            {
                $props->{$field} = self::markArticleLayoutValue($value, $article);
            }
        }

        foreach ((array) ($node->source->props ?? []) as $property)
        {
            $filters = $property->filters ?? null;

            if ( ! is_object($filters))
            {
                continue;
            }

            foreach (['before', 'after'] as $field)
            {
                if (isset($filters->{$field}))
                {
                    $filters->{$field} = self::markArticleLayoutValue($filters->{$field}, $article);
                }
            }
        }
    }

    private static function markArticleLayoutValue(mixed $value, object $article): mixed
    {
        if ( ! is_string($value) || ! RL_PluginTag::containsTags($value, Params::getTags(true)))
        {
            return $value;
        }

        return self::markSavedBlocks($value, $value, $article, require_exact_body: true);
    }

    private static function markTemplateLayoutNode(object $node): void
    {
        $type    = $node->type ?? null;
        $field   = is_string($type) ? (self::TEMPLATE_LAYOUT_CONTENT_FIELDS[$type] ?? null) : null;
        $content = $field === null ? null : ($node->props->{$field} ?? null);

        if (is_string($content) && RL_PluginTag::containsTags($content, Params::getTags(true)))
        {
            $node->props->{$field} = self::markTemplateBlocks($content, self::YOOTHEME_MARKER);
        }
    }

    private static function markSavedBlocks(string $text, string $saved_text, object $article, bool $require_exact_body = false): string
    {
        $pattern = Params::getRegex();

        if ( ! RL_RegEx::matchAll($pattern, $saved_text, $authored)
            || ! RL_RegEx::matchAll($pattern, $text, $matches, null, PREG_SET_ORDER | PREG_OFFSET_CAPTURE))
        {
            return $text;
        }

        $article_id = (int) $article->id;
        $editor_id  = self::getEditor($article);
        self::$markers ??= new WeakMap;
        $markers = self::$markers[$article] ?? [];
        $saved_block_counts = [];

        foreach ($authored as $source)
        {
            $key = serialize([$source['data'], $source['content']]);
            $saved_block_counts[$key] = ($saved_block_counts[$key] ?? 0) + 1;
        }

        foreach (array_reverse($matches) as $match)
        {
            [$content, $offset] = $match['content'];
            $attributes         = $match['data'][0];
            $key                = serialize([$attributes, $content]);

            if (empty($saved_block_counts[$key]))
            {
                continue;
            }

            $token    = bin2hex(random_bytes(self::TOKEN_BYTES));
            $text     = self::insertMarkers($text, $token, $content, $offset);
            $identity = [$article_id, $editor_id, $attributes];
            $markers[$token] = $require_exact_body ? [...$identity, $content] : $identity;
            $saved_block_counts[$key]--;
        }

        self::$markers[$article] = $markers;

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
            [$content, $offset]      = $match['content'];
            $token                   = bin2hex(random_bytes(self::TOKEN_BYTES));
            self::$templates[$token] = [$prefix, $match['data'][0], $content];
            $text                    = self::insertMarkers($text, $token, $content, $offset, $prefix);
        }

        return $text;
    }

    private static function matchesSavedLayout(object $layout, string $saved_json): bool
    {
        $saved_layout = json_decode($saved_json);

        if ( ! is_object($saved_layout))
        {
            return false;
        }

        // Match the root normalization YOOtheme applies before its preload transforms.
        $saved_layout->type = ($saved_layout->type ?? '') ?: 'layout';
        $saved_layout->props = (array) ($saved_layout->props ?? []);

        return serialize($layout) === serialize($saved_layout);
    }

    private static function readMarkedBlock(string $content, string $prefix): ?array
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

    private static function insertMarkers(string $text, string $token, string $content, int $offset, string $prefix = self::MARKER): string
    {
        $marked = $prefix . $token . self::OPEN_SUFFIX . $content . $prefix . $token . self::CLOSE_SUFFIX;

        return substr_replace($text, $marked, $offset, strlen($content));
    }

    private static function visitLayout(object $node, callable $visit): void
    {
        $visit($node);

        foreach ((array) ($node->children ?? []) as $child)
        {
            if (is_object($child))
            {
                self::visitLayout($child, $visit);
            }
        }
    }
}
