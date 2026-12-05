<?php

session_start();

// 로그아웃하면 바로 '오프라인'으로 표시되도록 마지막 접속 기록 지우기
if (isset($_SESSION['userid'])) {
    include __DIR__ . '/dbconn.php';

    $stmt = mysqli_prepare($connect, "UPDATE users SET last_seen_at = NULL WHERE id = ?");
    mysqli_stmt_bind_param($stmt, "s", $_SESSION['userid']);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);
    mysqli_close($connect);
}

$_SESSION = [];

if (ini_get("session.use_cookies")) {
    $params = session_get_cookie_params();

    setcookie(
        session_name(),
        '',
        time() - 42000,
        $params["path"],
        $params["domain"],
        $params["secure"],
        $params["httponly"]
    );
}

session_destroy();

header('Content-Type: application/json; charset=UTF-8');

echo json_encode([
    "success" => true
]);

?>