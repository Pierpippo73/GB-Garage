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

use RegularLabs\Library\Application as RL_Application;
use RegularLabs\Library\Input as RL_Input;
use RegularLabs\Library\User as RL_User;
use RegularLabs\Plugin\System\Sourcerer\Security;
use YOOtheme\Config as YoothemeConfig;

final class YoothemePreview
{
    private static ?int   $editor          = null;
    private static int    $initial_editor  = 0;
    private static string $initial_session = '';

    public static function captureIdentity(): void
    {
        if ( ! self::isPreviewPost() || RL_User::get()->guest)
        {
            return;
        }

        self::$initial_session = RL_Application::getCurrent()->getSession()->getId();
        self::$initial_editor  = RL_User::getId();
    }

    public static function getSecurity(
        YoothemeConfig $config,
        object         $layout,
        string         $area,
        object         $target
    ): ?object
    {
        if ( ! self::isPreviewPost() || $config->get('app.isCustomizer') !== true)
        {
            return null;
        }

        if ( ! YoothemePreviewAuthorization::hasSameOrigin())
        {
            return null;
        }

        $encoded = YoothemePreviewAuthorization::getPayload();
        $draft   = json_decode(base64_decode($encoded, true) ?: '', true);
        $source  = $area === 'articles' ? ($draft['page']['content'] ?? null) : ($draft['template']['layout'] ?? null);

        if ( ! is_array($source) || ! self::matchesLayout($source, $layout))
        {
            return null;
        }

        if ($area === 'components'
            && ((string) ($draft['template']['id'] ?? '') !== $target->id
                || ($draft['template']['type'] ?? '') !== $target->type))
        {
            return null;
        }

        $editor = self::getEditor($config, $encoded);

        if ( ! Security::requestUserIsTrusted($editor) || ! self::canEdit($area, $editor, $target))
        {
            return null;
        }

        $security = Security::getForAuthoredContent($area, $editor);

        if ( ! $security->pass || ! $security->pass_php)
        {
            return null;
        }

        $app = RL_Application::getCurrent();
        $app->set('caching', 0);
        $app->allowCache(false);
        $app->setHeader('Cache-Control', 'private, no-store', true);

        return $security;
    }

    private static function canEdit(string $area, int $editor, object $target): bool
    {
        if ($area === 'components')
        {
            return RL_User::authorise('core.edit', 'com_templates', $editor);
        }

        if ((int) $target->id < 1)
        {
            return false;
        }

        $asset = 'com_content.article.' . (int) $target->id;

        return RL_User::authorise('core.edit', $asset, $editor)
            || ((int) $target->created_by === $editor && RL_User::authorise('core.edit.own', $asset, $editor));
    }

    private static function getEditor(YoothemeConfig $config, string $payload): int
    {
        if (self::$editor !== null)
        {
            return self::$editor;
        }

        self::$editor = 0;
        $credential   = RL_Input::getPostString('customizer_session');
        $secret       = $config->get('app.secret');
        [$session_id, $signature] = array_pad(explode('_', $credential, 2), 2, '');

        if ($session_id === '' || ! is_string($secret) || $secret === '')
        {
            return 0;
        }

        // The layout can carry a preview identity selected by YOOtheme. Authorize the real editor.
        if ( ! hash_equals(hash_hmac('md5', $session_id, $secret), $signature))
        {
            return 0;
        }

        $editor = $session_id === self::$initial_session
            ? self::$initial_editor
            : YoothemePreviewAuthorization::getEditor($credential, $payload);
        $user   = $editor > 0 ? RL_User::getById($editor) : null;

        return self::$editor = $user && ! $user->guest && ! $user->block ? $editor : 0;
    }

    private static function isPreviewPost(): bool
    {
        return RL_Application::isSite()
            && RL_Application::getCurrent()->getInput()->getMethod() === 'POST'
            && RL_Input::getPostString('customizer_session') !== ''
            && ! Yootheme::isEditorRequest();
    }

    private static function matchesLayout(array $draft, object $layout): bool
    {
        // YOOtheme decodes Customizer data to arrays before encoding the Builder layout.
        $source = json_decode((string) json_encode($draft));

        if ( ! is_object($source))
        {
            return false;
        }

        $source->type  = ($source->type ?? '') ?: 'layout';
        $source->props = (array) ($source->props ?? []);

        return serialize($source) === serialize($layout);
    }
}
