<?php

session_start();

include __DIR__ . '/dbconn.php';

header('Content-Type: application/json; charset=UTF-8');

$id = $_POST['user_id'] ?? '';
$pwd = $_POST['user_password'] ?? '';

if ($id === '' || $pwd === '') {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "code" => "login_fields_required"
    ]);
    exit();
}

// 아이디 조회
$stmt = mysqli_prepare(
    $connect,
    "SELECT password, name FROM users WHERE id = ?"
);

mysqli_stmt_bind_param($stmt, "s", $id);
mysqli_stmt_execute($stmt);
mysqli_stmt_bind_result($stmt, $hashed_password, $name);

$found = mysqli_stmt_fetch($stmt);
mysqli_stmt_close($stmt);

if ($found && password_verify($pwd, $hashed_password)) {
    session_regenerate_id(true);

    $_SESSION['userid'] = $id;
    $_SESSION['username'] = $name;

    echo json_encode([
        "success" => true
    ]);
} else {
    http_response_code(401);
    echo json_encode([
        "success" => false,
        "code" => "login_failed"
    ]);
}

mysqli_close($connect);

?>