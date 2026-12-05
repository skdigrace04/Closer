<?php

// =========================
// 게시판
//   GET  post.php?action=list&space_id=3   공간의 글 목록
//   POST post.php?action=write              글 작성 (space_id, content, image)
//   POST post.php?action=update             글 수정 (post_id, content, image, remove_image)
//   POST post.php?action=delete             글 삭제 (post_id)
// =========================

include __DIR__ . '/auth.php';

const UPLOAD_URL = 'uploads/';           // 화면(index.html) 기준 사진 주소, 저장 폴더 UPLOAD_DIR 는 auth.php
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

// 허용할 이미지 형식 (MIME 타입 => 저장할 확장자)
const ALLOWED_IMAGE_TYPES = [
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/gif'  => 'gif',
    'image/webp' => 'webp'
];

$user_id = require_login();
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'list':
        list_posts($connect, $user_id);
        break;
    case 'write':
        require_post();
        write_post($connect, $user_id);
        break;
    case 'update':
        require_post();
        update_post($connect, $user_id);
        break;
    case 'delete':
        require_post();
        delete_post($connect, $user_id);
        break;
    default:
        fail("invalid_request");
}


// -------------------------
// 글 목록 (최신순)
// -------------------------
function list_posts($connect, $user_id)
{
    $space_id = require_member($connect, $user_id, $_GET['space_id'] ?? 0);

    // 작성 시각은 UNIX 시간으로 보내서
    // 보는 사람의 시간대와 언어에 맞게 JS에서 표시
    $stmt = mysqli_prepare(
        $connect,
        "SELECT posts.id, posts.user_id, users.name, posts.content, posts.image,
                UNIX_TIMESTAMP(posts.created_at) AS created_ts
         FROM posts
         JOIN users ON posts.user_id = users.id
         WHERE posts.space_id = ?
         ORDER BY posts.created_at DESC, posts.id DESC"
    );

    mysqli_stmt_bind_param($stmt, "i", $space_id);
    mysqli_stmt_execute($stmt);
    $result = mysqli_stmt_get_result($stmt);

    $posts = [];

    while ($row = mysqli_fetch_assoc($result)) {
        $posts[] = [
            "id" => (int)$row['id'],
            "author" => $row['name'],
            "content" => $row['content'],
            "image" => $row['image'],
            "created_ts" => (int)$row['created_ts'],
            // 내가 쓴 글인지 (수정/삭제 버튼 표시용)
            "is_mine" => $row['user_id'] === $user_id
        ];
    }

    mysqli_stmt_close($stmt);

    send_json([
        "success" => true,
        "posts" => $posts
    ]);
}


// -------------------------
// 글 작성
// -------------------------
function write_post($connect, $user_id)
{
    $space_id = require_member($connect, $user_id, $_POST['space_id'] ?? 0);
    $content = check_content($_POST['content'] ?? '');

    // 사진 저장
    [$image_path, $image_error] = save_post_image($_FILES['image'] ?? null);

    if ($image_error) {
        fail($image_error);
    }

    $stmt = mysqli_prepare(
        $connect,
        "INSERT INTO posts (space_id, user_id, content, image) VALUES (?, ?, ?, ?)"
    );

    mysqli_stmt_bind_param($stmt, "isss", $space_id, $user_id, $content, $image_path);

    try {
        mysqli_stmt_execute($stmt);
    } catch (Throwable $error) {
        // DB 저장에 실패하면 방금 저장한 사진도 지운다
        delete_post_image($image_path);
        error_log("post write: " . $error->getMessage());
        fail("server_error", 500);
    }

    send_json([
        "success" => true,
        "post_id" => mysqli_insert_id($connect)
    ]);
}


