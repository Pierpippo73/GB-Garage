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

namespace RegularLabs\Plugin\System\Sourcerer\Integration;

defined('_JEXEC') or die;

use RegularLabs\Plugin\System\Sourcerer\ArticleSource;
use RegularLabs\Plugin\System\Sourcerer\Security;
use YOOtheme\Storage as YoothemeStorage;

final class Yootheme
{
    public static function protectLayout(object $layout, array $parameters): void
    {
        $prefix = $parameters['prefix'] ?? '';

        if ($prefix === 'page')
        {
            ArticleSource::protectBuilderLayout($layout, $parameters);

            return;
        }

        if (($parameters['context'] ?? '') !== 'render'
            || ! empty($parameters['path'])
            || ($layout->type ?? '') !== 'layout'
            || ! is_string($prefix)
            || ! str_starts_with($prefix, 'template-')
            || ! Security::allowsYoothemeTemplatePhp()
            || ! class_exists(YoothemeStorage::class))
        {
            return;
        }

        $storage     = \YOOtheme\app(YoothemeStorage::class);
        $templates   = $storage->get('templates', []);
        $template_id = substr($prefix, strlen('template-'));
        $template    = $templates[$template_id] ?? [];

        if ( ! isset($template['layout'], $template['type']) || $template['type'] !== ($parameters['template'] ?? ''))
        {
            return;
        }

        $saved_layout = json_encode($template['layout']);

        if ($saved_layout !== false)
        {
            ArticleSource::protectYoothemeTemplateLayout($layout, $saved_layout);
        }
    }
}
