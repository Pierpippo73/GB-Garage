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
namespace RegularLabs\Library;

defined('_JEXEC') or die;
use Closure;
use Joomla\CMS\Factory as JFactory;
use Joomla\CMS\HTML\HTMLHelper as JHtml;
use Joomla\CMS\Plugin\PluginHelper as JPluginHelper;
use Joomla\Component\Fields\Administrator\Helper\FieldsHelper as JFieldsHelper;
use Joomla\Database\ParameterType as JParameterType;
use Joomla\Event\DispatcherInterface as JDispatcherInterface;
class FieldHelper
{
    private static $articles_field_names = null;
    public static function cloneField(object $field): object
    {
        $cloned = \RegularLabs\Library\ObjectHelper::clone($field);
        if (empty($field->subform_rows)) {
            return $cloned;
        }
        foreach ($field->subform_rows as $key => $rows) {
            $cloned->subform_rows[$key] = array_map(\RegularLabs\Library\ObjectHelper::clone(...), $rows);
        }
        return $cloned;
    }
    public static function correctFieldValue(int|string $field_name, mixed &$field_value): void
    {
        if (is_array($field_value) && (count($field_value) > 1 || !isset($field_value[0]))) {
            foreach ($field_value as $key => &$value) {
                self::correctFieldValue($key, $value);
            }
            return;
        }
        if (!in_array($field_name, self::getArticlesFieldNames())) {
            return;
        }
        $field_value = \RegularLabs\Library\ArrayHelper::toListValue($field_value);
    }
    /**
     * Find a normalized field by name, ID, title or label and return an independent copy.
     */
    public static function findField(array $fields, mixed $id): ?object
    {
        if (isset($fields[$id])) {
            return self::cloneField($fields[$id]);
        }
        foreach ($fields as $field) {
            if (is_numeric($id) && (int) $field->id === (int) $id || \RegularLabs\Library\StringHelper::toDashCase($field->title) === $id || \RegularLabs\Library\StringHelper::toDashCase($field->label) === $id) {
                return self::cloneField($field);
            }
        }
        return null;
    }
    /**
     * Return the original field object for a saved field ID.
     */
    public static function findFieldById(array $fields, mixed $id): ?object
    {
        foreach ($fields as $field) {
            if ($field->id == $id) {
                return $field;
            }
        }
        return null;
    }
    public static function getFields(string $context, mixed $item = null, mixed $prepare_value = \false, ?array $values_to_override = null, bool $include_subform_fields = \false): array
    {
        return JFieldsHelper::getFields($context, $item, $prepare_value, $values_to_override, $include_subform_fields);
    }
    public static function getFieldsWithRawValues(string $context, object $item, Closure $load_values): array
    {
        // Keep Joomla's field selection and skip its per-item value lookup.
        $metadata_item = clone $item;
        unset($metadata_item->id);
        $fields = self::getFields($context, $metadata_item);
        $dispatcher = JFactory::getContainer()->get(JDispatcherInterface::class);
        JPluginHelper::importPlugin('fields', null, \true, $dispatcher);
        if (empty($fields)) {
            return [];
        }
        $values = $load_values();
        foreach ($fields as $key => $original) {
            $field = clone $original;
            if (array_key_exists($field->id, $values)) {
                $field->value = $values[$field->id];
            }
            if (!isset($field->value) || $field->value === '') {
                $field->value = $field->default_value;
            }
            $field->rawvalue = $field->value;
            $fields[$key] = $field;
        }
        return $fields;
    }
    /**
     * Read stored values for published fields, keyed by item and field ID.
     * Use getFieldsWithRawValues() to apply Joomla's field availability rules.
     */
    public static function loadRawValuesForItems(string $context, array $item_ids): array
    {
        if (empty($item_ids)) {
            return [];
        }
        $db = \RegularLabs\Library\DB::get();
        $query = $db->getQuery(\true)->select($db->quoteName(['value.item_id', 'value.field_id', 'value.value']))->from($db->quoteName('#__fields_values', 'value'))->join('INNER', $db->quoteName('#__fields', 'field') . ' ON ' . $db->quoteName('field.id') . ' = ' . $db->quoteName('value.field_id'))->where($db->quoteName('field.context') . ' = ' . $db->quote($context))->where($db->quoteName('field.state') . ' = 1')->whereIn($db->quoteName('value.item_id'), array_map('strval', $item_ids), JParameterType::STRING);
        $rows = $db->setQuery($query)->loadObjectList();
        $values = [];
        foreach ($rows as $row) {
            $item_id = $row->item_id;
            $field_id = $row->field_id;
            if (!array_key_exists($field_id, $values[$item_id] ?? [])) {
                $values[$item_id][$field_id] = $row->value;
                continue;
            }
            if (!is_array($values[$item_id][$field_id])) {
                $values[$item_id][$field_id] = [$values[$item_id][$field_id]];
            }
            $values[$item_id][$field_id][] = $row->value;
        }
        return $values;
    }
    /**
     * Flatten field parameters, normalize multiple values and index the fields by name.
     */
    public static function normalizeFields(array $fields): array
    {
        $normalized_fields = [];
        foreach ($fields as $field) {
            $params = $field->params->toObject();
            $field = \RegularLabs\Library\ObjectHelper::merge($field, $params);
            $field->value = $field->value ?? null;
            $field->rawvalue = $field->rawvalue ?? null;
            if ($field->fieldparams->get('multiple') === 1) {
                $field->value = is_array($field->value) ? $field->value : [$field->value];
                $field->rawvalue = is_array($field->rawvalue) ? $field->rawvalue : [$field->rawvalue];
            }
            $normalized_fields[\RegularLabs\Library\StringHelper::toDashCase($field->name)] = $field;
        }
        return $normalized_fields;
    }
    public static function toSelectOptions(array $fields): array
    {
        $options = [];
        foreach ($fields as $field) {
            $options[] = JHtml::_('select.option', $field->id, $field->title);
        }
        return $options;
    }
    private static function getArticlesFieldNames(): array
    {
        if (!is_null(self::$articles_field_names)) {
            return self::$articles_field_names;
        }
        self::$articles_field_names = [];
        $db = \RegularLabs\Library\DB::get();
        $query = \RegularLabs\Library\DB::getQuery()->select([\RegularLabs\Library\DB::quoteName('f.name'), \RegularLabs\Library\DB::quoteName('f.id')])->from(\RegularLabs\Library\DB::quoteName('#__fields', 'f'))->where(\RegularLabs\Library\DB::quoteName('f.type') . ' = ' . $db->quote('articles'));
        $db->setQuery($query);
        $fields = $db->loadAssocList();
        foreach ($fields as $field) {
            self::$articles_field_names[] = 'field' . $field['id'];
            self::$articles_field_names[] = $field['name'];
        }
        return self::$articles_field_names;
    }
}
