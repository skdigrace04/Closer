<?php

// =========================
// 공간 / 내 도시
//   GET  space.php?action=info(&space_id=3)  내 정보 + 내 공간 목록 + 지금 공간과 멤버
//   POST space.php?action=create             공간 만들기 (space_name)
//   POST space.php?action=join               초대코드로 참여 (invite_code)
//   POST space.php?action=leave              공간 나가기 (space_id)
//   POST space.php?action=meeting            만남 날짜 저장 (space_id, meeting_date)
//   POST space.php?action=location           내 도시 저장 (city, country, country_code, place_names, latitude, longitude, timezone)
//   POST space.php?action=mood               오늘 기분 저장 (mood, 빈 값이면 지우기)
// =========================

include __DIR__ . '/auth.php';

$user_id = require_login();
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'info':
        space_info($connect, $user_id);
        break;
    case 'create':
        require_post();
        create_space($connect, $user_id);
        break;
    case 'join':
        require_post();
        join_space($connect, $user_id);
        break;
    case 'leave':
        require_post();
        leave_space($connect, $user_id);
        break;
    case 'meeting':
        require_post();
        update_meeting($connect, $user_id);
        break;
    case 'location':
        require_post();
        update_location($connect, $user_id);
        break;
    case 'mood':
        require_post();
        update_mood($connect, $user_id);
        break;
    default:
        fail("invalid_request");
}


// -------------------------
// 내 정보 + 내 공간 목록 + 지금 보고 있는 공간과 멤버
//   space_id가 있으면 그 공간으로 이동, 없으면 마지막으로 보던 공간
// -------------------------
function space_info($connect, $user_id)
{
    $requested_id = (int)($_GET['space_id'] ?? 0);

    // 내 정보
    $stmt = mysqli_prepare(
        $connect,
        "SELECT id, name, current_space_id, city, country, country_code, place_names, latitude, longitude, timezone,
                IF(mood_at >= NOW() - INTERVAL 1 DAY, mood, NULL) AS mood
         FROM users WHERE id = ?"
    );

    mysqli_stmt_bind_param($stmt, "s", $user_id);
    mysqli_stmt_execute($stmt);
    $me = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
    mysqli_stmt_close($stmt);

    if (!$me) {
        // 세션은 있는데 회원 정보가 없는 경우
        $_SESSION = [];
        fail("login_required", 401);
    }

    // 내가 참여 중인 공간 목록 (참여한 순서)
    $stmt = mysqli_prepare(
        $connect,
        "SELECT spaces.id, spaces.name,
                (SELECT COUNT(*) FROM space_members c WHERE c.space_id = spaces.id) AS member_count
         FROM space_members
         JOIN spaces ON spaces.id = space_members.space_id
         WHERE space_members.user_id = ?
         ORDER BY space_members.joined_at ASC, spaces.id ASC"
    );

    mysqli_stmt_bind_param($stmt, "s", $user_id);
    mysqli_stmt_execute($stmt);
    $result = mysqli_stmt_get_result($stmt);

    $spaces = [];

    while ($row = mysqli_fetch_assoc($result)) {
        $spaces[] = [
            "id" => (int)$row['id'],
            "name" => $row['name'],
            "member_count" => (int)$row['member_count']
        ];
    }

    mysqli_stmt_close($stmt);

    // 보여줄 공간 고르기: 요청한 공간 → 마지막으로 보던 공간 → 첫 번째 공간
    $my_space_ids = array_column($spaces, 'id');
    $space_id = null;

    if (in_array($requested_id, $my_space_ids, true)) {
        $space_id = $requested_id;
    } elseif (in_array((int)$me['current_space_id'], $my_space_ids, true)) {
        $space_id = (int)$me['current_space_id'];
    } elseif (count($spaces) > 0) {
        $space_id = $spaces[0]['id'];
    }

    if ($space_id !== null && $space_id !== (int)$me['current_space_id']) {
        set_current_space($connect, $user_id, $space_id);
    }

    $space = null;
    $members = [];

    if ($space_id) {
        // 공간 정보
        $stmt = mysqli_prepare(
            $connect,
            "SELECT id, name, invite_code, meeting_date FROM spaces WHERE id = ?"
        );

        mysqli_stmt_bind_param($stmt, "i", $space_id);
        mysqli_stmt_execute($stmt);
        $space = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
        mysqli_stmt_close($stmt);

        $space['id'] = (int)$space['id'];

        // 공간 멤버 (나를 맨 앞에, 나머지는 들어온 순서)
        $stmt = mysqli_prepare(
            $connect,
            "SELECT users.id, users.name, users.city, users.country, users.country_code, users.place_names,
                    users.latitude, users.longitude, users.timezone,
                    IF(users.mood_at >= NOW() - INTERVAL 1 DAY, users.mood, NULL) AS mood
             FROM space_members
             JOIN users ON users.id = space_members.user_id
             WHERE space_members.space_id = ?
             ORDER BY (users.id = ?) DESC, space_members.joined_at ASC"
        );

        mysqli_stmt_bind_param($stmt, "is", $space_id, $user_id);
        mysqli_stmt_execute($stmt);
        $result = mysqli_stmt_get_result($stmt);

        while ($row = mysqli_fetch_assoc($result)) {
            $members[] = format_member($row, $user_id);
        }

        mysqli_stmt_close($stmt);

        $space['member_count'] = count($members);
        $space['max_members'] = MAX_SPACE_MEMBERS;
    }

    send_json([
        "success" => true,
        "me" => format_member($me, $user_id),
        "spaces" => $spaces,
        "max_spaces" => MAX_SPACES_PER_USER,
        "space" => $space,
        "members" => $members
    ]);
}