// -------------------------
// 글 수정 (내가 아직 멤버인 공간에 있는 내 글만)
// -------------------------
function update_post($connect, $user_id)
{
    $post_id = (int)($_POST['post_id'] ?? 0);
    $content = check_content($_POST['content'] ?? '');
    $remove_image = ($_POST['remove_image'] ?? '') === '1';

    $old_image = find_my_post($connect, $user_id, $post_id);

    // 새 사진이 있으면 저장
    [$new_image, $image_error] = save_post_image($_FILES['image'] ?? null);

    if ($image_error) {
        fail($image_error);
    }

    // 최종적으로 저장할 사진 결정
    if ($new_image) {
        $image_path = $new_image;      // 새 사진으로 교체
    } elseif ($remove_image) {
        $image_path = null;            // 사진 삭제
    } else {
        $image_path = $old_image;      // 기존 사진 유지
    }

    $stmt = mysqli_prepare(
        $connect,
        "UPDATE posts SET content = ?, image = ? WHERE id = ? AND user_id = ?"
    );

    mysqli_stmt_bind_param($stmt, "ssis", $content, $image_path, $post_id, $user_id);

    try {
        mysqli_stmt_execute($stmt);
    } catch (Throwable $error) {
        delete_post_image($new_image);
        error_log("post update: " . $error->getMessage());
        fail("server_error", 500);
    }

    // 사진이 바뀌었으면 예전 사진 파일 삭제
    if ($old_image && $old_image !== $image_path) {
        delete_post_image($old_image);
    }

    send_json(["success" => true]);
}


// -------------------------
// 글 삭제 (내가 아직 멤버인 공간에 있는 내 글만)
// -------------------------
function delete_post($connect, $user_id)
{
    $post_id = (int)($_POST['post_id'] ?? 0);
    $image = find_my_post($connect, $user_id, $post_id);

    $stmt = mysqli_prepare($connect, "DELETE FROM posts WHERE id = ? AND user_id = ?");
    mysqli_stmt_bind_param($stmt, "is", $post_id, $user_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);

    // 서버에 저장된 사진도 삭제
    delete_post_image($image);

    send_json(["success" => true]);
}


// -------------------------
// 도우미 함수
// -------------------------

// 글 내용 확인 (비었거나 너무 길면 실패)
function check_content($content)
{
    $content = trim($content);

    if ($content === '') {
        fail("content_required");
    }

    // 한글 1000자 = 약 3000바이트 (여유 있게 4000바이트까지 허용)
    if (strlen($content) > 4000) {
        fail("content_too_long");
    }

    return $content;
}

// 내 글인지 확인하고 사진 경로 반환
// (내가 멤버인 공간의 글만 찾을 수 있음)
function find_my_post($connect, $user_id, $post_id)
{
    $stmt = mysqli_prepare(
        $connect,
        "SELECT posts.user_id, posts.image
         FROM posts
         JOIN space_members ON space_members.space_id = posts.space_id AND space_members.user_id = ?
         WHERE posts.id = ?"
    );

    mysqli_stmt_bind_param($stmt, "si", $user_id, $post_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_bind_result($stmt, $writer_id, $image);
    $found = mysqli_stmt_fetch($stmt);
    mysqli_stmt_close($stmt);

    if (!$found) {
        fail("post_not_found", 404);
    }

    // 본인 글만 수정/삭제 가능
    if ($writer_id !== $user_id) {
        fail("post_not_owner", 403);
    }

    return $image;
}

// 업로드된 사진을 서버에 저장
// 반환값: [저장된 경로 또는 null, 오류 코드 또는 null]
function save_post_image($file)
{
    // 사진을 선택하지 않은 경우
    if (!isset($file) || $file['error'] === UPLOAD_ERR_NO_FILE) {
        return [null, null];
    }

    if ($file['error'] === UPLOAD_ERR_INI_SIZE || $file['error'] === UPLOAD_ERR_FORM_SIZE) {
        return [null, "image_too_large"];
    }

    if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
        return [null, "image_upload_failed"];
    }

    if ($file['size'] > MAX_IMAGE_SIZE) {
        return [null, "image_too_large"];
    }

    // 확장자가 아니라 실제 파일 내용으로 이미지인지 확인
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);

    if (!isset(ALLOWED_IMAGE_TYPES[$mime])) {
        return [null, "image_type"];
    }

    // 업로드 폴더가 없으면 생성
    if (!is_dir(UPLOAD_DIR) && !mkdir(UPLOAD_DIR, 0755, true)) {
        return [null, "image_upload_failed"];
    }

    // 파일 이름이 겹치지 않도록 무작위 이름으로 저장
    $file_name = date('Ymd') . '_' . bin2hex(random_bytes(8)) . '.' . ALLOWED_IMAGE_TYPES[$mime];

    if (!move_uploaded_file($file['tmp_name'], UPLOAD_DIR . $file_name)) {
        return [null, "image_upload_failed"];
    }

    return [UPLOAD_URL . $file_name, null];
}

?>
