<?php

// 공통 처리 (post.php, space.php, chat.php 에서 include 해서 사용)
//   - DB 연결, JSON 응답
//   - 로그인 / 공간 멤버 확인
//   - 사진 파일 삭제
//
// 응답 형식
//   성공: { "success": true, ... }
//   실패: { "success": false, "code": "login_required" }
//   → 오류 문장은 화면 언어에 맞게 JS(i18n.js)에서 code를 보고 표시

session_start();

include_once __DIR__ . '/dbconn.php';

header('Content-Type: application/json; charset=UTF-8');

const MAX_SPACE_MEMBERS = 8;     // 한 공간의 최대 인원
const MAX_SPACES_PER_USER = 10;  // 한 사람이 참여할 수 있는 최대 공간 수
const SUPPORTED_LANGUAGES = ['ko', 'en'];
// 고를 수 있는 기분 (화면의 이모지와 문구는 js/app.js, js/i18n.js)
const MOODS = ['happy', 'love', 'excited', 'calm', 'tired', 'sad', 'angry', 'sick', 'hungry', 'cheer', 'missing', 'busy'];

const UPLOAD_DIR = __DIR__ . '/../uploads/'; // 게시글 사진 저장 폴더 (프로젝트 맨 위의 uploads)


// JSON 응답을 보내고 종료
function send_json($data, $status = 200)
{
    http_response_code($status);
    echo json_encode($data);
    exit();
}

// 실패 응답 (code + 필요하면 추가 정보)
function fail($code, $status = 400, $extra = [])
{
    send_json(array_merge([
        "success" => false,
        "code" => $code
    ], $extra), $status);
}


// 데이터를 바꾸는 요청은 POST로만 받기
function require_post()
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        fail("invalid_request", 405);
    }
}


// 로그인한 사용자 아이디 반환 (로그인 안 했으면 401)
function require_login()
{
    if (!isset($_SESSION['userid'])) {
        fail("login_required", 401);
    }

    return $_SESSION['userid'];
}


// 이 공간의 멤버인지 확인
function is_member($connect, $space_id, $user_id)
{
    $stmt = mysqli_prepare(
        $connect,
        "SELECT 1 FROM space_members WHERE space_id = ? AND user_id = ?"
    );

    mysqli_stmt_bind_param($stmt, "is", $space_id, $user_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_store_result($stmt);
    $found = mysqli_stmt_num_rows($stmt) > 0;
    mysqli_stmt_close($stmt);

    return $found;
}

// 요청한 공간의 멤버가 아니면 403
function require_member($connect, $user_id, $space_id)
{
    $space_id = (int)$space_id;

    if ($space_id <= 0 || !is_member($connect, $space_id, $user_id)) {
        fail("not_member", 403);
    }

    return $space_id;
}


// 내가 참여 중인 공간 수
function count_my_spaces($connect, $user_id)
{
    $stmt = mysqli_prepare($connect, "SELECT COUNT(*) FROM space_members WHERE user_id = ?");
    mysqli_stmt_bind_param($stmt, "s", $user_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_bind_result($stmt, $count);
    mysqli_stmt_fetch($stmt);
    mysqli_stmt_close($stmt);

    return $count;
}


// 마지막으로 본 공간 저장 (다음 접속 때 이 공간부터 열림)
function set_current_space($connect, $user_id, $space_id)
{
    $stmt = mysqli_prepare($connect, "UPDATE users SET current_space_id = ? WHERE id = ?");
    mysqli_stmt_bind_param($stmt, "is", $space_id, $user_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);
}


// 서버에 저장된 게시글 사진 삭제
function delete_post_image($path)
{
    if (!$path) {
        return;
    }

    // uploads 폴더 안의 파일만 지우도록 파일 이름만 사용
    $file = UPLOAD_DIR . basename($path);

    if (is_file($file)) {
        unlink($file);
    }
}

?>