// DB에서 가져온 멤버 정보를 화면에서 쓰기 좋게 정리
function format_member($row, $user_id)
{
    return [
        "id" => $row['id'],
        "name" => $row['name'],
        "city" => $row['city'],
        "country" => $row['country'],
        "country_code" => $row['country_code'],
        "place_names" => $row['place_names'] ? json_decode($row['place_names'], true) : null,
        "latitude" => $row['latitude'] !== null ? (float)$row['latitude'] : null,
        "longitude" => $row['longitude'] !== null ? (float)$row['longitude'] : null,
        "timezone" => $row['timezone'],
        "mood" => $row['mood'],
        "is_me" => $row['id'] === $user_id
    ];
}


// -------------------------
// 새 공간 만들기 + 초대코드 발급
// -------------------------
function create_space($connect, $user_id)
{
    $space_name = trim($_POST['space_name'] ?? '');

    if ($space_name === '') {
        fail("space_name_required");
    }

    // 한글 30자 = 약 90바이트
    if (strlen($space_name) > 150) {
        fail("space_name_too_long");
    }

    // 참여할 수 있는 공간 수 확인
    if (count_my_spaces($connect, $user_id) >= MAX_SPACES_PER_USER) {
        fail("too_many_spaces", 409, ["max" => MAX_SPACES_PER_USER]);
    }

    mysqli_begin_transaction($connect);

    try {
        // 초대코드가 겹치면 다시 만든다
        $space_id = null;

        for ($try = 0; $try < 5 && !$space_id; $try++) {
            $invite_code = make_invite_code();

            $stmt = mysqli_prepare(
                $connect,
                "INSERT IGNORE INTO spaces (name, invite_code, created_by) VALUES (?, ?, ?)"
            );

            mysqli_stmt_bind_param($stmt, "sss", $space_name, $invite_code, $user_id);
            mysqli_stmt_execute($stmt);

            if (mysqli_stmt_affected_rows($stmt) === 1) {
                $space_id = mysqli_insert_id($connect);
            }

            mysqli_stmt_close($stmt);
        }

        if (!$space_id) {
            throw new Exception("초대코드 생성 실패");
        }

        // 만든 사람을 멤버로 추가
        add_member($connect, $space_id, $user_id);
        set_current_space($connect, $user_id, $space_id);

        mysqli_commit($connect);

    } catch (Throwable $error) {
        mysqli_rollback($connect);
        error_log("space create: " . $error->getMessage());
        fail("server_error", 500);
    }

    send_json([
        "success" => true,
        "space_id" => $space_id,
        "invite_code" => $invite_code
    ]);
}

// 헷갈리는 글자(0, O, 1, I, L)를 뺀 6자리 초대코드
function make_invite_code()
{
    $chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    $code = "";

    for ($i = 0; $i < 6; $i++) {
        $code .= $chars[random_int(0, strlen($chars) - 1)];
    }

    return $code;
}

// 공간에 멤버 추가
// 들어오기 전 메시지는 읽은 것으로 시작 (예전 대화가 모두 '안 읽음'으로 세지지 않도록)
function add_member($connect, $space_id, $user_id)
{
    $stmt = mysqli_prepare(
        $connect,
        "INSERT INTO space_members (space_id, user_id, last_read_message_id)
         SELECT ?, ?, COALESCE(MAX(id), 0) FROM messages WHERE space_id = ?"
    );
    mysqli_stmt_bind_param($stmt, "isi", $space_id, $user_id, $space_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);
}


