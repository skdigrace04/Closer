<?php

$host_name = "localhost";
$db_user_id = "root";
$db_pwd = "0000";
$db_name = "closer";

$connect = mysqli_connect(
    $host_name,
    $db_user_id,
    $db_pwd,
    $db_name
);

if (!$connect) {
    error_log("Database connection failed: " . mysqli_connect_error());
    http_response_code(500);
    exit("데이터베이스 연결에 실패했습니다.");
}

mysqli_set_charset($connect, "utf8mb4");

?>