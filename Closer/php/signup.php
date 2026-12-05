<?php

include __DIR__ . '/dbconn.php';

header('Content-Type: application/json; charset=UTF-8');

// 입력값 받기
$id = $_POST['custom_id'] ?? '';
$pwd = $_POST['custom_pwd'] ?? '';
$name = $_POST['custom_name'] ?? '';
$birth = $_POST['custom_birth'] ?? '';
$email = $_POST['custom_email'] ?? '';

// 필수 입력값 확인
if (
    $id === '' || $pwd === '' ||
    $name === '' || $birth === '' || $email === ''
) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "code" => "signup_fields_required"
    ]);
    exit();
}

// 아이디 중복 확인
$check_stmt = mysqli_prepare(
    $connect,
    "SELECT id FROM users WHERE id = ?"
);

mysqli_stmt_bind_param($check_stmt, "s", $id);
mysqli_stmt_execute($check_stmt);
mysqli_stmt_store_result($check_stmt);

if (mysqli_stmt_num_rows($check_stmt) > 0) {
    http_response_code(409);
    echo json_encode([
        "success" => false,
        "code" => "id_taken"
    ]);
    mysqli_stmt_close($check_stmt);
    mysqli_close($connect);
    exit();
}

mysqli_stmt_close($check_stmt);

// 비밀번호 해시
$hashed_password = password_hash($pwd, PASSWORD_DEFAULT);

// 회원 정보 저장
$stmt = mysqli_prepare(
    $connect,
    "INSERT INTO users (id, password, name, birth, email)
    VALUES (?, ?, ?, ?, ?)"
);

mysqli_stmt_bind_param(
    $stmt,
    "sssss",
    $id,
    $hashed_password,
    $name,
    $birth,
    $email
);

if (mysqli_stmt_execute($stmt)) {
    echo json_encode([
        "success" => true
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "code" => "server_error"
    ]);
}

mysqli_stmt_close($stmt);
mysqli_close($connect);

?>