// -------------------------
// 초대코드로 공간 참여하기
// -------------------------
function join_space($connect, $user_id)
{
    $invite_code = strtoupper(trim($_POST['invite_code'] ?? ''));

    if (!preg_match('/^[A-Z0-9]{6}$/', $invite_code)) {
        fail("invite_code_invalid");
    }

    mysqli_begin_transaction($connect);

    try {
        // 동시에 여러 명이 참여해도 인원이 넘치지 않도록 공간을 잠그고 확인
        $stmt = mysqli_prepare(
            $connect,
            "SELECT id, name FROM spaces WHERE invite_code = ? FOR UPDATE"
        );

        mysqli_stmt_bind_param($stmt, "s", $invite_code);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_bind_result($stmt, $space_id, $space_name);
        $found = mysqli_stmt_fetch($stmt);
        mysqli_stmt_close($stmt);

        if (!$found) {
            mysqli_rollback($connect);
            fail("invite_code_not_found", 404);
        }

        // 이미 참여 중인 공간이면 그 공간으로 이동할 수 있도록 번호를 함께 보냄
        if (is_member($connect, $space_id, $user_id)) {
            mysqli_rollback($connect);
            fail("already_member", 409, ["space_id" => $space_id]);
        }

        // 공간 인원 확인
        $stmt = mysqli_prepare($connect, "SELECT COUNT(*) FROM space_members WHERE space_id = ?");
        mysqli_stmt_bind_param($stmt, "i", $space_id);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_bind_result($stmt, $member_count);
        mysqli_stmt_fetch($stmt);
        mysqli_stmt_close($stmt);

        if ($member_count >= MAX_SPACE_MEMBERS) {
            mysqli_rollback($connect);
            fail("space_full", 409, ["max" => MAX_SPACE_MEMBERS]);
        }

        // 내가 참여할 수 있는 공간 수 확인
        if (count_my_spaces($connect, $user_id) >= MAX_SPACES_PER_USER) {
            mysqli_rollback($connect);
            fail("too_many_spaces", 409, ["max" => MAX_SPACES_PER_USER]);
        }

        add_member($connect, $space_id, $user_id);
        set_current_space($connect, $user_id, $space_id);

        mysqli_commit($connect);

    } catch (Throwable $error) {
        mysqli_rollback($connect);
        error_log("space join: " . $error->getMessage());
        fail("server_error", 500);
    }

    send_json([
        "success" => true,
        "space_id" => $space_id,
        "space_name" => $space_name
    ]);
}


// -------------------------
// 공간 나가기
//   마지막 사람이 나가면 공간과 게시글, 사진까지 모두 삭제
// -------------------------
function leave_space($connect, $user_id)
{
    $space_id = require_member($connect, $user_id, $_POST['space_id'] ?? 0);
    $images_to_delete = [];

    mysqli_begin_transaction($connect);

    try {
        // 멤버에서 빠지기
        $stmt = mysqli_prepare($connect, "DELETE FROM space_members WHERE space_id = ? AND user_id = ?");
        mysqli_stmt_bind_param($stmt, "is", $space_id, $user_id);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);

        // 보고 있던 공간이었다면 초기화 (다음에 다른 공간이 열림)
        $stmt = mysqli_prepare(
            $connect,
            "UPDATE users SET current_space_id = NULL WHERE id = ? AND current_space_id = ?"
        );
        mysqli_stmt_bind_param($stmt, "si", $user_id, $space_id);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);

        // 남은 인원 확인
        $stmt = mysqli_prepare($connect, "SELECT COUNT(*) FROM space_members WHERE space_id = ?");
        mysqli_stmt_bind_param($stmt, "i", $space_id);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_bind_result($stmt, $remaining);
        mysqli_stmt_fetch($stmt);
        mysqli_stmt_close($stmt);

        if ($remaining === 0) {
            // 지울 사진 목록 저장
            $stmt = mysqli_prepare(
                $connect,
                "SELECT image FROM posts WHERE space_id = ? AND image IS NOT NULL"
            );

            mysqli_stmt_bind_param($stmt, "i", $space_id);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_bind_result($stmt, $image);

            while (mysqli_stmt_fetch($stmt)) {
                $images_to_delete[] = $image;
            }

            mysqli_stmt_close($stmt);

            // 공간 삭제 (게시글은 ON DELETE CASCADE로 함께 삭제)
            $stmt = mysqli_prepare($connect, "DELETE FROM spaces WHERE id = ?");
            mysqli_stmt_bind_param($stmt, "i", $space_id);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
        }

        mysqli_commit($connect);

    } catch (Throwable $error) {
        mysqli_rollback($connect);
        error_log("space leave: " . $error->getMessage());
        fail("server_error", 500);
    }

    // DB 처리가 끝난 뒤 사진 파일 삭제
    foreach ($images_to_delete as $image) {
        delete_post_image($image);
    }

    send_json(["success" => true]);
}


