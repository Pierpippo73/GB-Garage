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
namespace RegularLabs\Library\Form\Field;

defined('_JEXEC') or die;
use Joomla\CMS\Form\Field\ListField as JListField;
use RegularLabs\Library\Form\DefaultOption;
class DefaultListField extends JListField
{
    protected function getOptions()
    {
        return DefaultOption::apply($this->element, parent::getOptions());
    }
}
