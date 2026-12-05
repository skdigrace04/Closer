-- =========================================
-- Closer 데이터베이스 전체 구조
-- 빈 MySQL에서 이 파일 하나만 실행하면 DB와 테이블이 모두 만들어짐
--   mysql -u root -p < database.sql
-- =========================================

CREATE DATABASE IF NOT EXISTS closer
    DEFAULT CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE closer;


-- 회원
CREATE TABLE users (
    id VARCHAR(50) NOT NULL,                   -- 아이디
    password VARCHAR(255) NOT NULL,            -- 비밀번호 (password_hash)
    name VARCHAR(50) NOT NULL,
    birth DATE NOT NULL,
    email VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,

    current_space_id INT DEFAULT NULL,         -- 마지막으로 보던 공간

    -- 지내는 도시 (도시 단위 정보만 저장)
    city VARCHAR(100) DEFAULT NULL,            -- 예: 서울특별시
    country VARCHAR(100) DEFAULT NULL,         -- 예: 대한민국
    country_code CHAR(2) DEFAULT NULL,         -- 예: KR (공휴일 조회용)
    place_names TEXT DEFAULT NULL,             -- 언어별 이름 {"ko":{...},"en":{...}}
    latitude DECIMAL(5,2) DEFAULT NULL,        -- 도시 좌표 (날씨 조회용)
    longitude DECIMAL(5,2) DEFAULT NULL,
    timezone VARCHAR(64) DEFAULT NULL,         -- 예: Asia/Seoul

    mood VARCHAR(20) DEFAULT NULL,             -- 오늘 기분 (예: happy, missing)
    mood_at TIMESTAMP NULL DEFAULT NULL,       -- 기분을 고른 시각 (24시간 지나면 표시 안 함)

    last_seen_at TIMESTAMP NULL DEFAULT NULL,  -- 마지막 접속 신호 (온라인 상태 표시용)

    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 함께 쓰는 공간 (커플, 가족 등)
CREATE TABLE spaces (
    id INT NOT NULL AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,                 -- 공간 이름
    invite_code CHAR(6) NOT NULL,              -- 초대코드
    meeting_date DATE DEFAULT NULL,            -- 다음 만남 날짜
    created_by VARCHAR(50) NOT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY invite_code (invite_code),
    FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 공간 멤버 (한 사람이 여러 공간에 참여 가능)
CREATE TABLE space_members (
    space_id INT NOT NULL,
    user_id VARCHAR(50) NOT NULL,
    joined_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    last_read_message_id INT NOT NULL DEFAULT 0,  -- 이 공간 채팅에서 마지막으로 읽은 메시지 (읽음 표시용)

    PRIMARY KEY (space_id, user_id),
    KEY user_id (user_id),
    FOREIGN KEY (space_id) REFERENCES spaces (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 게시글 (공간이 삭제되면 함께 삭제)
CREATE TABLE posts (
    id INT NOT NULL AUTO_INCREMENT,
    space_id INT NOT NULL,
    user_id VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    image VARCHAR(255) DEFAULT NULL,           -- 사진 경로 (uploads/...)
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY user_id (user_id),
    FOREIGN KEY (user_id) REFERENCES users (id),
    FOREIGN KEY (space_id) REFERENCES spaces (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 채팅 메시지 (공간이 삭제되면 함께 삭제)
CREATE TABLE messages (
    id INT NOT NULL AUTO_INCREMENT,
    space_id INT NOT NULL,
    user_id VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY space_message (space_id, id),          -- "이 공간에서 N번 이후 메시지" 조회용
    KEY user_id (user_id),
    FOREIGN KEY (space_id) REFERENCES spaces (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- users ↔ spaces 는 서로를 참조하므로 spaces를 만든 뒤에 연결
ALTER TABLE users
    ADD FOREIGN KEY (current_space_id) REFERENCES spaces (id) ON DELETE SET NULL;
