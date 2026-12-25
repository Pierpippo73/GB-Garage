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

use Joomla\CMS\Session\Session as JSession;
use Joomla\CMS\Uri\Uri as JUri;
use RegularLabs\Library\Application as RL_Application;
use RegularLabs\Library\Config as RL_Config;
use RegularLabs\Library\Document as RL_Document;
use RegularLabs\Library\Input as RL_Input;
use RegularLabs\Library\User as RL_User;
use RegularLabs\Plugin\System\Sourcerer\Security;

final class YoothemePreviewAuthorization
{
    private const PROOF_LIFETIME = 20;

    public static function addScript(): void
    {
        $application = RL_Application::getCurrent();

        if ( ! RL_Application::isAdministrator()
            || $application->get('shared_session')
            || $application->getInput()->getMethod() !== 'GET'
            || RL_Input::getCmd('option') !== 'com_ajax'
            || trim(RL_Input::getString('p'), '/') !== 'customizer'
            || ! Yootheme::isCustomizer()
            || ! Security::requestUserIsTrusted(
                RL_User::getId()
            ))
        {
            return;
        }

        $token = JSession::getFormToken();
        $url   = JUri::base() . 'index.php?option=com_ajax&group=system&plugin=sourcererYoothemePreview&format=json';

        RL_Document::script(
            'sourcerer/yootheme-preview.js',
            ['defer' => false, 'data-url' => $url, 'data-token' => $token],
            convert_dots: false
        );
    }

    public static function getEditor(string $credential, string $payload): int
    {
        $application = RL_Application::getCurrent();
        $proof       = $application->getInput()->server->getString('HTTP_X_SOURCERER_PREVIEW', '');
        $parts       = explode('.', $proof, 3);

        if (count($parts) !== 3 || ! ctype_digit($parts[0]) || ! ctype_digit($parts[1]))
        {
            return 0;
        }

        [$editor, $expires, $signature] = $parts;
        $secret = (string) RL_Config::get('secret');

        return self::verify($credential, $payload, (int) $editor, (int) $expires, $signature, $secret, time());
    }

    public static function getPayload(): string
    {
        return (string) RL_Application::getCurrent()->getInput()->post->getBase64('customizer');
    }

    public static function hasSameOrigin(): bool
    {
        $input = RL_Application::getCurrent()->getInput();

        return $input->server->getString('HTTP_ORIGIN') === JUri::getInstance()->toString(['scheme', 'host', 'port']);
    }

    public static function issue(): ?string
    {
        $application = RL_Application::getCurrent();

        if ( ! RL_Application::isAdministrator()
            || $application->get('shared_session')
            || $application->getInput()->getMethod() !== 'POST'
            || ! self::hasSameOrigin()
            || ! JSession::checkToken('post'))
        {
            return null;
        }

        $user = RL_User::get();

        if ($user->guest || $user->block
            || ! RL_User::authorise('core.login.admin')
            || ! Security::requestUserIsTrusted((int) $user->id))
        {
            return null;
        }

        $session = $application->getSession()->getId();
        $secret  = (string) RL_Config::get('secret');
        $posted  = RL_Input::getPostString('customizer_session');
        $payload = self::getPayload();

        if ($session === '' || $secret === '' || $payload === ''
            || ! hash_equals($session . '_' . hash_hmac('md5', $session, $secret), $posted))
        {
            return null;
        }

        $application->setHeader('Cache-Control', 'private, no-store', true);
        $expires = time() + self::PROOF_LIFETIME;
        $signature = self::getSignature($posted, $payload, (int) $user->id, $expires, $secret);

        return $user->id . '.' . $expires . '.' . $signature;
    }

    private static function getSignature(
        string $credential,
        string $payload,
        int    $editor,
        int    $expires,
        string $secret
    ): string
    {
        $message = 'regularlabs.sourcerer.yootheme-preview:' . $editor . ':' . $expires
            . ':' . hash('sha256', $credential) . ':' . hash('sha256', $payload);

        return hash_hmac('sha256', $message, $secret);
    }

    private static function verify(
        string $credential,
        string $payload,
        int    $editor,
        int    $expires,
        string $signature,
        string $secret,
        int    $now
    ): int
    {
        if ($editor < 1 || $secret === '' || $expires <= $now || $expires > $now + self::PROOF_LIFETIME)
        {
            return 0;
        }

        $expected = self::getSignature($credential, $payload, $editor, $expires, $secret);

        return hash_equals($expected, $signature) ? $editor : 0;
    }
}
