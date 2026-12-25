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

use RegularLabs\Library\Application as RL_Application;
use RegularLabs\Library\Config as RL_Config;
use RegularLabs\Library\Document as RL_Document;
use RegularLabs\Library\Input as RL_Input;
use RegularLabs\Library\User as RL_User;
use stdClass;
use WeakMap;

final class Diagnostics
{
    private static ?WeakMap $article_preparation         = null;
    private static array    $sp_page_builder_preparation = [];

    public static function appendToRestriction(string  $message,
                                               ?array  $details,
                                               ?string $verification_failure = null
    ): string
    {
        if ($details === null || ! self::isEnabled())
        {
            return $message;
        }

        if ($verification_failure !== null)
        {
            $details['source_verification'] = $verification_failure;
        }

        $formatted = [];

        foreach ($details as $name => $value)
        {
            $formatted[] = $name . '=' . $value;
        }

        return $message . ' Sourcerer diagnostic: ' . implode('; ', $formatted) . '.';
    }

    public static function articleMarkerFailure(string $content, string $marker_prefix): ?string
    {
        if ( ! self::isEnabled())
        {
            return null;
        }

        return str_contains($content, $marker_prefix) ? 'article_marker_invalid' : 'article_marker_missing';
    }

    public static function articleSourceFailure(?array $marker, array $identity, bool $is_template): ?string
    {
        if ( ! self::isEnabled())
        {
            return null;
        }

        return match (true)
        {
            $marker === null && $is_template                           => 'authored_template_changed',
            $marker === null                                           => 'article_marker_not_registered',
            $marker[0] !== $identity[0] || $marker[1] !== $identity[1] => 'article_or_editor_changed',
            $marker[2] !== $identity[2]                                => 'article_attributes_changed',
            default                                                    => 'article_body_changed',
        };
    }

    public static function disableCaching(): void
    {
        if ( ! self::isEnabled())
        {
            return;
        }

        $app = RL_Application::get();
        $app->set('caching', 0);
        $app->allowCache(false);
        $app->setHeader('Cache-Control', 'private, no-store', true);
    }

    public static function forArticleField(?object $diagnostics, string $field): ?object
    {
        if ($diagnostics === null)
        {
            return null;
        }

        return (object) [...(array) $diagnostics, 'article_source_field' => $field];
    }

    public static function forContent(string $context, bool $component_dispatched): ?object
    {
        if ( ! self::isEnabled() && ! BlockedCodeLog::isEnabled())
        {
            return null;
        }

        return (object) [
            'context'                     => $context,
            'component_dispatch_complete' => $component_dispatched,
        ];
    }

    public static function forFinalOutput(string $body, ?string $component): ?object
    {
        if ( ! self::isEnabled())
        {
            return null;
        }

        $component_buffer = match (true)
        {
            $component === null => 'missing',
            $component === ''   => 'empty',
            default             => 'present',
        };

        return (object) [
            'component_buffer'        => $component_buffer,
            'component_exact_matches' => $component_buffer === 'present' ? substr_count($body, $component) : 0,
            'component_start_markers' => substr_count($body, '<!-- START: SRC_COMPONENT -->'),
            'component_end_markers'   => substr_count($body, '<!-- END: SRC_COMPONENT -->'),
        ];
    }

