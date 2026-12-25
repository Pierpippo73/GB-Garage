<?php

defined('_JEXEC') or die;

$db = \Joomla\CMS\Factory::getDbo();

$esc = function($val) {
    return htmlspecialchars((string)($val ?? ''), ENT_QUOTES, 'UTF-8');
};

$autista = isset($_REQUEST['autista']) ? trim($_REQUEST['autista']) : '';
$data_servizio = isset($_REQUEST['data']) ? trim($_REQUEST['data']) : '';
$messaggio_esito = '';

if ($autista === '' || $data_servizio === '') {
    echo '<div style="padding:20px; border:1px solid #cc0000; background:#fff5f5; color:#990000; border-radius:6px;">';
    echo '<strong>Parametri mancanti:</strong> apri questa pagina tramite il pulsante <em>Foglio di Viaggio</em> dalla lista Servizi Inviati.';
    echo '</div>';
    return;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['salva_foglio'])) {
    $committente         = trim($_POST['committente'] ?? '') !== '' ? trim($_POST['committente']) : null;
    $referente_contatto  = trim($_POST['referente_contatto'] ?? '') !== '' ? trim($_POST['referente_contatto']) : null;
    $luogo_convocazione  = trim($_POST['luogo_convocazione'] ?? '') !== '' ? trim($_POST['luogo_convocazione']) : null;
    $data_convocazione   = trim($_POST['data_convocazione'] ?? '') !== '' ? trim($_POST['data_convocazione']) : null;
    $ora_convocazione    = trim($_POST['ora_convocazione'] ?? '') !== '' ? trim($_POST['ora_convocazione']) : null;
    $destinazione_finale = trim($_POST['destinazione_finale'] ?? '') !== '' ? trim($_POST['destinazione_finale']) : null;
    $tappe_intermedie    = trim($_POST['tappe_intermedie'] ?? '') !== '' ? trim($_POST['tappe_intermedie']) : null;
    $partenza_rientro    = trim($_POST['partenza_rientro'] ?? '') !== '' ? trim($_POST['partenza_rientro']) : null;
    $note_viaggio        = trim($_POST['note_viaggio'] ?? '') !== '' ? trim($_POST['note_viaggio']) : null;

    $q_val = function($v) use ($db) {
        return $v === null ? 'NULL' : $db->quote($v);
    };

    $sql_upsert = "INSERT INTO gbgar_fogli_viaggio 
        (AUTISTA, DATA, COMMITTENTE, REFERENTE_CONTATTO, LUOGO_CONVOCAZIONE, DATA_CONVOCAZIONE, ORA_CONVOCAZIONE, DESTINAZIONE_FINALE, TAPPE_INTERMEDIE, PARTENZA_RIENTRO, NOTE_VIAGGIO)
        VALUES (" .
            $db->quote($autista) . ", " .
            $db->quote($data_servizio) . ", " .
            $q_val($committente) . ", " .
            $q_val($referente_contatto) . ", " .
            $q_val($luogo_convocazione) . ", " .
            $q_val($data_convocazione) . ", " .
            $q_val($ora_convocazione) . ", " .
            $q_val($destinazione_finale) . ", " .
            $q_val($tappe_intermedie) . ", " .
            $q_val($partenza_rientro) . ", " .
            $q_val($note_viaggio) . ")
        ON DUPLICATE KEY UPDATE
            COMMITTENTE = VALUES(COMMITTENTE),
            REFERENTE_CONTATTO = VALUES(REFERENTE_CONTATTO),
            LUOGO_CONVOCAZIONE = VALUES(LUOGO_CONVOCAZIONE),
            DATA_CONVOCAZIONE = VALUES(DATA_CONVOCAZIONE),
            ORA_CONVOCAZIONE = VALUES(ORA_CONVOCAZIONE),
            DESTINAZIONE_FINALE = VALUES(DESTINAZIONE_FINALE),
            TAPPE_INTERMEDIE = VALUES(TAPPE_INTERMEDIE),
            PARTENZA_RIENTRO = VALUES(PARTENZA_RIENTRO),
            NOTE_VIAGGIO = VALUES(NOTE_VIAGGIO)";

    try {
        $db->setQuery($sql_upsert);
        $db->execute();
        $messaggio_esito = '<div class="no-print" style="padding:12px; margin-bottom:15px; background:#e6ffed; border:1px solid #2ea44f; color:#1b6e32; border-radius:6px; font-weight:bold;">Foglio di viaggio salvato correttamente. Puoi ora procedere con la stampa.</div>';
    } catch (Exception $e) {
        $messaggio_esito = '<div class="no-print" style="padding:12px; margin-bottom:15px; background:#fff5f5; border:1px solid #cc0000; color:#990000; border-radius:6px;">Errore durante il salvataggio: ' . $esc($e->getMessage()) . '</div>';
    }
}

$foglio = array(
    'ID_FOGLIO' => '',
    'COMMITTENTE' => '',
    'REFERENTE_CONTATTO' => '',
    'LUOGO_CONVOCAZIONE' => '',
    'DATA_CONVOCAZIONE' => $data_servizio,
    'ORA_CONVOCAZIONE' => '',
    'DESTINAZIONE_FINALE' => '',
    'TAPPE_INTERMEDIE' => '',
    'PARTENZA_RIENTRO' => '',
    'NOTE_VIAGGIO' => ''
);

$db->setQuery("SELECT * FROM gbgar_fogli_viaggio WHERE AUTISTA = " . $db->quote($autista) . " AND DATA = " . $db->quote($data_servizio) . " LIMIT 1");
$row_fv = $db->loadAssoc();
if ($row_fv) {
    $foglio = $row_fv;
}

$servizi_noleggio = array();
$altri_servizi = array();
$note_master = array();

$sql_serv = "SELECT 
        m.ID_MASTER,
        m.NOTE AS NOTE_MASTER,
        d.ID AS ID_DETAIL,
        d.TIPOLOGIA,
        d.MACCHINA,
        d.TURNO,
        d.SERVIZI_DA_SVOLGERE,
        c.LINEA,
        ic.ubicazione AS PARTENZA,
        DATE_FORMAT(c.ORARIO_CORSA, '%H:%i') AS ORARIO_CORSA,
        fc.ubicazione AS ARRIVO
    FROM gbgar_serv_master m
    INNER JOIN gbgar_serv_detail d ON m.ID_MASTER = d.ID_MASTER
    LEFT JOIN gbgar_corse c ON d.ID_CORSA = c.ID_CORSA
    LEFT JOIN gbgar_fermate ic ON c.PARTENZA = ic.id_fermata
    LEFT JOIN gbgar_fermate fc ON c.ARRIVO = fc.id_fermata
    WHERE m.AUTISTA = " . $db->quote($autista) . " AND m.DATA = " . $db->quote($data_servizio) . "
    ORDER BY d.TIPOLOGIA ASC, c.ORARIO_CORSA ASC, d.ID ASC";

$db->setQuery($sql_serv);
$rows_s = $db->loadAssocList();
if ($rows_s) {
    foreach ($rows_s as $r) {
        if (!empty($r['NOTE_MASTER']) && !in_array($r['NOTE_MASTER'], $note_master)) {
            array_push($note_master, $r['NOTE_MASTER']);
        }
        if ($r['TIPOLOGIA'] === 'noleggio') {
            array_push($servizi_noleggio, $r);
        } else {
            array_push($altri_servizi, $r);
        }
    }
}

$mezzi_noleggio = array();
$desc_noleggio = array();
foreach ($servizi_noleggio as $sn) {
    if (!empty($sn['MACCHINA']) && !in_array($sn['MACCHINA'], $mezzi_noleggio)) {
        array_push($mezzi_noleggio, $sn['MACCHINA']);
    }
    if (!empty($sn['SERVIZI_DA_SVOLGERE'])) {
        array_push($desc_noleggio, $sn['SERVIZI_DA_SVOLGERE']);
    }
}

$data_it = date('d/m/Y', strtotime($data_servizio));
$data_conv_it = !empty($foglio['DATA_CONVOCAZIONE']) ? date('d/m/Y', strtotime($foglio['DATA_CONVOCAZIONE'])) : '';
$ora_conv_it = !empty($foglio['ORA_CONVOCAZIONE']) ? substr($foglio['ORA_CONVOCAZIONE'], 0, 5) : '';

echo '<div class="fv-wrapper">';
echo $messaggio_esito;
echo '<div class="fv-form-box no-print">';
echo '<h3>Compilazione Foglio di Viaggio &mdash; ' . $esc($autista) . ' (' . $esc($data_it) . ')</h3>';
echo '<form method="POST" action="index.php?option=com_content&view=article&id=159">';
echo '<input type="hidden" name="autista" value="' . $esc($autista) . '">';
echo '<input type="hidden" name="data" value="' . $esc($data_servizio) . '">';
echo '<div class="fv-grid">';
echo '<div class="fv-field"><label for="committente">Committente</label><input type="text" id="committente" name="committente" value="' . $esc($foglio['COMMITTENTE']) . '"></div>';
echo '<div class="fv-field"><label for="referente_contatto">Referente e contatto</label><input type="text" id="referente_contatto" name="referente_contatto" value="' . $esc($foglio['REFERENTE_CONTATTO']) . '"></div>';
echo '<div class="fv-field fv-full"><label for="luogo_convocazione">Convocazione / Carico gruppo (luogo)</label><input type="text" id="luogo_convocazione" name="luogo_convocazione" value="' . $esc($foglio['LUOGO_CONVOCAZIONE']) . '"></div>';
echo '<div class="fv-field"><label for="data_convocazione">Giorno convocazione</label><input type="date" id="data_convocazione" name="data_convocazione" value="' . $esc($foglio['DATA_CONVOCAZIONE']) . '"></div>';
echo '<div class="fv-field"><label for="ora_convocazione">Ora convocazione</label><input type="time" id="ora_convocazione" name="ora_convocazione" value="' . $esc($foglio['ORA_CONVOCAZIONE']) . '"></div>';
echo '<div class="fv-field fv-full"><label for="destinazione_finale">Destinazione finale</label><input type="text" id="destinazione_finale" name="destinazione_finale" value="' . $esc($foglio['DESTINAZIONE_FINALE']) . '"></div>';
echo '<div class="fv-field fv-full"><label for="tappe_intermedie">Eventuali tappe intermedie</label><textarea id="tappe_intermedie" name="tappe_intermedie" rows="3">' . $esc($foglio['TAPPE_INTERMEDIE']) . '</textarea></div>';
echo '<div class="fv-field fv-full"><label for="partenza_rientro">Partenza per rientro (luogo e ora)</label><input type="text" id="partenza_rientro" name="partenza_rientro" value="' . $esc($foglio['PARTENZA_RIENTRO']) . '"></div>';
echo '<div class="fv-field fv-full"><label for="note_viaggio">Note viaggio</label><textarea id="note_viaggio" name="note_viaggio" rows="3">' . $esc($foglio['NOTE_VIAGGIO']) . '</textarea></div>';
echo '</div>';
echo '<div class="fv-actions">';
echo '<button type="submit" name="salva_foglio" class="fv-btn fv-btn-save">Salva Foglio di Viaggio</button>';
echo '<button type="button" onclick="window.print();" class="fv-btn fv-btn-print">Stampa Foglio di Viaggio</button>';
echo '<a href="javascript:history.back();" class="fv-btn fv-btn-back">Torna indietro</a>';
echo '</div></form></div>';

echo '<div class="fv-sheet">';
echo '<div class="fv-header">';
echo '<h1>Gamberini Giovanni &amp; C. s.a.s.</h1>';
echo '<div class="sub">Autolinee e servizi gran turismo</div>';
echo '<div class="info">';
echo 'WEB: www.gamberinibus.it &nbsp;&bull;&nbsp; E-MAIL: info@gamberinibus.it<br>';
echo 'Sede e autorimessa: Fornace Zarattini - Ravenna, Via F.lli Lumiere 48 &nbsp;&bull;&nbsp; TEL 0544 461675<br>';
echo 'Reg. Imprese n&deg; 3181 - R.E.A. 62077 - Codice ditta 60240 - P.IVA/C.F. 00070730395';
echo '</div></div>';
echo '<div class="fv-doc-title">Ordine di Servizio / Foglio di Viaggio Interno</div>';

$mezzo_txt = !empty($mezzi_noleggio) ? $esc(implode(', ', $mezzi_noleggio)) : '&mdash;';
$serv_txt = !empty($desc_noleggio) ? $esc(implode(' / ', $desc_noleggio)) : 'Noleggio con conducente';

$t = 'table'; $r = 'tr'; $h = 'th'; $d = 'td';
echo "<$t class='fv-table'>";
echo "<$r><$h>DATA SERVIZIO</$h><$d><strong>" . $esc($data_it) . "</strong></$d><$h>CONDUCENTE</$h><$d><strong>" . $esc($autista) . "</strong></$d></$r>";
echo "<$r><$h>AUTOBUS ASSEGNATO</$h><$d>" . $mezzo_txt . "</$d><$h>SERVIZIO</$h><$d>" . $serv_txt . "</$d></$r>";
echo "</$t>";

echo '<div class="fv-section-label">Dettagli Servizio Noleggio</div>';
echo "<$t class='fv-table'>";
echo "<$r><$h>COMMITTENTE</$h><$d colspan='3'>" . $esc($foglio['COMMITTENTE']) . "</$d></$r>";
echo "<$r><$h>REFERENTE E CONTATTO</$h><$d colspan='3'>" . $esc($foglio['REFERENTE_CONTATTO']) . "</$d></$r>";
echo "<$r><$h>CONVOCAZIONE / CARICO</$h><$d colspan='3'>" . $esc($foglio['LUOGO_CONVOCAZIONE']) . "</$d></$r>";
echo "<$r><$h>GIORNO CONVOCAZIONE</$h><$d>" . $esc($data_conv_it) . "</$d><$h>ORA CONVOCAZIONE</$h><$d>" . $esc($ora_conv_it) . "</$d></$r>";
echo "<$r><$h>DESTINAZIONE FINALE</$h><$d colspan='3'>" . $esc($foglio['DESTINAZIONE_FINALE']) . "</$d></$r>";
echo "<$r><$h>TAPPE INTERMEDIE</$h><$d colspan='3'>" . nl2br($esc($foglio['TAPPE_INTERMEDIE'])) . "</$d></$r>";
echo "<$r><$h>PARTENZA PER RIENTRO</$h><$d colspan='3'>" . $esc($foglio['PARTENZA_RIENTRO']) . "</$d></$r>";
echo "<$r><$h>NOTE VIAGGIO</$h><$d colspan='3'>" . nl2br($esc($foglio['NOTE_VIAGGIO'])) . "</$d></$r>";
echo "</$t>";

if (!empty($altri_servizi)) {
    echo '<div class="fv-section-label">Altri Servizi Assegnati nella Giornata (TPL / Officina)</div>';
    echo "<$t class='fv-table'>";
    echo "<$r><$h style='width:12%;'>TIPO</$h><$h style='width:14%;'>MEZZO</$h><$h style='width:10%;'>T.M.</$h><$h style='width:12%;'>LINEA</$h><$h style='width:52%;'>DETTAGLIO / CORSA</$h></$r>";
    foreach ($altri_servizi as $as) {
        $dettaglio_riga = ($as['TIPOLOGIA'] === 'tpl')
            ? $esc($as['PARTENZA']) . ' (' . $esc($as['ORARIO_CORSA']) . ') &rarr; ' . $esc($as['ARRIVO'])
            : $esc($as['SERVIZI_DA_SVOLGERE']);
        echo "<$r><$d>" . $esc(strtoupper($as['TIPOLOGIA'])) . "</$d><$d>" . $esc($as['MACCHINA']) . "</$d><$d>" . $esc($as['TURNO']) . "</$d><$d>" . $esc($as['LINEA']) . "</$d><$d>" . $dettaglio_riga . "</$d></$r>";
    }
    echo "</$t>";
}

echo "<$t class='fv-table'><$r><$h>NOTE GENERALI GIORNATA</$h><$d>" . $esc(implode(' | ', $note_master)) . "</$d></$r></$t>";
echo '<div class="fv-footer"><div class="fv-sign-box"><div class="fv-sign-line"></div><div>Ufficio Movimento / Direzione</div></div><div class="fv-sign-box"><div class="fv-sign-line"></div><div>Firma del Conducente</div></div></div>';
echo '</div></div>';
?>
