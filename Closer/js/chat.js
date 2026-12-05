
// =========================
// 채팅 + 온라인 상태 (Level 4, AJAX 폴링)
//
// 동작 방식
//   1. 메인 화면에 들어오면 startChat()
//   2. 3초마다 chat.php?action=poll 요청 (탭이 안 보이면 15초)
//        - 보낸 적 없는 새 메시지만 받아서 화면에 추가
//        - 같은 요청으로 "나 접속 중" 신호도 저장됨
//        - 멤버 접속 상태, 멤버별로 어디까지 읽었는지, 최신 게시글 번호도 함께 받음
//   3. 채팅 창을 보고 있으면 "여기까지 읽음"을 서버에 저장 (chat.php?action=read)
//   4. 로그아웃하거나 공간이 없으면 stopChat()
//
// 읽음 표시
//   메시지 옆 숫자 = 아직 안 읽은 사람 수 (보낸 사람 제외)
//   내 마지막 메시지를 모두 읽으면 "읽음"
// =========================

const chatButton = document.querySelector("#chat-button");
const chatUnread = document.querySelector("#chat-unread");
const chatPanel = document.querySelector("#chat-panel");
const chatMessagesBox = document.querySelector("#chat-messages");
const chatEmpty = document.querySelector("#chat-empty");
const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const chatSend = document.querySelector("#chat-send");
const chatOnlineCount = document.querySelector("#chat-online-count");

const POLL_VISIBLE = 3000;   // 화면을 보고 있을 때 3초
const POLL_HIDDEN = 15000;   // 다른 탭에 있을 때 15초

let chatSpaceId = null;      // 지금 채팅 중인 공간
let chatTimer = null;
let chatPolling = false;     // 요청이 겹치지 않도록
let chatLoaded = false;      // 첫 폴링을 마쳤는지
let chatMessages = [];       // 받은 메시지 목록
let lastMessageId = 0;       // 마지막으로 받은 메시지 번호
let myLastRead = 0;          // 내가 마지막으로 읽은 메시지 번호 (서버에 저장)
let unreadCount = 0;
let lastPresence = [];       // 마지막으로 받은 접속 상태
let knownPostId = null;      // 마지막으로 확인한 최신 게시글 번호


// -------------------------
// 시작 / 종료
// -------------------------

function startChat() {
    stopChat();

    chatSpaceId = currentSpaceId();
    if (!chatSpaceId) return;

    chatButton.classList.remove("hidden");

    pollChat();
}

function stopChat() {
    clearTimeout(chatTimer);

    chatTimer = null;
    chatSpaceId = null;
    chatLoaded = false;
    chatMessages = [];
    lastMessageId = 0;
    myLastRead = 0;
    unreadCount = 0;
    lastPresence = [];
    knownPostId = null;

    chatMessagesBox.querySelectorAll(".chat-message, .chat-date").forEach(el => el.remove());
    chatEmpty.classList.add("hidden");
    chatOnlineCount.textContent = "";
    updateUnreadBadge();

    closeChat();
    chatButton.classList.add("hidden");
}


// -------------------------
// 폴링 (새 메시지 / 접속 상태 확인)
// -------------------------

async function pollChat() {
    const spaceId = chatSpaceId;
    if (!spaceId || chatPolling) return;

    chatPolling = true;
    clearTimeout(chatTimer);

    try {
        const { ok, data } = await requestJson(
            `./php/chat.php?action=poll&space_id=${spaceId}&after_id=${lastMessageId}`
        );

        // 기다리는 사이에 다른 공간으로 이동했으면 무시
        if (spaceId !== chatSpaceId) return;

        if (ok) {
            // 다른 기기에서 읽은 것도 반영 (서버 값이 더 크면 그걸 사용)
            myLastRead = Math.max(myLastRead, data.my_last_read);

            addMessages(data.messages);
            applyPresence(data.presence);
            checkNewPosts(data.latest_post_id);
            checkMemberChanges(data.presence);
        } else if (data.code === "login_required" || data.code === "not_member") {
            // 로그인이 끊겼거나 공간에서 나가진 경우 → 화면 다시 불러오기
            stopChat();
            loadApp();
            return;
        }

    } catch (error) {
        // 잠깐 인터넷이 끊겨도 다음 폴링에서 다시 시도
        console.error("채팅 확인 오류:", error);

    } finally {
        chatPolling = false;

        if (spaceId === chatSpaceId) {
            chatTimer = setTimeout(pollChat, document.hidden ? POLL_HIDDEN : POLL_VISIBLE);
        }
    }
}

