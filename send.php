<?php
declare(strict_types=1);

/* ============================================================
   Приём формы обратной связи: отправляет письмо на MAIL_TO.
   Нужен хостинг с PHP 8.1+ (расширения mbstring и fileinfo) и работающей функцией mail().
   На GitHub Pages и других «только статика» хостингах не работает:
   там форма автоматически переходит на запасной способ (mailto).
   ============================================================ */

const MAIL_TO   = 'info@mon.by';          // куда приходят сообщения
const MAIL_FROM = 'no-reply@mon.by';      // отправитель: адрес на домене сайта (иначе письма уходят в спам)
const MAX_FILE  = 5 * 1024 * 1024;        // максимальный размер вложения, 5 МБ
const SITE_NAME = 'МонПроект';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(int $code, bool $ok, string $error = ''): never
{
    http_response_code($code);
    echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $error], JSON_UNESCAPED_UNICODE);
    exit;
}

function clean_line(string $s, int $max): string
{
    $s = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s) ?? '';
    return trim(mb_substr($s, 0, $max));
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    reply(405, false, 'Метод не поддерживается.');
}

// Запрос должен прийти с этого же сайта
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $oh = parse_url($origin, PHP_URL_HOST);
    $sh = preg_replace('/:\d+$/', '', (string)($_SERVER['HTTP_HOST'] ?? ''));
    if (!is_string($oh) || strcasecmp($oh, (string)$sh) !== 0) {
        reply(403, false, 'Запрос отклонён.');
    }
}

// Ловушка для ботов: это поле человек не видит
if (trim((string)($_POST['fwebsite'] ?? '')) !== '') {
    reply(200, true);
}

// Не чаще одного сообщения в 20 секунд с одного адреса
$lock = sys_get_temp_dir() . '/monproekt_form_' . md5((string)($_SERVER['REMOTE_ADDR'] ?? 'x'));
if (is_file($lock) && time() - (int)filemtime($lock) < 20) {
    reply(429, false, 'Слишком часто. Попробуйте через минуту.');
}

$name    = clean_line((string)($_POST['fname'] ?? ''), 80);
$contact = clean_line((string)($_POST['fcontact'] ?? ''), 120);
$message = (string)($_POST['fmsg'] ?? '');
$message = trim(mb_substr(str_replace(["\r\n", "\r"], "\n", $message), 0, 1500));
$agree   = isset($_POST['fagree']);

if ($name === '' || $contact === '' || $message === '') {
    reply(422, false, 'Заполните имя, контакт и сообщение.');
}
if (!$agree) {
    reply(422, false, 'Нужно согласие на обработку персональных данных.');
}

// Вложение (необязательно)
$attach = null;
if (isset($_FILES['ffile']) && is_array($_FILES['ffile']) && ($_FILES['ffile']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
    $err = (int)$_FILES['ffile']['error'];
    if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE) {
        reply(413, false, 'Файл слишком большой. Допустимо до 5 МБ.');
    }
    if ($err !== UPLOAD_ERR_OK || !is_uploaded_file((string)$_FILES['ffile']['tmp_name'])) {
        reply(400, false, 'Не удалось загрузить файл. Попробуйте ещё раз.');
    }
    $size = (int)$_FILES['ffile']['size'];
    if ($size <= 0 || $size > MAX_FILE) {
        reply(413, false, 'Файл слишком большой. Допустимо до 5 МБ.');
    }
    $orig = (string)$_FILES['ffile']['name'];
    $ext  = strtolower(pathinfo($orig, PATHINFO_EXTENSION));
    $allowed = [
        'pdf'  => ['application/pdf'],
        'jpg'  => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'png'  => ['image/png'],
        'doc'  => ['application/msword', 'application/x-ole-storage', 'application/CDFV2', 'application/vnd.ms-office'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
        'xls'  => ['application/vnd.ms-excel', 'application/x-ole-storage', 'application/CDFV2', 'application/vnd.ms-office'],
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip'],
    ];
    if (!isset($allowed[$ext])) {
        reply(415, false, 'Этот тип файла не подходит. Допустимы PDF, JPG, PNG, Word и Excel.');
    }
    $fi   = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$fi->file((string)$_FILES['ffile']['tmp_name']);
    if (!in_array($mime, $allowed[$ext], true)) {
        reply(415, false, 'Содержимое файла не соответствует его типу.');
    }
    $data = file_get_contents((string)$_FILES['ffile']['tmp_name']);
    if ($data === false) {
        reply(400, false, 'Не удалось прочитать файл.');
    }
    $safe = preg_replace('/[^A-Za-z0-9._-]+/', '_', pathinfo($orig, PATHINFO_FILENAME)) ?? 'file';
    $safe = trim(substr($safe, 0, 60), '._-');
    $attach = ['name' => ($safe !== '' ? $safe : 'file') . '.' . $ext, 'mime' => $mime, 'data' => $data];
}

// ---------- сборка письма ----------
$nl      = "\r\n";
$subject = '=?UTF-8?B?' . base64_encode('Сообщение с сайта ' . SITE_NAME) . '?=';
$text    = "Имя: $name\nТелефон или e-mail: $contact\n\nСообщение:\n$message\n\n"
         . '(отправлено с сайта, IP ' . ($_SERVER['REMOTE_ADDR'] ?? '-') . ')' . "\n"
         . ($attach ? 'Вложение: ' . $attach['name'] . "\n" : '');

$headers = [
    'From: =?UTF-8?B?' . base64_encode(SITE_NAME) . '?= <' . MAIL_FROM . '>',
    'MIME-Version: 1.0',
];
if (filter_var($contact, FILTER_VALIDATE_EMAIL)) {
    $headers[] = 'Reply-To: ' . $contact;
}

$textPart = 'Content-Type: text/plain; charset=UTF-8' . $nl
          . 'Content-Transfer-Encoding: base64' . $nl . $nl
          . chunk_split(base64_encode($text), 76, $nl);

if ($attach === null) {
    $headers[] = 'Content-Type: text/plain; charset=UTF-8';
    $headers[] = 'Content-Transfer-Encoding: base64';
    $body = chunk_split(base64_encode($text), 76, $nl);
} else {
    $b = 'mp_' . bin2hex(random_bytes(12));
    $headers[] = 'Content-Type: multipart/mixed; boundary="' . $b . '"';
    $body = '--' . $b . $nl . $textPart
          . '--' . $b . $nl
          . 'Content-Type: ' . $attach['mime'] . '; name="' . $attach['name'] . '"' . $nl
          . 'Content-Transfer-Encoding: base64' . $nl
          . 'Content-Disposition: attachment; filename="' . $attach['name'] . '"' . $nl . $nl
          . chunk_split(base64_encode($attach['data']), 76, $nl)
          . '--' . $b . '--' . $nl;
}

$sent = @mail(MAIL_TO, $subject, $body, implode($nl, $headers), '-f' . MAIL_FROM);
if (!$sent) {
    reply(500, false, 'Не удалось отправить сообщение. Напишите нам на ' . MAIL_TO . '.');
}
@touch($lock);
reply(200, true);
