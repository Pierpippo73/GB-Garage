# Sourcerer blocked code report

Enable **Log Blocked Code** in the Sourcerer system plugin's **Advanced** tab. Sourcerer writes timestamped denial
events to `regularlabs_sourcerer_blocked.log.php` in Joomla's configured **Log Folder**. Keep the log folder private.

Run this command from the Joomla root.

```sh
php cli/joomla.php sourcerer:blocked-code
```

The command reads the log and prints a JSON array. Identical events are grouped by their page, source, code type,
reason, and any group information. Each group includes `count`, `first_seen`, and `last_seen`. Timestamps use UTC. An
empty log or a log that has yet to be created produces `[]`.

An event can include the kind of account whose groups were checked, such as `creator`, `last_editor`, `profile_owner`,
or `request_user`, and the numeric Joomla `group_ids` for that account. The selected page fields are taken from the
Joomla route. The event excludes the original code and raw request data.

The raw file starts with a PHP access guard, followed by one JSON object per line. Run this command from your log
directory to filter PHP denials with `jq`.

```sh
tail -n +2 regularlabs_sourcerer_blocked.log.php | jq 'select(.code_type == "php")'
```

Sourcerer writes up to 100 events per request and keeps the latest 1,000 records. New entries replace the oldest ones
when the log fills up. The grouped report reflects the records currently in the log.