// 다른 탭에 있다가 돌아오면 바로 확인
document.addEventListener("visibilitychange", function() {
    if (!document.hidden && chatSpaceId) {
        pollChat();
        markRead(); // 채팅 창이 열린 채로 돌아왔으면 읽음 처리
    }
});


// -------------------------
// 메시지 표시
// -------------------------

function addMessages(messages) {
    const isFirstLoad = !chatLoaded;
    chatLoaded = true;
    const wasNearBottom = isNearBottom();
    let sentByMe = false;

    messages.forEach(message => {
        // 이미 받은 메시지는 건너뜀 (보내기 응답과 폴링이 겹칠 때)
        if (message.id <= lastMessageId) return;

        chatMessages.push(message);
        lastMessageId = message.id;

        appendMessage(message, chatMessages[chatMessages.length - 2]);

        if (message.is_mine) sentByMe = true;
    });

    chatEmpty.classList.toggle("hidden", chatMessages.length > 0);

    if (isChatOpen()) {
        markRead();

        // 아래쪽을 보고 있었거나 내가 보낸 메시지면 맨 아래로
        if (isFirstLoad || wasNearBottom || sentByMe) scrollToBottom();
    }

    updateUnreadBadge();
    updateReadMarks();
}

// 메시지 한 개를 화면에 추가 (previous: 바로 앞 메시지)
function appendMessage(message, previous) {
    // 날짜가 바뀌면 날짜 구분선
    const day = formatChatDate(message.created_ts);

    if (!previous || formatChatDate(previous.created_ts) !== day) {
        chatMessagesBox.appendChild(createElement("div", "chat-date", day));
    }

    const row = createElement("div", "chat-message");
    if (message.is_mine) row.classList.add("mine");

    // 같은 사람이 연달아 보낸 경우 이름은 한 번만
    const sameAuthor = previous && previous.user_id === message.user_id &&
        formatChatDate(previous.created_ts) === day;

    if (!message.is_mine && !sameAuthor) {
        row.appendChild(createElement("span", "chat-author", message.author));
    }

    // 시간 위에 읽음 표시 (안 읽은 사람 수 / 읽음)
    const meta = createElement("div", "chat-meta");
    message.readElement = createElement("span", "chat-read");
    meta.append(
        message.readElement,
        createElement("time", "chat-time", formatChatTime(message.created_ts))
    );

    const line = createElement("div", "chat-line");
    line.append(createElement("p", "chat-bubble", message.content), meta);

    row.appendChild(line);
    chatMessagesBox.appendChild(row);
}

// 전체 다시 그리기 (언어를 바꿨을 때)
function renderAllMessages() {
    chatMessagesBox.querySelectorAll(".chat-message, .chat-date").forEach(el => el.remove());

    chatMessages.forEach((message, index) => {
        appendMessage(message, chatMessages[index - 1]);
    });

    updateReadMarks();
}

function formatChatTime(timestamp) {
    return new Intl.DateTimeFormat(getLocale(), {
        timeZone: (appState.me && appState.me.timezone) || undefined,
        hour: "2-digit",
        minute: "2-digit"
    }).format(new Date(timestamp * 1000));
}

function formatChatDate(timestamp) {
    return new Intl.DateTimeFormat(getLocale(), {
        timeZone: (appState.me && appState.me.timezone) || undefined,
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "short"
    }).format(new Date(timestamp * 1000));
}

function isNearBottom() {
    const box = chatMessagesBox;
    return box.scrollHeight - box.scrollTop - box.clientHeight < 80;
}

function scrollToBottom() {
    chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
}


// -------------------------
// 읽음 처리 / 읽지 않은 메시지 수 / 읽음 표시
// -------------------------

