<?php

include __DIR__ . '/dbconn.php';

header('Content-Type: application/json; charset=UTF-8');

$id = $_POST['custom_id'] ?? '';

if ($id === '') {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "code" => "id_required"
    ]);
    exit();
}

$stmt = mysqli_prepare(
    $connect,
    "SELECT id FROM users WHERE id = ?"
);

mysqli_stmt_bind_param($stmt, "s", $id);
mysqli_stmt_execute($stmt);
mysqli_stmt_store_result($stmt);

$exists = mysqli_stmt_num_rows($stmt) > 0;

mysqli_stmt_close($stmt);
mysqli_close($connect);

echo json_encode([
    "success" => true,
    "available" => !$exists
]);

?>