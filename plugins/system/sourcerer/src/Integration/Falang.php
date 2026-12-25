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

use Joomla\Database\ParameterType as JParameterType;
use Joomla\Event\EventInterface as JEventInterface;
use RegularLabs\Library\DB as RL_DB;
use RegularLabs\Library\Language as RL_Language;
use RegularLabs\Plugin\System\Sourcerer\ArticleSource;
use RegularLabs\Plugin\System\Sourcerer\Security;
use RuntimeException;
use WeakMap;

final class Falang
{
    private static ?WeakMap $article_translations = null;

    public static function getSavedArticleBodyTranslations(object $article): array
    {
        $observed = self::$article_translations[$article] ?? [];

        if ($observed === [])
        {
            return [];
        }

        $article_id   = (int) ($article->id ?? 0);
        $language     = RL_Language::getTag();
        $translations = [];
        $values       = [];

        foreach ($observed as $field => [$source_id, $source_language, $value])
        {
            $rendered = $article->{$field} ?? null;

            if ( ! is_string($rendered) || ! ArticleSource::containsSourceTag($rendered))
            {
                continue;
            }

            // A translated field must prove its own stored source.
            $translations[$field] = null;

            if ($source_id === $article_id && $source_language === $language && $value === $rendered)
            {
                $values[$field] = $value;
            }
        }

        if ($values === [])
        {
            return $translations;
        }

        $records     = self::getSavedTranslations(
            $article_id,
            $language,
            array_keys($values)
        );
        $seen_fields = [];

        foreach ($records as $record)
        {
            $field = $record->reference_field;

            if ($record->value !== ($values[$field] ?? null))
            {
                continue;
            }

            if (isset($seen_fields[$field]))
            {
                $translations[$field] = null;

                continue;
            }

            $seen_fields[$field] = true;
            $editor_id           = (int) $record->modified_by;

            if ($editor_id < 1)
            {
                continue;
            }

            $security = Security::getForAuthoredContent('articles', 0, $editor_id);

            if ($security->pass && $security->pass_php)
            {
                $translations[$field] = $record->value;
            }
        }

        return $translations;
    }

    public static function recordArticleTranslation(JEventInterface $event): void
    {
        $arguments   = $event->getArguments();
        $article     = $arguments[0] ?? null;
        $translation = $arguments[1] ?? null;
        $language    = $arguments[2] ?? null;
        $field       = $translation->reference_field ?? null;
        $article_id  = (int) ($article->id ?? 0);

        if (($arguments[3] ?? null) !== 'content'
            || ! is_object($article)
            || $article_id < 1
            || (int) ($translation->reference_id ?? 0) !== $article_id
            || ! in_array($field, ['introtext', 'fulltext'], true)
            || ! is_string($translation->value ?? null)
            || ! is_string($language)
            || in_array(false, (array) ($arguments['result'] ?? []), true))
        {
            return;
        }

        self::$article_translations           ??= new WeakMap;
        $translations                         = self::$article_translations[$article] ?? [];
        $translations[$field]                 = [$article_id, $language, $translation->value];
        self::$article_translations[$article] = $translations;
    }

    private static function getSavedTranslations(int $article_id, string $language, array $fields): array
    {
        $db    = RL_DB::get();
        $query = $db->getQuery(true)
            ->select($db->quoteName(['translation.reference_field', 'translation.value', 'translation.modified_by']))
            ->from($db->quoteName('#__falang_content', 'translation'))
            ->innerJoin(
                $db->quoteName('#__languages', 'language')
                . ' ON ' . $db->quoteName('language.lang_id') . ' = ' . $db->quoteName('translation.language_id')
            )
            ->where($db->quoteName('translation.reference_table') . ' = ' . $db->quote('content'))
            ->where($db->quoteName('translation.reference_id') . ' = ' . $article_id)
            ->where($db->quoteName('translation.published') . ' = 1')
            ->where($db->quoteName('language.lang_code') . ' = ' . $db->quote($language))
            ->whereIn($db->quoteName('translation.reference_field'), $fields, JParameterType::STRING);

        try
        {
            $db->setQuery($query);

            return is_a($db, 'JFalangDatabase')
                ? $db->loadObjectList('', 'stdClass', false)
                : $db->loadObjectList();
        }
        catch (RuntimeException)
        {
            return [];
        }
    }
}