// 채팅 창을 실제로 보고 있을 때만 "여기까지 읽음" 저장
function markRead() {
    if (!isChatOpen() || document.hidden || !chatSpaceId) return;

    if (lastMessageId > myLastRead) {
        myLastRead = lastMessageId;

        const formData = new FormData();
        formData.append("space_id", chatSpaceId);
        formData.append("message_id", lastMessageId);

        requestJson("./php/chat.php?action=read", formData)
            .catch(error => console.error("읽음 저장 오류:", error));
    }

    updateUnreadBadge();
    updateReadMarks();
}

// 내가 아직 안 읽은 메시지 수 (채팅 버튼 배지)
function updateUnreadBadge() {
    unreadCount = chatMessages.filter(message => !message.is_mine && message.id > myLastRead).length;

    chatUnread.textContent = unreadCount > 99 ? "99+" : unreadCount;
    chatUnread.classList.toggle("hidden", unreadCount === 0);
}

// 메시지마다 안 읽은 사람 수 표시
function updateReadMarks() {
    if (!appState.me) return;

    // 멤버별 마지막으로 읽은 번호 (나는 서버보다 최신일 수 있는 내 값을 사용)
    const readers = lastPresence.map(member => ({
        id: member.id,
        lastRead: member.id === appState.me.id ? myLastRead : member.last_read
    }));

    const names = {};
    appState.members.forEach(member => { names[member.id] = member.name; });

    // 내가 보낸 마지막 메시지 ("읽음"은 여기에만)
    const myLast = [...chatMessages].reverse().find(message => message.is_mine);

    chatMessages.forEach(message => {
        const element = message.readElement;
        if (!element) return;

        // 보낸 사람을 뺀 나머지 중 아직 안 읽은 사람
        const notRead = readers.filter(reader =>
            reader.id !== message.user_id && reader.lastRead < message.id
        );

        element.classList.remove("all-read");
        element.removeAttribute("title");

        if (notRead.length > 0) {
            element.textContent = notRead.length;
            element.title = t("chat.unreadBy", {
                names: notRead.map(reader => names[reader.id] || reader.id).join(", ")
            });
        } else if (message === myLast && readers.length > 1) {
            element.textContent = t("chat.read");
            element.classList.add("all-read");
        } else {
            element.textContent = "";
        }
    });
}


// -------------------------
// 채팅 창 열기 / 닫기
// -------------------------

function isChatOpen() {
    return !chatPanel.classList.contains("hidden");
}

function openChat() {
    chatPanel.classList.remove("hidden");
    chatButton.classList.add("chat-open");

    markRead();
    scrollToBottom();
    resizeChatInput();
    chatInput.focus();
}

function closeChat() {
    chatPanel.classList.add("hidden");
    chatButton.classList.remove("chat-open");
}

chatButton.addEventListener("click", function() {
    isChatOpen() ? closeChat() : openChat();
});

document.querySelector("#chat-close").addEventListener("click", closeChat);

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && isChatOpen()) closeChat();
});

// 채팅 버튼은 메인 화면에서만
document.addEventListener("screenchange", function(event) {
    const onHome = event.detail === "home" && chatSpaceId;

    chatButton.classList.toggle("hidden", !onHome);
    if (!onHome) closeChat();
});


// -------------------------
// 메시지 보내기
// -------------------------

chatForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const content = chatInput.value.trim();
    if (content === "" || !chatSpaceId) return;

    const formData = new FormData();
    formData.append("space_id", chatSpaceId);
    formData.append("content", content);

    chatSend.disabled = true;

    try {
        const { ok, data } = await requestJson("./php/chat.php?action=send", formData);

        if (ok) {
            chatInput.value = "";
            resizeChatInput();

            // 내가 보낸 메시지는 서버에서 이미 '읽음' 처리됨
            myLastRead = Math.max(myLastRead, data.message.id);
            addMessages([data.message]);
        } else {
            alert(errorText(data, "chat.sendFailed"));
        }

    } catch (error) {
        console.error("메시지 전송 오류:", error);
        alert(t("common.serverError"));

    } finally {
        chatSend.disabled = false;
        chatInput.focus();
    }
});

// Enter: 보내기 / Shift+Enter: 줄바꿈
chatInput.addEventListener("keydown", function(event) {
    // 한글 입력 중(조합 중)에 누른 Enter는 무시해야 글자가 두 번 보내지지 않음
    if (event.isComposing || event.keyCode === 229) return;

    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        chatForm.requestSubmit();
    }
});

