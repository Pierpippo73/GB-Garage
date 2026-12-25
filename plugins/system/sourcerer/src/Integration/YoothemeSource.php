<?php
/** @package         Sourcerer
 * @version         18.2.0
 * 
 * @author          Peter van Westen <info@regularlabs.com>
 * @link            https://regularlabs.com
 * @copyright       Copyright © 2026 Regular Labs All Rights Reserved
 * @license         GNU General Public License version 2 or later */

namespace RegularLabs\Plugin\System\Sourcerer\Integration;

defined('_JEXEC') or die;

use RegularLabs\Library\ArrayHelper as RL_Array;
use RegularLabs\Library\RegEx as RL_RegEx;
use RegularLabs\Plugin\System\Sourcerer\ArticleSource;
use RegularLabs\Plugin\System\Sourcerer\Params;

final class YoothemeSource
{
    private const TEMPLATE_MARKER                = '___SRC_YOOTHEME_';
    private const DRAFT_MARKER                   = '___SRC_YOOTHEME_DRAFT_';
    private const MARKERS                        = [self::TEMPLATE_MARKER, self::DRAFT_MARKER];
    private const TEMPLATE_LAYOUT_CONTENT_FIELDS = [
        'html' => 'content',
        'text' => 'content',
    ];
    private static array $drafts    = [];
    private static array $templates = [];

    public static function clean(string $content): string
    {
        return ArticleSource::stripMarkers($content, self::MARKERS);
    }

    public static function hasSources(): bool
    {
        return self::$drafts !== [] || self::$templates !== [];
    }

    public static function protectBuilderLayout(
        object  $layout,
        array   $parameters,
        bool    $is_preview = false,
        ?object $draft_security = null
    ): void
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

        $saved = ArticleSource::getSavedArticle((int) $article->id);

        if ( ! $saved || ArticleSource::getEditor($saved) !== ArticleSource::getEditor($article))
        {
            return;
        }

        RL_RegEx::startsWith('<!--\s?(?<layout>\{[^\r\n]*\})\s?-->', $saved->fulltext, $match);
        $saved_json = $match['layout'] ?? '';

        $saved_layout = self::getComparableLayout($layout, $saved_json, $is_preview);

        if ($saved_layout !== null)
        {
            self::visitLayout(
                $layout,
                $saved_layout,
                static fn(object $node, object $saved_node) => self::markArticleLayoutNode($node, $saved_node, $article)
            );
        }

