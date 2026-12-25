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

use Joomla\Event\DispatcherInterface as JDispatcherInterface;
use RegularLabs\Library\Input as RL_Input;
use RegularLabs\Plugin\System\Sourcerer\Params;
use RegularLabs\Plugin\System\Sourcerer\Security;
use YOOtheme\Builder as YoothemeBuilder;
use YOOtheme\Config as YoothemeConfig;
use YOOtheme\Storage as YoothemeStorage;

final class Yootheme
{
    private static bool $transform_registered = false;

    public static function captureIdentity(): void
    {
        if (function_exists('YOOtheme\\app'))
        {
            YoothemePreview::captureIdentity();
        }
    }

    public static function configureContentSecurity(object $security, string $context, string $area): void
    {
        $is_article  = $context === 'com_content.article' && $area === 'articles';
        $is_template = $context === 'text' && $area === 'components';

        if ( ! $is_article && ! $is_template)
        {
            return;
        }

        if ($is_template && self::isTemplatePreview())
        {
            $security->require_exact_source = true;
        }

        if ( ! YoothemeSource::hasSources())
        {
            return;
        }

        $trust_saved              = $is_template && self::allowsSavedTemplatePhp();
        $security->resolve_source = static fn(string  &$content,
                                              string  $attributes,
                                              ?object $article,
                                              object  $policy
        ) => YoothemeSource::resolve(
            $content,
            $attributes,
            $is_article ? $article : null,
            $policy,
            $trust_saved
        );
    }

    public static function isActiveEditorRequest(): bool
    {
        return function_exists('YOOtheme\\app') && self::isEditorRequest();
    }

    public static function isCustomizer(): bool
    {
        if ( ! function_exists('YOOtheme\\app'))
        {
            return false;
        }

        $config = \YOOtheme\app(YoothemeConfig::class);

        return $config->get('app.isCustomizer') === true;
    }

    public static function isEditorRequest(): bool
    {
        if (RL_Input::getCmd('option') !== 'com_ajax')
        {
            return false;
        }

        $path = trim(RL_Input::getString('p'), '/');

        return in_array($path, ['customizer', 'page'], true) || str_starts_with($path, 'builder/');
    }

    public static function prepareArticleTransform(string $context, object $article, callable $can_render): void
    {
        if ($context !== 'com_content.article'
            || ! is_string($article->fulltext ?? null)
            || ! str_starts_with($article->fulltext, '<!--'))
        {
            return;
        }

        self::registerBuilderTransform($can_render);
    }

    public static function protectLayout(object $layout, array $parameters): void
    {
        if (self::isEditorRequest()
            || ($parameters['context'] ?? '') !== 'render'
            || ! empty($parameters['path'])
            || ($layout->type ?? '') !== 'layout')
        {
            return;
        }

        $prefix = $parameters['prefix'] ?? '';
        $config = \YOOtheme\app(YoothemeConfig::class);

        if ($prefix === 'page')
        {
            $is_preview = self::hasPreview($config, 'page');
            $article    = $parameters['article'] ?? null;
            $security   = null;

            if ($is_preview && isset($article->id, $article->created_by))
            {
                $security = YoothemePreview::getSecurity($config, $layout, 'articles', $article);
            }

            YoothemeSource::protectBuilderLayout($layout, $parameters, $is_preview, $security);

            return;
        }

        if ( ! is_string($prefix)
            || ! str_starts_with($prefix, 'template-')
            || ! class_exists(YoothemeStorage::class))
        {
            return;
        }

        $is_preview  = self::hasPreview($config, 'template');
        $trust_saved = self::allowsSavedTemplatePhp();

        if ( ! $is_preview && ! $trust_saved)
        {
            return;
        }

        $storage     = \YOOtheme\app(YoothemeStorage::class);
        $templates   = $storage->get('templates', []);
        $template_id = substr($prefix, strlen('template-'));
        $template    = $templates[$template_id] ?? [];

        $type = $parameters['template'] ?? '';

        if ($type === '' || (isset($template['type']) && $template['type'] !== $type))
        {
            return;
        }

        $security     = $is_preview
            ? YoothemePreview::getSecurity($config, $layout, 'components', (object) [
                'id' => $template_id, 'type' => $type,
            ])
            : null;
        $saved_layout = json_encode($template['layout'] ?? null);

        if ($saved_layout === false)
        {
            return;
        }

        if ($trust_saved && isset($template['layout'], $template['type']))
        {
            YoothemeSource::protectYoothemeTemplateLayout($layout, $saved_layout, $is_preview);
        }

        if ($security !== null)
        {
            YoothemeSource::protectYoothemeDraftLayout($layout, $saved_layout, $security);
        }
    }

    public static function register(JDispatcherInterface $dispatcher, callable $can_render, callable $ajax_result): void
    {
        $dispatcher->addListener(
            'onLoadTemplate',
            static fn() => self::registerBuilderTransform($can_render),
            PHP_INT_MAX
        );
        $dispatcher->addListener('onBeforeCompileHead', YoothemePreviewAuthorization::addScript(...));
        $dispatcher->addListener(
            'onAjaxSourcererYoothemePreview',
            static fn($event = null) => $ajax_result(YoothemePreviewAuthorization::issue(), $event)
        );
    }

    private static function allowsSavedTemplatePhp(): bool
    {
        return (bool) Params::get('php_components_yootheme_templates', '0')
            && Security::getMode('php', 'components') === 2;
    }

    private static function hasPreview(YoothemeConfig $config, string $type): bool
    {
        return $config->get('app.isCustomizer') === true
            && is_array($config->get('req.customizer.' . $type));
    }

    private static function isTemplatePreview(): bool
    {
        return function_exists('YOOtheme\\app')
            && self::hasPreview(
                \YOOtheme\app(YoothemeConfig::class),
                'template'
            );
    }

    private static function registerBuilderTransform(callable $can_render): void
    {
        if (self::$transform_registered
            || ! function_exists('YOOtheme\\app')
            || ! method_exists(YoothemeBuilder::class, 'addTransform')
            || ! $can_render())
        {
            return;
        }

        $builder = \YOOtheme\app(YoothemeBuilder::class);
        $builder->addTransform('preload', [self::class, 'protectLayout'], 0);
        self::$transform_registered = true;
    }
}
