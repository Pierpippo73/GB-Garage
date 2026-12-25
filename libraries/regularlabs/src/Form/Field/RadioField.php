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
use Joomla\CMS\Form\Field\RadioField as JRadioField;
use RegularLabs\Library\Form\DefaultOption;
class RadioField extends JRadioField
{
    protected function getOptions()
    {
        return DefaultOption::apply($this->element, parent::getOptions());
    }
    protected function getLayoutData()
    {
        $data = parent::getLayoutData();
        if ((string) $this->element['display_only'] !== 'true') {
            return $data;
        }
        $data['name'] = 'rl_display[' . $data['id'] . ']';
        return $data;
    }
}