// -------------------------
// 다음 만남 날짜 저장 (멤버 누구나 변경 가능, 빈 값이면 삭제)
// -------------------------
function update_meeting($connect, $user_id)
{
    $space_id = require_member($connect, $user_id, $_POST['space_id'] ?? 0);
    $meeting_date = trim($_POST['meeting_date'] ?? '');

    if ($meeting_date === '') {
        $meeting_date = null;
    } else {
        $date = DateTime::createFromFormat('Y-m-d', $meeting_date);

        if (!$date || $date->format('Y-m-d') !== $meeting_date) {
            fail("date_invalid");
        }
    }

    $stmt = mysqli_prepare($connect, "UPDATE spaces SET meeting_date = ? WHERE id = ?");
    mysqli_stmt_bind_param($stmt, "si", $meeting_date, $space_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);

    send_json(["success" => true]);
}


// -------------------------
// 오늘 기분 저장 (24시간 동안 표시)
// -------------------------
function update_mood($connect, $user_id)
{
    $mood = $_POST['mood'] ?? '';

    if ($mood === '') {
        $mood = null;    // 지우기
    } elseif (!in_array($mood, MOODS, true)) {
        fail("invalid_request");
    }

    $stmt = mysqli_prepare(
        $connect,
        "UPDATE users SET mood = ?, mood_at = IF(? IS NULL, NULL, NOW()) WHERE id = ?"
    );

    mysqli_stmt_bind_param($stmt, "sss", $mood, $mood, $user_id);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);

    send_json(["success" => true]);
}


// -------------------------
// 내 도시 저장
//   (도시 검색 또는 '현재 위치로 찾기' 결과)
// -------------------------
function update_location($connect, $user_id)
{
    $city = trim($_POST['city'] ?? '');
    $country = trim($_POST['country'] ?? '');
    $latitude = $_POST['latitude'] ?? '';
    $longitude = $_POST['longitude'] ?? '';
    $timezone = $_POST['timezone'] ?? '';

    // 나라 코드 (예: KR, FR) - 공휴일 조회용, 없거나 형식이 다르면 저장하지 않음
    $country_code = strtoupper(trim($_POST['country_code'] ?? ''));
    if (!preg_match('/^[A-Z]{2}$/', $country_code)) {
        $country_code = null;
    }

    if ($city === '' || strlen($city) > 300 || strlen($country) > 300) {
        fail("location_invalid");
    }

    // 좌표 확인
    if (
        !is_numeric($latitude) || !is_numeric($longitude) ||
        abs((float)$latitude) > 90 || abs((float)$longitude) > 180
    ) {
        fail("location_invalid");
    }

    // 시간대 확인 (PHP가 알고 있는 시간대 이름인지)
    if (!in_array($timezone, DateTimeZone::listIdentifiers(), true)) {
        fail("location_invalid");
    }

    // 언어별 도시 이름: 지원하는 언어 + 올바른 문자열만 남긴다
    $place_names = [];
    $decoded = json_decode($_POST['place_names'] ?? '', true);

    if (is_array($decoded)) {
        foreach (SUPPORTED_LANGUAGES as $lang) {
            $item = $decoded[$lang] ?? null;

            if (
                is_array($item) &&
                is_string($item['city'] ?? null) && $item['city'] !== '' && strlen($item['city']) <= 300 &&
                is_string($item['country'] ?? '') && strlen($item['country'] ?? '') <= 300
            ) {
                $place_names[$lang] = [
                    "city" => $item['city'],
                    "country" => $item['country'] ?? ''
                ];
            }
        }
    }

    $place_names_value = $place_names ? json_encode($place_names, JSON_UNESCAPED_UNICODE) : null;

    // 도시 단위면 충분하므로 소수점 2자리까지만 저장
    $latitude = round((float)$latitude, 2);
    $longitude = round((float)$longitude, 2);

    $stmt = mysqli_prepare(
        $connect,
        "UPDATE users
         SET city = ?, country = ?, country_code = ?, place_names = ?, latitude = ?, longitude = ?, timezone = ?
         WHERE id = ?"
    );

    mysqli_stmt_bind_param(
        $stmt,
        "ssssddss",
        $city,
        $country,
        $country_code,
        $place_names_value,
        $latitude,
        $longitude,
        $timezone,
        $user_id
    );

    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);

    send_json(["success" => true]);
}

?>