        if ($draft_security !== null && (int) $saved->created_by === (int) $article->created_by)
        {
            self::protectYoothemeDraftLayout($layout, $saved_json, $draft_security, $article);
        }
    }

    public static function protectYoothemeDraftLayout(
        object  $layout,
        string  $saved_json,
        object  $security,
        ?object $article = null
    ): void
    {
        $saved_layout = json_decode($saved_json, true);
        $saved_blocks = [];
        $pattern      = Params::getRegex();

        foreach (RL_Array::flatten((array) $saved_layout) as $value)
        {
            if ( ! is_string($value) || ! RL_RegEx::matchAll($pattern, $value, $blocks))
            {
                continue;
            }

            self::collectBlockSignatures($blocks, $saved_blocks);
        }

        self::visitLayout(
            $layout,
            $layout,
            static fn(object $node) => self::markYoothemeDraftNode($node, $saved_blocks, $security, $article)
        );
    }

    public static function protectYoothemeTemplateLayout(
        object $layout,
        string $saved_layout,
        bool   $is_preview = false
    ): void
    {
        $comparable_layout = self::getComparableLayout($layout, $saved_layout, $is_preview);

        if ($comparable_layout === null)
        {
            return;
        }

        self::visitLayout($layout, $comparable_layout, self::markTemplateLayoutNode(...));
    }

    public static function resolve(
        string  &$content,
        string  $attributes,
        ?object $article,
        object  $security,
        bool    $allow_saved_template
    ): ?object
    {
        $draft = self::consumeDraft($content, $attributes, $article);

        if ($draft !== null)
        {
            return $draft;
        }

        if ( ! $allow_saved_template || ! self::consumeSavedTemplate($content, $attributes))
        {
            return null;
        }

        $security                  = clone $security;
        $security->pass_php        = true;
        $security->source_verified = true;

        return $security;
    }

    private static function collectBlockSignatures(array $blocks, array &$signatures): void
    {
        foreach ($blocks as $block)
        {
            $signatures[serialize([$block['data'], $block['content']])] = true;
        }
    }

    private static function consumeDraft(string &$content, string $attributes, ?object $article): ?object
    {
        $block = ArticleSource::readMarkedBlock($content, self::DRAFT_MARKER);

        if ($block === null)
        {
            return null;
        }

        [$token, $body] = $block;
        $draft = self::$drafts[$token] ?? null;

        if ($draft === null || [$attributes, $body, $article] !== $draft['source'])
        {
            return null;
        }

        $content = $body;

        return $draft['security'];
    }

    private static function consumeSavedTemplate(string &$content, string $attributes): bool
    {
        $block = ArticleSource::readMarkedBlock($content, self::TEMPLATE_MARKER);

        if ($block === null)
        {
            return false;
        }

        [$token, $body] = $block;

        if ((self::$templates[$token] ?? null) !== [$attributes, $body])
        {
            return false;
        }

        $content = $body;

        return true;
    }

    private static function getComparableLayout(object $layout, string $saved_json, bool $is_preview): ?object
    {
        $saved_layout = json_decode($saved_json);

        if ( ! is_object($saved_layout))
        {
            return null;
        }

        // Match the root normalization YOOtheme applies before its preload transforms.
        $saved_layout->type  = ($saved_layout->type ?? '') ?: 'layout';
        $saved_layout->props = (array) ($saved_layout->props ?? []);

        if ($is_preview)
        {
            return $saved_layout;
        }

        return serialize($layout) === serialize($saved_layout) ? $layout : null;
    }

    private static function markArticleLayoutFilters(object $filters, object $article): void
    {
        foreach (['before', 'after'] as $field)
        {
            if ( ! isset($filters->{$field}))
            {
                continue;
            }

            $filters->{$field} = self::markArticleLayoutValue($filters->{$field}, $article);
        }
    }

    private static function markArticleLayoutNode(object $node, object $saved_node, object $article): void
    {
        $properties       = $node->props ?? [];
        $saved_properties = (array) ($saved_node->props ?? []);

        if ( ! is_array($properties) && ! is_object($properties))
        {
            $properties = [];
        }

        foreach ($properties as $field => $value)
        {
            if (($saved_properties[$field] ?? null) !== $value)
            {
                continue;
            }

            $marked_value = self::markArticleLayoutValue($value, $article);

            if (is_array($properties))
            {
                $node->props[$field] = $marked_value;

                continue;
            }

            $properties->{$field} = $marked_value;
        }

        foreach ((array) ($node->source->props ?? []) as $property)
        {
            $filters = $property->filters ?? null;

            if ( ! is_object($filters))
            {
                continue;
            }

            self::markArticleLayoutFilters($filters, $article);
        }
    }

    private static function markArticleLayoutValue(mixed $value, object $article): mixed
    {
        if ( ! is_string($value) || ! ArticleSource::containsSourceTag($value))
        {
            return $value;
        }

        return ArticleSource::protectExactArticleSource($value, $article);
    }

    private static function markSavedTemplateBlocks(string $content): string
    {
        if ( ! RL_RegEx::matchAll(Params::getRegex(), $content, $matches, null, PREG_SET_ORDER | PREG_OFFSET_CAPTURE))
        {
            return $content;
        }

        foreach (array_reverse($matches) as $match)
        {
            [$body, $offset] = $match['content'];
            $token                   = bin2hex(random_bytes(ArticleSource::TOKEN_BYTES));
            self::$templates[$token] = [$match['data'][0], $body];
            $content                 = ArticleSource::insertMarkers($content, $token, $body, $offset, self::TEMPLATE_MARKER);
        }

        return $content;
    }

    private static function markTemplateLayoutNode(object $node, object $saved_node): void
    {
        $type    = $node->type ?? null;
        $field   = is_string($type) ? (self::TEMPLATE_LAYOUT_CONTENT_FIELDS[$type] ?? null) : null;
        $content = $field === null ? null : ($node->props->{$field} ?? null);

        if ( ! is_string($content)
            || $content !== ($saved_node->props->{$field} ?? null)
            || ! ArticleSource::containsSourceTag($content))
        {
            return;
        }

        $node->props->{$field} = self::markSavedTemplateBlocks($content);
    }

    private static function markYoothemeDraftFilters(
        object  $filters,
        array   $saved_blocks,
        object  $security,
        ?object $article
    ): void
    {
        foreach (['before', 'after'] as $field)
        {
            if (isset($filters->{$field}))
            {
                $filters->{$field} = self::markYoothemeDraftValue($filters->{$field}, $saved_blocks, $security, $article);
            }
        }
    }

    private static function markYoothemeDraftNode(
        object  $node,
        array   $saved_blocks,
        object  $security,
        ?object $article
    ): void
    {
        if (isset($node->props) && (is_array($node->props) || is_object($node->props)))
        {
            $properties = [];

            foreach ($node->props as $field => $value)
            {
                $properties[$field] = self::markYoothemeDraftValue($value, $saved_blocks, $security, $article);
            }

            $node->props = is_object($node->props) ? (object) $properties : $properties;
        }

        foreach ((array) ($node->source->props ?? []) as $property)
        {
            if (is_object($property->filters ?? null))
            {
                self::markYoothemeDraftFilters($property->filters, $saved_blocks, $security, $article);
            }
        }
    }

    private static function markYoothemeDraftValue(
        mixed   $value,
        array   $saved_blocks,
        object  $security,
        ?object $article
    ): mixed
    {
        if ( ! is_string($value)
            || ! RL_RegEx::matchAll(Params::getRegex(), $value, $matches, null, PREG_SET_ORDER | PREG_OFFSET_CAPTURE))
        {
            return $value;
        }

        foreach (array_reverse($matches) as $match)
        {
            [$content, $offset] = $match['content'];
            $source = [$match['data'][0], $content];

            if (isset($saved_blocks[serialize($source)]) || $content !== ArticleSource::clean($content))
            {
                continue;
            }

            $token                = bin2hex(random_bytes(ArticleSource::TOKEN_BYTES));
            self::$drafts[$token] = ['source' => [...$source, $article], 'security' => $security];
            $value                = ArticleSource::insertMarkers($value, $token, $content, $offset, self::DRAFT_MARKER);
        }

        return $value;
    }

    private static function visitLayout(object $node, object $saved_node, callable $visit): void
    {
        if ($node !== $saved_node
            && (($node->type ?? null) !== ($saved_node->type ?? null)
                || serialize($node->source ?? null) !== serialize($saved_node->source ?? null)))
        {
            return;
        }

        $visit($node, $saved_node);

        $saved_children = (array) ($saved_node->children ?? []);

        foreach ((array) ($node->children ?? []) as $index => $child)
        {
            $saved_child = $saved_children[$index] ?? null;

            if ( ! is_object($child) || ! is_object($saved_child))
            {
                continue;
            }

            self::visitLayout($child, $saved_child, $visit);
        }
    }
}
