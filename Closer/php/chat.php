<?php

// =========================
// 채팅 + 온라인 상태 (AJAX 폴링)
//   GET  chat.php?action=poll&space_id=3&after_id=120
//        → after_id 이후의 새 메시지 + 멤버 접속 상태 + 최신 게시글 번호
//          (요청할 때마다 "나 접속 중" 신호도 함께 저장)
//          after_id=0 이면 최근 메시지 50개
//          멤버별로 어디까지 읽었는지(last_read), 오늘 기분(mood)도 함께
//   POST chat.php?action=send   메시지 보내기 (space_id, content)
//   POST chat.php?action=read   여기까지 읽음 (space_id, message_id)
// =========================

include __DIR__ . '/auth.php';

const ONLINE_SECONDS = 30;        // 마지막 신호가 30초 안이면 '접속 중'
const RECENT_MESSAGES = 50;       // 처음 열었을 때 보여줄 메시지 수
const MAX_MESSAGE_BYTES = 2000;   // 한글 약 600자

$user_id = require_login();
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'poll':
        poll_chat($connect, $user_id);
        break;
    case 'send':
        require_post();
        send_message($connect, $user_id);
        break;
    case 'read':
        require_post();
        mark_read($connect, $user_id);
        break;
    default:
        fail("invalid_request");
}


// -------------------------
// 새 메시지 / 접속 상태 확인
// -------------------------
function poll_chat($connect, $user_id)
{
    $space_id = require_member($connect, $user_id, $_GET['space_id'] ?? 0);
    $after_id = max(0, (int)($_GET['after_id'] ?? 0));

    // "나 접속 중" 신호
    touch_presence($connect, $user_id);

    // 메시지
    if ($after_id === 0) {
        // 처음 열 때: 최근 50개 (최신 50개를 가져와서 오래된 순으로 뒤집음)
        $stmt = mysqli_prepare(
            $connect,
            message_query("WHERE messages.space_id = ? ORDER BY messages.id DESC LIMIT " . RECENT_MESSAGES)
        );
        mysqli_stmt_bind_param($stmt, "i", $space_id);
    } else {
        // 그 다음부터: 마지막으로 받은 메시지 이후 것만
        $stmt = mysqli_prepare(
            $connect,
            message_query("WHERE messages.space_id = ? AND messages.id > ? ORDER BY messages.id ASC LIMIT 200")
        );
        mysqli_stmt_bind_param($stmt, "ii", $space_id, $after_id);
    }

    mysqli_stmt_execute($stmt);
    $result = mysqli_stmt_get_result($stmt);

    $messages = [];

    while ($row = mysqli_fetch_assoc($result)) {
        $messages[] = format_message($row, $user_id);
    }

    mysqli_stmt_close($stmt);

    if ($after_id === 0) {
        $messages = array_reverse($messages);
    }

    // 멤버 접속 상태 + 어디까지 읽었는지 (접속 중 여부는 DB 시간 기준으로 계산)
    $stmt = mysqli_prepare(
        $connect,
        "SELECT users.id,
                space_members.last_read_message_id AS last_read,
                IF(users.mood_at >= NOW() - INTERVAL 1 DAY, users.mood, NULL) AS mood,
                UNIX_TIMESTAMP(users.last_seen_at) AS last_seen_ts,
                users.last_seen_at >= NOW() - INTERVAL " . ONLINE_SECONDS . " SECOND AS online
         FROM space_members
         JOIN users ON users.id = space_members.user_id
         WHERE space_members.space_id = ?"
    );

    mysqli_stmt_bind_param($stmt, "i", $space_id);
    mysqli_stmt_execute($stmt);
    $result = mysqli_stmt_get_result($stmt);

    $presence = [];
    $my_last_read = 0;

    while ($row = mysqli_fetch_assoc($result)) {
        if ($row['id'] === $user_id) {
            $my_last_read = (int)$row['last_read'];
        }

        $presence[] = [
            "id" => $row['id'],
            "last_read" => (int)$row['last_read'],
            "mood" => $row['mood'],
            "online" => (bool)$row['online'],
            "last_seen_ts" => $row['last_seen_ts'] !== null ? (int)$row['last_seen_ts'] : null
        ];
    }

    mysqli_stmt_close($stmt);

    // 최신 게시글 번호 (달라졌으면 화면에서 게시판을 다시 불러옴)
    $stmt = mysqli_prepare($connect, "SELECT MAX(id) FROM posts WHERE space_id = ?");
    mysqli_stmt_bind_param($stmt, "i", $space_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_bind_result($stmt, $latest_post_id);
    mysqli_stmt_fetch($stmt);
    mysqli_stmt_close($stmt);

    send_json([
        "success" => true,
        "messages" => $messages,
        "presence" => $presence,
        "my_last_read" => $my_last_read,
        "latest_post_id" => $latest_post_id !== null ? (int)$latest_post_id : 0
    ]);
}


// -------------------------
// 메시지 보내기
// -------------------------
function send_message($connect, $user_id)
{
    $space_id = require_member($connect, $user_id, $_POST['space_id'] ?? 0);
    $content = trim($_POST['content'] ?? '');

    if ($content === '') {
        fail("message_required");
    }

    if (strlen($content) > MAX_MESSAGE_BYTES) {
        fail("message_too_long");
    }

    $stmt = mysqli_prepare(
        $connect,
        "INSERT INTO messages (space_id, user_id, content) VALUES (?, ?, ?)"
    );

    mysqli_stmt_bind_param($stmt, "iss", $space_id, $user_id, $content);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);

    $message_id = mysqli_insert_id($connect);

    touch_presence($connect, $user_id);

    // 내가 보낸 메시지는 당연히 읽은 것
    update_last_read($connect, $space_id, $user_id, $message_id);

    // 방금 보낸 메시지를 다른 메시지와 같은 형식으로 돌려줌
    $stmt = mysqli_prepare($connect, message_query("WHERE messages.id = ?"));
    mysqli_stmt_bind_param($stmt, "i", $message_id);
    mysqli_stmt_execute($stmt);
    $row = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
    mysqli_stmt_close($stmt);

    send_json([
        "success" => true,
        "message" => format_message($row, $user_id)
    ]);
}