// 입력창 높이를 내용에 맞게 (최대 4줄 정도, 넘으면 스크롤)
// Shift+Enter 로 줄바꿈
function resizeChatInput() {
    chatInput.style.height = "auto";
    chatInput.style.height = Math.min(chatInput.scrollHeight, 110) + "px";
    chatInput.style.overflowY = chatInput.scrollHeight > 110 ? "auto" : "hidden";
}

chatInput.addEventListener("input", resizeChatInput);


// -------------------------
// 온라인 상태
// -------------------------

function applyPresence(presence) {
    lastPresence = presence;

    // 다른 사람이 기분을 바꿨으면 반영
    let moodChanged = false;

    presence.forEach(p => {
        const member = appState.members.find(m => m.id === p.id);

        if (member && p.mood !== undefined && member.mood !== p.mood) {
            member.mood = p.mood;
            moodChanged = true;
        }
    });

    if (moodChanged) renderMoods();
    updateGlobeLabels();

    presence.forEach(member => {
        document.querySelectorAll(`[data-presence-id="${CSS.escape(member.id)}"]`).forEach(element => {
            if (element.classList.contains("presence-dot")) {
                element.classList.toggle("online", member.online);
            } else {
                element.textContent = getPresenceText(member);
                element.classList.toggle("online", member.online);
            }
        });
    });

    const online = presence.filter(member => member.online).length;
    chatOnlineCount.textContent = t("chat.onlineCount", { online, total: presence.length });

    // presence 안에 멤버별 읽은 위치도 들어 있음
    updateReadMarks();
}

// "접속 중" 또는 "5분 전 접속"
function getPresenceText(member) {
    if (member.online) return t("presence.online");
    if (!member.last_seen_ts) return "";

    return t("presence.lastSeen", { time: formatTimeAgo(member.last_seen_ts) });
}

// 몇 분 전 / 몇 시간 전 / 며칠 전 (언어에 맞게)
function formatTimeAgo(timestamp) {
    const seconds = Math.max(0, Math.floor(Date.now() / 1000 - timestamp));
    const formatter = new Intl.RelativeTimeFormat(getLocale(), { numeric: "auto" });

    if (seconds < 60 * 60) return formatter.format(-Math.max(1, Math.floor(seconds / 60)), "minute");
    if (seconds < 60 * 60 * 24) return formatter.format(-Math.floor(seconds / 3600), "hour");
    return formatter.format(-Math.floor(seconds / 86400), "day");
}


// 누가 들어오거나 나갔으면 멤버 카드 다시 그리기
async function checkMemberChanges(presence) {
    const known = appState.members.map(member => member.id).sort().join(",");
    const now = presence.map(member => member.id).sort().join(",");

    if (known === now) return;

    const spaceId = chatSpaceId;
    const { ok, data } = await requestJson(`./php/space.php?action=info&space_id=${spaceId}`);

    if (!ok || spaceId !== chatSpaceId || !data.space || data.space.id !== spaceId) return;

    appState = data;
    renderMembers();
    updateClocks();
    checkCallTime();
    loadWeather();
    updateGlobe();
    applyPresence(lastPresence);
}


// -------------------------
// 게시판 새 글 자동 반영
// -------------------------

function checkNewPosts(latestPostId) {
    // 처음에는 기준만 저장
    if (knownPostId === null) {
        knownPostId = latestPostId;
        return;
    }

    if (latestPostId === knownPostId) return;

    // 누군가 글을 수정하는 중이면 화면을 바꾸지 않고 다음에 다시 확인
    if (document.querySelector(".post-edit")) return;

    knownPostId = latestPostId;
    loadPosts();
}


// -------------------------
// 언어를 바꾸면 날짜·시간·접속 상태 문구 다시 표시
// (메인 화면 카드가 먼저 다시 그려진 뒤에 적용되도록 잠깐 기다림)
// -------------------------

document.addEventListener("languagechange", function() {
    setTimeout(function() {
        renderAllMessages();
        applyPresence(lastPresence);
    }, 0);
});