    public static function forReplacement(
        object  $security,
        string  $area,
        ?object $article,
        string  $output_stage,
        ?object $render_diagnostics
    ): ?array
    {
        if ( ! self::isEnabled())
        {
            return null;
        }

        $area_params      = $security->area_params;
        $component_buffer = $render_diagnostics->component_buffer ?? 'unknown';
        $context          = $render_diagnostics->context ?? '';

        $details = [
            'area'                    => Params::getAreaType($area),
            'stage'                   => in_array($output_stage, [
                'Content', 'Module', 'Final',
            ], true) ? $output_stage : 'other',
            'route'                   => match (RL_Input::getCmd('option'))
            {
                'com_content'       => 'com_content',
                'com_sppagebuilder' => 'com_sppagebuilder',
                ''                  => 'none',
                default             => 'other',
            },
            'context'                 => match ($context)
            {
                'com_content.article', 'com_content.category', 'com_content.featured', 'com_sppagebuilder.page', 'mod_custom.content', 'text' => $context,
                ''                                                                                                                            => 'none',
                default                                                                                                                       => 'other',
            },
            'component_dispatched'    => isset($render_diagnostics->component_dispatch_complete)
                ? ($render_diagnostics->component_dispatch_complete ? 'yes' : 'no')
                : 'unknown',
            'content_object'          => $article instanceof stdClass ? 'stdClass' : ($article === null ? 'none' : 'object'),
            'created_by'              => isset($article->created_by) ? 'present' : 'missing',
            'modified_by'             => isset($article->modified_by) ? 'present' : 'missing',
            'area_enabled'            => (bool) ($area_params->enable ?? true) ? 'yes' : 'no',
            'untrusted_enabled'       => (bool) ($area_params->enable_untrusted ?? false) ? 'yes' : 'no',
            'request_source_tag'      => (bool) ($security->request_source_tag ?? false) ? 'present' : 'absent',
            'request_user_trusted'    => (bool) ($security->request_user_trusted ?? false) ? 'yes' : 'no',
            'component_buffer'        => in_array($component_buffer, [
                'missing', 'empty', 'present',
            ], true) ? $component_buffer : 'unknown',
            'component_exact_matches' => (int) ($render_diagnostics->component_exact_matches ?? 0),
            'component_start_markers' => (int) ($render_diagnostics->component_start_markers ?? 0),
            'component_end_markers'   => (int) ($render_diagnostics->component_end_markers ?? 0),
        ];

        $field = $render_diagnostics->article_source_field ?? null;

        if ($article !== null && ($security->verify_article_source ?? false)
            && in_array($field, ['text', 'introtext', 'fulltext', 'title', 'description', 'article_page_title'], true))
        {
            $preparation = self::$article_preparation[$article] ?? [];

            $details['article_source_field']       = $field;
            $details['article_source_preparation'] = $preparation[$field] ?? $preparation[''] ?? 'not_checked';
        }

        if ($context === 'com_sppagebuilder.page' && $field === 'text')
        {
            $details['sppb_source_preparation'] = self::$sp_page_builder_preparation === []
                ? 'no_source_text_block_seen'
                : implode(',', array_keys(self::$sp_page_builder_preparation));
        }

        return $details;
    }

    public static function recordArticleMatches(object  $article,
                                                ?string $field,
                                                int     $matched_count,
                                                int     $block_count
    ): void
    {
        if ($field === null || ! self::isEnabled())
        {
            return;
        }

        $result = match ($matched_count)
        {
            0            => 'no_matching_saved_blocks',
            $block_count => 'all_blocks_matched',
            default      => 'some_blocks_matched',
        };

        self::storeArticlePreparation($article, $field, $result);
    }

    public static function recordArticlePreparation(object $article, ?string $field, string $result): void
    {
        if ($field === null || ! self::isEnabled())
        {
            return;
        }

        self::storeArticlePreparation($article, $field, $result);
    }

    public static function recordSpPageBuilderPreparation(?string $result): void
    {
        if ($result !== null && self::isEnabled())
        {
            self::$sp_page_builder_preparation[$result] = true;
        }
    }

    public static function userDataMarkerFailure(): ?string
    {
        return self::isEnabled() ? 'user_data_marker_invalid' : null;
    }

    public static function userDataSourceFailure(?array $stored_source, string $attributes, string $content): ?string
    {
        if ( ! self::isEnabled())
        {
            return null;
        }

        return match (true)
        {
            $stored_source === null           => 'user_data_marker_not_registered',
            $attributes !== $stored_source[0] => 'user_data_attributes_changed',
            $content !== $stored_source[1]    => 'user_data_body_changed',
            $stored_source[2] < 1             => 'user_data_source_not_verified',
            default                           => 'user_data_owner_not_trusted',
        };
    }

    private static function isEnabled(): bool
    {
        return (RL_Input::getBool('sourcerer_diagnostics') || (bool) RL_Config::get('debug'))
            && RL_Document::isSite()
            && RL_Document::isHtml()
            && ! RL_User::isGuest()
            && RL_User::authorise('core.admin');
    }

    private static function storeArticlePreparation(object $article, string $field, string $result): void
    {
        self::$article_preparation           ??= new WeakMap;
        $preparation                         = self::$article_preparation[$article] ?? [];
        $preparation[$field]                 = $result;
        self::$article_preparation[$article] = $preparation;
    }
}