// -------------------------
// 여기까지 읽음
// -------------------------
function mark_read($connect, $user_id)
{
    $space_id = require_member($connect, $user_id, $_POST['space_id'] ?? 0);
    $message_id = max(0, (int)($_POST['message_id'] ?? 0));

    update_last_read($connect, $space_id, $user_id, $message_id);

    send_json(["success" => true]);
}


// -------------------------
// 도우미 함수
// -------------------------

// 읽은 위치 저장
//   - 뒤로 가지 않도록 GREATEST (더 큰 번호만 저장)
//   - 실제로 있는 메시지 번호를 넘지 않도록 LEAST
function update_last_read($connect, $space_id, $user_id, $message_id)
{
    $stmt = mysqli_prepare(
        $connect,
        "UPDATE space_members
         SET last_read_message_id = GREATEST(
             last_read_message_id,
             LEAST(?, (SELECT COALESCE(MAX(id), 0) FROM messages WHERE space_id = ?))
         )
         WHERE space_id = ? AND user_id = ?"
    );

    mysqli_stmt_bind_param($stmt, "iiis", $message_id, $space_id, $space_id, $user_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);
}

// 마지막 접속 시각 갱신
function touch_presence($connect, $user_id)
{
    $stmt = mysqli_prepare($connect, "UPDATE users SET last_seen_at = NOW() WHERE id = ?");
    mysqli_stmt_bind_param($stmt, "s", $user_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);
}

// 메시지 + 보낸 사람 이름 조회 SQL
function message_query($condition)
{
    return "SELECT messages.id, messages.user_id, users.name, messages.content,
                   UNIX_TIMESTAMP(messages.created_at) AS created_ts
            FROM messages
            JOIN users ON users.id = messages.user_id
            " . $condition;
}

function format_message($row, $user_id)
{
    return [
        "id" => (int)$row['id'],
        "user_id" => $row['user_id'],
        "author" => $row['name'],
        "content" => $row['content'],
        "created_ts" => (int)$row['created_ts'],
        "is_mine" => $row['user_id'] === $user_id
    ];
}

?>
