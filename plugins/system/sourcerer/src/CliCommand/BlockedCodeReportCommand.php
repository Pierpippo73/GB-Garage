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

namespace RegularLabs\Plugin\System\Sourcerer\CliCommand;

defined('_JEXEC') or die;

use Joomla\Console\Command\AbstractCommand as JAbstractCommand;
use RegularLabs\Plugin\System\Sourcerer\BlockedCodeLog;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

final class BlockedCodeReportCommand extends JAbstractCommand
{
    protected static $defaultName = 'sourcerer:blocked-code';

    protected function configure(): void
    {
        $this->setDescription('Summarize blocked Sourcerer code from the Joomla log folder');
    }

    protected function doExecute(InputInterface $input, OutputInterface $output): int
    {
        $path = BlockedCodeLog::getPath();

        if ( ! is_file($path))
        {
            $output->writeln('[]');

            return Command::SUCCESS;
        }

        $log = @fopen($path, 'rb');

        if ($log === false)
        {
            $output->writeln('Could not read the Sourcerer blocked code log.');

            return Command::FAILURE;
        }

        try
        {
            $report = self::groupEntries($log);
        }
        finally
        {
            fclose($log);
        }

        $json = json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $output->writeln($json, OutputInterface::OUTPUT_RAW);

        return Command::SUCCESS;
    }

    private static function groupEntries($log): array
    {
        $groups = [];

        while ( ! feof($log))
        {
            $line = fgets($log);

            if ($line === false)
            {
                break;
            }

            $entry = json_decode($line, true);

            if ( ! is_array($entry) || ! is_string($entry['datetime'] ?? null))
            {
                continue;
            }

            $datetime = $entry['datetime'];
            unset($entry['datetime']);
            $key = json_encode($entry, JSON_THROW_ON_ERROR);

            $groups[$key] ??= [...$entry, 'count' => 0, 'first_seen' => $datetime, 'last_seen' => $datetime];
            $groups[$key]['count']++;
            $groups[$key]['first_seen'] = min($groups[$key]['first_seen'], $datetime);
            $groups[$key]['last_seen']  = max($groups[$key]['last_seen'], $datetime);
        }

        return array_values($groups);
    }
}
