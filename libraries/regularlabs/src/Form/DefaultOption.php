<?php

/**
 * @package         Regular Labs Library
 * @version         26.12.12737
 * 
 * @author          Peter van Westen <info@regularlabs.com>
 * @link            https://regularlabs.com
 * @copyright       Copyright © 2026 Regular Labs All Rights Reserved
 * @license         GNU General Public License version 2 or later
 */
namespace RegularLabs\Library\Form;

defined('_JEXEC') or die;
use Joomla\CMS\Language\Text as JText;
use RegularLabs\Library\Config;
use RegularLabs\Library\Language;
use RegularLabs\Library\Parameters;
use RegularLabs\Library\StringHelper;
use SimpleXMLElement;
class DefaultOption
{
    public static function apply(SimpleXMLElement $field, array $options): array
    {
        foreach ($field->option as $definition) {
            $source = (string) $definition['default_from'];
            if ($source === '') {
                continue;
            }
            $value = self::getValue($source, $field, $definition);
            $label = self::getLabel($value, $definition, $options);
            if ($label === '') {
                continue;
            }
            $label = trim(strip_tags($label));
            foreach ($options as $option) {
                if ($option->value !== (string) $definition['value']) {
                    continue;
                }
                $format = trim((string) $definition) === 'JGLOBAL_USE_GLOBAL' ? 'JGLOBAL_USE_GLOBAL_VALUE' : 'RL_DEFAULT_WITH_VALUE';
                $text = JText::sprintf($format, $label);
                $option->text = StringHelper::escape(StringHelper::decodeHtmlEntities($text), \ENT_QUOTES | \ENT_SUBSTITUTE);
                break;
            }
        }
        return $options;
    }
    private static function getValue(string $source, SimpleXMLElement $field, SimpleXMLElement $definition): mixed
    {
        [$type, $owner, $name] = array_pad(explode(':', $source, 3), 3, '');
        $name = $name ?: (string) $field['name'];
        return match ($type) {
            'plugin' => Parameters::getPlugin($owner)->{$name} ?? null,
            'component' => Parameters::getComponent($owner)->{$name} ?? null,
            'config' => Config::get($owner, (string) $definition['default_fallback']),
            'text' => JText::_($owner),
            default => null,
        };
    }
    private static function getLabel(mixed $value, SimpleXMLElement $definition, array $options): string
    {
        $format = (string) $definition['default_format'];
        $fallback = (string) $definition['default_fallback'];
        $value = is_bool($value) ? (string) (int) $value : (is_scalar($value) ? (string) $value : '');
        $value = $value === '' ? $fallback : $value;
        if ($format === 'yesno') {
            return $value === '' ? '' : JText::_($value === '0' || $value === 'false' ? 'JNO' : 'JYES');
        }
        if ($format === 'milliseconds') {
            return is_numeric($value) ? JText::sprintf('RL_MILLISECONDS', $value) : '';
        }
        if ($format === 'alignment' && $value === '') {
            $value = Language::getDefaultAlignment();
        }
        if ($format === 'depth') {
            return match ($value) {
                '0', 'false' => JText::_('JNONE'),
                'true' => JText::_('JALL'),
                default => $value,
            };
        }
        foreach (array_unique([$value, $fallback]) as $candidate) {
            if ($candidate === '' || $candidate === (string) $definition['value']) {
                continue;
            }
            foreach ($options as $option) {
                if ($option->value === $candidate && empty($option->disable)) {
                    return $option->text;
                }
            }
        }
        return $value;
    }
}
