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

namespace RegularLabs\Plugin\System\Sourcerer\Integration;

defined('_JEXEC') or die;

use RegularLabs\Library\DB as RL_DB;
use RegularLabs\Library\Input as RL_Input;
use RegularLabs\Library\PluginTag as RL_PluginTag;
use RegularLabs\Plugin\System\Sourcerer\ArticleSource;
use RegularLabs\Plugin\System\Sourcerer\Params;
use RuntimeException;

final class SpPageBuilder
{
    private static array $pages = [];

    public static function protectTextBlock(object $addon): ?string
    {
        if (($addon->name ?? '') !== 'text_block'
            || ! is_object($addon->settings ?? null)
            || ! is_string($addon->settings->text ?? null))
        {
            return null;
        }

        $text       = $addon->settings->text;
        $start_tags = Params::getTags(true);

        if ( ! RL_PluginTag::containsTags($text, $start_tags, false))
        {
            return null;
        }

        if ( ! is_scalar($addon->id ?? null) || isset($addon->settings->dynamic_item))
        {
            return 'unsupported_text_block';
        }

        $request   = RL_Input::getRequestContext();
        $page_name = $addon->pageName ?? '';
        $is_nested = $page_name === 'none';

        if ( ! $request->isOptionView('com_sppagebuilder', 'page')
            || $request->id < 1
            || ( ! $is_nested && $page_name !== 'page-' . $request->id))
        {
            return 'page_context_mismatch';
        }

        $page = self::$pages[$request->id] ??= self::getSavedPage($request->id);

        if ($page === null)
        {
            return 'saved_page_unavailable';
        }

        $text_blocks = $page->text_blocks;

        if ($is_nested)
        {
            $row_id    = $addon->settings->row_id ?? null;
            $column_id = $addon->settings->column_id ?? null;

            if ( ! is_scalar($row_id) || ! is_scalar($column_id))
            {
                return 'page_context_mismatch';
            }

            $text_blocks = $page->nested_text_blocks[(string) $row_id][(string) $column_id] ?? [];
        }

        $saved_text = $text_blocks[(string) $addon->id] ?? null;

        if ($saved_text === null)
        {
            return $is_nested ? 'page_context_mismatch' : 'saved_text_block_missing';
        }

        if ($saved_text !== $text)
        {
            return 'text_changed';
        }

        $addon->settings->text = ArticleSource::protectTemplate(
            $saved_text,
            (int) $page->created_by,
            (int) $page->modified_by
        );

        return $addon->settings->text === $text ? 'saved_text_unmarked' : 'marked';
    }

    private static function getColumnTextBlocks(array $addons): array
    {
        $text_blocks = [];

        foreach ($addons as $addon)
        {
            if (($addon->name ?? '') !== 'text_block'
                || ! is_scalar($addon->id ?? null)
                || ! is_string($addon->settings->text ?? null))
            {
                continue;
            }

            $text_blocks[(string) $addon->id] ??= $addon->settings->text;
        }

        return $text_blocks;
    }

    private static function getSavedPage(int $page_id): ?object
    {
        $db    = RL_DB::get();
        $query = $db->getQuery(true)
            ->select($db->quoteName(['text', 'content', 'created_by', 'modified_by']))
            ->from($db->quoteName('#__sppagebuilder'))
            ->where($db->quoteName('id') . ' = ' . $page_id)
            ->where($db->quoteName('published') . ' = 1')
            ->where($db->quoteName('extension') . ' = ' . $db->quote('com_sppagebuilder'))
            ->where($db->quoteName('extension_view') . ' = ' . $db->quote('page'));

        try
        {
            $page = $db->setQuery($query)->loadObject();
        }
        catch (RuntimeException)
        {
            return null;
        }

        if ($page === null)
        {
            return null;
        }

        [$text_blocks, $nested_text_blocks] = self::getSavedTextBlocks($page->content ?: $page->text);

        return (object) [
            'created_by'         => (int) $page->created_by,
            'modified_by'        => (int) $page->modified_by,
            'text_blocks'        => $text_blocks,
            'nested_text_blocks' => $nested_text_blocks,
        ];
    }

    private static function getSavedTextBlocks(string $layout): array
    {
        $text_blocks        = [];
        $nested_text_blocks = [];

        foreach ((array) json_decode($layout) as $row)
        {
            $nested_row_id = empty($row->parent) ? null : ($row->id ?? null);

            foreach ((array) ($row->columns ?? []) as $column)
            {
                $column_blocks = self::getColumnTextBlocks((array) ($column->addons ?? []));
                $text_blocks   += $column_blocks;
                $column_id     = $column->id ?? null;

                if (is_scalar($nested_row_id) && is_scalar($column_id))
                {
                    $nested_text_blocks[(string) $nested_row_id][(string) $column_id] = $column_blocks;
                }
            }
        }

        return [$text_blocks, $nested_text_blocks];
    }
}
