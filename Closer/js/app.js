
// =========================
// Closer 메인 기능
//   1. 공통        : 서버 요청, 태그 만들기, 화면 전환
//   2. 메인 화면   : 공간 전환, 멤버 카드, 오늘 기분, 시계, 날씨, 공휴일, 통화 시간, 만남 날짜
//   3. 도시 / 공간 : 내 도시 설정, 공간 만들기·참여하기
//   4. 설정 패널   : 내 정보, 초대코드, 공간 나가기
// (번역은 i18n.js, 게시판은 board.js, 채팅은 chat.js, 지구본은 globe.js, 로그인·회원가입은 script.js)
// =========================


// ##################################################
// 1. 공통
// ##################################################

// =========================
// 공통 기능
// =========================

// 서버에서 받아온 정보
//   me      : 내 정보
//   spaces  : 내가 참여 중인 공간 목록
//   space   : 지금 보고 있는 공간
//   members : 지금 공간의 멤버
let appState = {
    me: null,
    spaces: [],
    max_spaces: 0,
    space: null,
    members: []
};

// 지금 보고 있는 공간 번호 (없으면 null)
function currentSpaceId() {
    return appState.space ? appState.space.id : null;
}


// 서버 요청 공통 함수 (formData가 있으면 POST)
async function requestJson(url, formData) {
    const options = { credentials: "include" };

    if (formData) {
        options.method = "POST";
        options.body = formData;
    }

    const response = await fetch(url, options);
    const data = await response.json();

    return { ok: response.ok && data.success, data };
}


// 태그 만들기 도우미
function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;

    // innerHTML 대신 textContent를 사용해서
    // 사용자가 입력한 내용(글, 이름, 공간 이름)에 HTML 태그가 있어도 실행되지 않도록 함
    if (text !== undefined) element.textContent = text;

    return element;
}


// 화면 전환
const screens = {
    home: document.querySelector("#home-screen"),
    login: document.querySelector("#login-screen"),
    signup: document.querySelector("#signup-screen"),
    location: document.querySelector("#location-screen"),
    space: document.querySelector("#space-screen")
};

function showScreen(name) {
    Object.entries(screens).forEach(([key, screen]) => {
        screen.classList.toggle("hidden", key !== name);
    });

    window.scrollTo(0, 0);

    // 화면이 바뀌었다고 알림 (채팅 버튼은 메인 화면에서만 보이도록 chat.js 에서 사용)
    document.dispatchEvent(new CustomEvent("screenchange", { detail: name }));
}

function showLogin() { showScreen("login"); }
function showSignup() { showScreen("signup"); }
function showHome() { showScreen("home"); }


// ##################################################
// 2. 메인 화면
// ##################################################

// =========================
// 메인 화면 (공간 전환, 멤버 카드, 오늘 기분, 시계, 날씨, 공휴일, 통화 시간, 만남 날짜)
// =========================

const memberList = document.querySelector("#member-list");
const spaceSelect = document.querySelector("#space-select");

// 오늘 기분 (서버 php/auth.php 의 MOODS 와 같은 목록, 문구는 i18n.js 의 mood.키)
const MOODS = {
    happy:   { emoji: "😊" },
    love:    { emoji: "🥰" },
    excited: { emoji: "🤩" },
    calm:    { emoji: "😌" },
    tired:   { emoji: "😴" },
    sad:     { emoji: "😢" },
    angry:   { emoji: "😠" },
    sick:    { emoji: "🤒" },
    hungry:  { emoji: "🍚" },
    cheer:   { emoji: "🙏" },
    missing: { emoji: "🥺" },
    busy:    { emoji: "💼" }
};

// 통화하기 좋은 시간 (현지 시각 기준)
const CALL_START_HOUR = 9;
const CALL_END_HOUR = 22;


// 메인 화면 전체 그리기
function renderHome() {
    renderSpaceSelect();
    renderMembers();
    closeMeetingForm();

    updateClocks();
    updateTimeDiffs();
    checkCallTime();
    updateCountdown();
    loadWeather();
    updateGlobe();   // 3D 지구본 (globe.js)
}


// -------------------------
// 공간 전환
// -------------------------

function renderSpaceSelect() {
    spaceSelect.innerHTML = "";

    appState.spaces.forEach(space => {
        const option = createElement("option", null, space.name);
        option.value = space.id;
        option.selected = space.id === appState.space.id;
        spaceSelect.appendChild(option);
    });

    // 더 참여할 수 있으면 '새 공간' 항목 추가
    if (appState.spaces.length < appState.max_spaces) {
        const option = createElement("option", null, t("space.addOption"));
        option.value = "new";
        spaceSelect.appendChild(option);
    }
}

spaceSelect.addEventListener("change", function() {
    const value = spaceSelect.value;

    // 선택은 원래 공간으로 되돌려 두고 화면만 이동
    spaceSelect.value = String(appState.space.id);

    if (value === "new") {
        openSpaceSetup(true);
    } else {
        clearPosts();
        loadApp(Number(value));
    }
});


// -------------------------
// 시간 계산 도우미
// -------------------------

// 해당 시간대의 현재 시각 (예: 오후 10:30 / 10:30 PM)
function formatTime(timeZone) {
    return new Intl.DateTimeFormat(getLocale(), {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    }).format(new Date());
}

// 해당 시간대의 현재 '시' (0 ~ 23)
function getHour(timeZone) {
    return Number(
        new Intl.DateTimeFormat("en-US", {
            timeZone,
            hour: "numeric",
            hourCycle: "h23"
        }).format(new Date())
    );
}

// 해당 시간대가 UTC보다 몇 분 빠른지 (서울이면 +540)
function getOffsetMinutes(timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        timeZoneName: "longOffset"
    }).formatToParts(new Date());

    const value = parts.find(part => part.type === "timeZoneName").value; // 예: "GMT+09:00"
    const match = value.match(/GMT([+-])(\d{2}):(\d{2})/);

    if (!match) return 0; // "GMT" = UTC+0

    const sign = match[1] === "+" ? 1 : -1;
    return sign * (Number(match[2]) * 60 + Number(match[3]));
}

// 해당 시간대의 오늘 날짜 (예: 2026-11-23)
function getToday(timeZone) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

// 나와의 시차 문구
function getTimeDiffText(member) {
    const me = appState.me;

    if (member.is_me || !member.timezone || !me.timezone) return "";

    const diff = getOffsetMinutes(member.timezone) - getOffsetMinutes(me.timezone);

    if (diff === 0) return t("member.sameTime");

    const h = Math.floor(Math.abs(diff) / 60);
    const m = Math.abs(diff) % 60;
    const time = m ? t("member.hoursMinutes", { h, m }) : t("member.hours", { h });

    return diff > 0 ? t("member.ahead", { time }) : t("member.behind", { time });
}


// -------------------------
// 멤버 카드
// -------------------------

// 현재 언어로 된 도시 이름 (없으면 저장된 이름)
function getPlaceText(member) {
    if (!member.city) return t("member.noCity");

    const names = member.place_names && member.place_names[currentLang];
    const city = names ? names.city : member.city;
    const country = names ? names.country : member.country;

    return country ? `${city}, ${country}` : city;
}

function renderMembers() {
    memberList.innerHTML = "";

    appState.members.forEach((member, index) => {
        memberList.appendChild(createMemberCard(member, index));
    });

    renderMoods();
    loadHolidays();

    // 아직 혼자라면 초대 안내 카드 표시
    if (appState.members.length === 1) {
        memberList.appendChild(createInviteCard());
    }
}

function createMemberCard(member, index) {
    // 카드 색은 4가지를 돌아가며 사용
    const card = createElement("article", `profile tone-${index % 4}`);
    if (member.is_me) card.classList.add("me");

    const avatar = createElement("div", "avatar", member.name.charAt(0));

    // 접속 상태 점 (chat.js 에서 접속 중이면 초록색으로 바꿈)
    const dot = createElement("span", "presence-dot");
    dot.dataset.presenceId = member.id;
    avatar.appendChild(dot);

    const name = createElement("h3", null, member.name);
    if (member.is_me) name.appendChild(createElement("span", "me-badge", t("member.meBadge")));

    // 접속 상태 문구 (예: 접속 중 / 5분 전 접속)
    const presence = createElement("span", "presence-text");
    presence.dataset.presenceId = member.id;

    // 오늘 기분 (내 카드는 눌러서 고를 수 있는 버튼)
    const mood = createElement(member.is_me ? "button" : "span", "mood");
    mood.dataset.moodId = member.id;

    if (member.is_me) {
        mood.type = "button";
        mood.classList.add("mood-button");
        mood.addEventListener("click", () => openMoodPicker(mood));
    }

    const city = createElement("p", "city", getPlaceText(member));

    const time = createElement("strong", "local-time", "--:--");
    if (member.timezone) time.dataset.timezone = member.timezone;

    const diff = createElement("span", "time-diff", getTimeDiffText(member));
    diff.dataset.memberId = member.id;

    card.append(avatar, name, presence, mood, city, time, diff);

    // 다가오는 공휴일 (나라 코드가 있을 때만, 내용은 loadHolidays 가 채움)
    if (member.country_code) {
        const holiday = createElement("p", "holiday hidden");
        holiday.dataset.holidayId = member.id;
        card.appendChild(holiday);
    }

    // 날씨 (도시가 설정된 경우만)
    if (member.latitude !== null && member.longitude !== null) {
        const weather = createElement("div", "weather-info");
        weather.dataset.weatherKey = `${member.latitude},${member.longitude}`;

        weather.append(
            createElement("div", "weather-icon", "⏳"),
            createElement("strong", "weather-temperature", "--°C"),
            createElement("span", "weather-description", t("weather.loading"))
        );

        card.appendChild(weather);
    }

    return card;
}

// 카드의 기분 표시 채우기 (기분이 바뀌면 다시 호출)
function renderMoods() {
    document.querySelectorAll("[data-mood-id]").forEach(element => {
        const member = appState.members.find(m => m.id === element.dataset.moodId);
        const mood = member && member.mood && MOODS[member.mood];

        if (mood) {
            element.textContent = `${mood.emoji} ${t("mood." + member.mood)}`;
        } else {
            // 내 카드: 고르라는 버튼 / 다른 사람: 빈칸 (자리는 유지)
            element.textContent = member && member.is_me ? t("mood.set") : "\u00A0";
        }

        element.classList.toggle("empty", !mood);
    });
}


// -------------------------
// 오늘 기분 고르기
// -------------------------

const moodPicker = document.querySelector("#mood-picker");
const moodOptions = document.querySelector("#mood-options");

// 기분 버튼 만들기 (언어가 바뀌면 다시 만듦)
function renderMoodOptions() {
    moodOptions.innerHTML = "";

    Object.entries(MOODS).forEach(([key, mood]) => {
        const button = createElement("button", "mood-option");
        button.type = "button";
        button.append(createElement("span", "mood-emoji", mood.emoji), createElement("span", null, t("mood." + key)));
        button.addEventListener("click", () => saveMood(key));
        moodOptions.appendChild(button);
    });
}

renderMoodOptions();
document.addEventListener("languagechange", renderMoodOptions);

function openMoodPicker(anchor) {
    const rect = anchor.getBoundingClientRect();

    moodPicker.classList.remove("hidden");

    // 버튼 바로 아래에, 화면 밖으로 나가지 않게
    const width = moodPicker.offsetWidth;
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));

    moodPicker.style.left = `${left + window.scrollX}px`;
    moodPicker.style.top = `${rect.bottom + window.scrollY + 8}px`;

    moodPicker.querySelector("button").focus();
}

function closeMoodPicker() {
    moodPicker.classList.add("hidden");
}

// 바깥을 누르거나 Esc 를 누르면 닫기
document.addEventListener("click", function(event) {
    if (moodPicker.classList.contains("hidden")) return;
    if (moodPicker.contains(event.target) || event.target.closest(".mood-button")) return;
    closeMoodPicker();
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") closeMoodPicker();
});

document.querySelector("#mood-clear").addEventListener("click", () => saveMood(""));

async function saveMood(mood) {
    const formData = new FormData();
    formData.append("mood", mood);

    try {
        const { ok, data } = await requestJson("./php/space.php?action=mood", formData);

        if (!ok) {
            alert(errorText(data, "mood.saveFailed"));
            return;
        }

        // 내 정보 바로 반영 (다른 사람 화면에는 채팅 폴링으로 몇 초 안에 반영)
        appState.me.mood = mood || null;
        const meInSpace = appState.members.find(m => m.is_me);
        if (meInSpace) meInSpace.mood = mood || null;

        closeMoodPicker();
        renderMoods();
        updateGlobeLabels();

    } catch (error) {
        console.error("기분 저장 오류:", error);
        alert(t("common.serverError"));
    }
}

function createInviteCard() {
    const card = createElement("article", "profile invite-card");

    card.append(
        createElement("div", "avatar", "+"),
        createElement("h3", null, t("member.inviteTitle")),
        createElement("p", "city", t("member.inviteDesc")),
        createElement("strong", "invite-card-code", appState.space.invite_code)
    );

    return card;
}


// -------------------------
// 실시간 시계
// -------------------------

function updateClocks() {
    document.querySelectorAll(".local-time[data-timezone]").forEach(element => {
        element.textContent = formatTime(element.dataset.timezone);
    });
}

// 서머타임 때문에 시차가 바뀔 수 있어서 주기적으로 다시 계산
function updateTimeDiffs() {
    document.querySelectorAll(".time-diff[data-member-id]").forEach(element => {
        const member = appState.members.find(m => m.id === element.dataset.memberId);
        if (member) element.textContent = getTimeDiffText(member);
    });
}

setInterval(updateClocks, 1000);


// -------------------------
// 날씨 (Open-Meteo)
// -------------------------

const WEATHER_CACHE_TIME = 30 * 60 * 1000; // 30분
const weatherCache = {}; // "위도,경도" → { temperature, code, time }

// 날씨 코드 → [아이콘, 번역 키]
function getWeatherInfo(code) {
    if (code === 0) {
        return ["☀️", "weather.clear"];
    } else if (code <= 3) {
        return ["🌤️", "weather.partly"];
    } else if (code <= 48) {
        return ["☁️", "weather.cloudy"];
    } else if (code <= 67) {
        return ["🌧️", "weather.rain"];
    } else if (code <= 77) {
        return ["❄️", "weather.snow"];
    } else if (code <= 82) {
        return ["🌦️", "weather.showers"];
    } else if (code <= 86) {
        return ["🌨️", "weather.snowShowers"];
    } else if (code >= 95) {
        return ["⛈️", "weather.thunder"];
    }

    return ["🌡️", "weather.unknown"];
}

function showWeather(box, weather) {
    const [icon, key] = getWeatherInfo(weather.code);

    box.querySelector(".weather-icon").textContent = icon;
    box.querySelector(".weather-temperature").textContent = `${weather.temperature}°C`;
    box.querySelector(".weather-description").textContent = t(key);
}

async function loadWeather() {
    const boxes = [...document.querySelectorAll(".weather-info[data-weather-key]")];

    // 같은 도시에 사는 멤버가 여러 명이어도 한 번만 요청
    const keys = [...new Set(boxes.map(box => box.dataset.weatherKey))];

    for (const key of keys) {
        const targets = boxes.filter(box => box.dataset.weatherKey === key);
        const cached = weatherCache[key];

        // 30분 안에 받아온 날씨가 있으면 그대로 사용
        if (cached && Date.now() - cached.time < WEATHER_CACHE_TIME) {
            targets.forEach(box => showWeather(box, cached));
            continue;
        }

        const [latitude, longitude] = key.split(",");
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&timezone=auto`;

        try {
            const response = await fetch(url);
            const data = await response.json();

            const weather = {
                temperature: Math.round(data.current.temperature_2m),
                code: data.current.weather_code,
                time: Date.now()
            };

            weatherCache[key] = weather;
            targets.forEach(box => showWeather(box, weather));

        } catch (error) {
            console.error("날씨 정보를 가져오지 못했습니다.", error);

            targets.forEach(box => {
                box.querySelector(".weather-description").textContent = t("weather.failed");
            });
        }
    }
}

// 30분마다 날씨 갱신
setInterval(() => {
    if (appState.space) loadWeather();
}, WEATHER_CACHE_TIME);


// -------------------------
// 다가오는 공휴일 (Nager.Date API, 키 없이 무료)
//   멤버 나라별로 다음 공휴일을 카드에 표시
//   예: 🎉 크리스마스
//       D-31          (한국어/영어 같은 형식, 날짜는 마우스를 올리면 보임)
// -------------------------

const HOLIDAY_CACHE_TIME = 12 * 60 * 60 * 1000; // 12시간
const holidayCache = {};                        // { KR: { list, time } }

async function getHolidays(countryCode) {
    const cached = holidayCache[countryCode];

    if (cached && Date.now() - cached.time < HOLIDAY_CACHE_TIME) {
        return cached.list;
    }

    // 같은 나라를 동시에 여러 번 요청하지 않도록 요청 자체를 저장
    if (cached && cached.request) return cached.request;

    const request = fetch(`https://date.nager.at/api/v3/NextPublicHolidays/${countryCode}`)
        .then(response => {
            // 지원하지 않는 나라는 204 (내용 없음)
            if (!response.ok || response.status === 204) return [];
            return response.json();
        })
        .then(list => {
            // 나라 전체 공휴일만 (일부 지역만 쉬는 날 제외)
            const holidays = list.filter(holiday => holiday.global);
            holidayCache[countryCode] = { list: holidays, time: Date.now() };
            return holidays;
        })
        .catch(error => {
            console.warn("공휴일 정보를 가져오지 못했습니다.", error);
            delete holidayCache[countryCode];
            return [];
        });

    holidayCache[countryCode] = { request, time: 0 };
    return request;
}

// 공휴일 이름: 한국어 화면이면 한국 공휴일은 한국어 이름, 나머지는 영어 이름
function getHolidayName(holiday) {
    if (currentLang === "ko" && holiday.countryCode === "KR") return holiday.localName;
    return holiday.name;
}

async function loadHolidays() {
    const elements = [...document.querySelectorAll("[data-holiday-id]")];

    for (const element of elements) {
        const member = appState.members.find(m => m.id === element.dataset.holidayId);
        if (!member || !member.country_code) continue;

        const holidays = await getHolidays(member.country_code);

        // 그 사람이 사는 곳의 오늘 기준으로 다음 공휴일
        const today = getToday(member.timezone);
        const next = holidays.find(holiday => holiday.date >= today);

        if (!next) {
            element.classList.add("hidden");
            continue;
        }

        const days = Math.round((Date.parse(next.date) - Date.parse(today)) / (1000 * 60 * 60 * 24));
        const name = getHolidayName(next);

        const date = new Intl.DateTimeFormat(getLocale(), {
            timeZone: "UTC",
            month: "long",
            day: "numeric"
        }).format(new Date(next.date));

        // 첫 줄: 공휴일 이름 / 둘째 줄: D-31 (오늘이면 D-DAY)
        element.textContent = "";
        element.append(
            createElement("span", "holiday-name", `🎉 ${name}`),
            createElement("span", "holiday-days", days === 0 ? "D-DAY" : `D-${days}`)
        );

        element.title = `${date} · ${next.localName} (${next.name})`;
        element.classList.toggle("today", days === 0);
        element.classList.remove("hidden");
    }
}

// 날짜가 바뀌면 D-day 다시 계산 (1시간마다)
setInterval(() => {
    if (appState.space) loadHolidays();
}, 60 * 60 * 1000);


// -------------------------
// 통화 가능 시간
// -------------------------

function checkCallTime() {
    const title = document.querySelector("#call-status-title");
    const description = document.querySelector("#call-status-description");

    const members = appState.members.filter(member => member.timezone);

    if (members.length < 2) {
        title.textContent = t("call.inviteTitle");
        description.textContent = t("call.inviteDesc");
        return;
    }

    // 너무 늦거나 이른 시간인 멤버
    const sleepy = members.filter(member => {
        const hour = getHour(member.timezone);
        return hour < CALL_START_HOUR || hour >= CALL_END_HOUR;
    });

    if (sleepy.length === 0) {
        title.textContent = t("call.goodTitle");
        description.textContent = members.length === 2 ? t("call.goodTwo") : t("call.goodAll");
    } else {
        const names = sleepy.map(member =>
            member.is_me ? t("call.me") : t("call.member", { name: member.name })
        );

        title.textContent = t("call.badTitle");
        description.textContent = t("call.bad", {
            names: names.join(", "),
            ok: members.length - sleepy.length,
            total: members.length
        });
    }
}

setInterval(() => {
    if (!appState.space) return;

    checkCallTime();
    updateTimeDiffs();
    updateCountdown();
}, 60 * 1000);


// -------------------------
// 다음 만남 카운트다운
// -------------------------

const meetingEditButton = document.querySelector("#meeting-edit-button");
const meetingForm = document.querySelector("#meeting-form");
const meetingDateInput = document.querySelector("#meeting-date-input");

function updateCountdown() {
    const countdown = document.querySelector("#countdown-days");
    const dateText = document.querySelector("#meeting-date");
    const message = document.querySelector("#meeting-message");

    const meetingDate = appState.space.meeting_date; // "2026-12-21" 또는 null

    if (!meetingDate) {
        countdown.textContent = "D - ?";
        dateText.textContent = t("meeting.noDate");
        message.textContent = t("meeting.noDateMessage");
        meetingEditButton.textContent = t("meeting.set");
        return;
    }

    // 내 시간대 기준 오늘과 만남 날짜의 차이 (둘 다 UTC 자정으로 계산)
    const today = getToday(appState.me.timezone);
    const days = Math.round((Date.parse(meetingDate) - Date.parse(today)) / (1000 * 60 * 60 * 24));

    dateText.textContent = new Intl.DateTimeFormat(getLocale(), {
        timeZone: "UTC",
        year: "numeric",
        month: "long",
        day: "numeric"
    }).format(new Date(meetingDate));

    if (days > 0) {
        countdown.textContent = `D - ${days}`;
        message.textContent = t("meeting.counting");
    } else if (days === 0) {
        countdown.textContent = "D-DAY";
        message.textContent = t("meeting.today");
    } else {
        countdown.textContent = t("meeting.met");
        message.textContent = t("meeting.past");
    }

    meetingEditButton.textContent = t("meeting.change");
}

// 날짜 저장 (빈 값이면 삭제)
async function saveMeetingDate(value) {
    const formData = new FormData();
    formData.append("space_id", currentSpaceId());
    formData.append("meeting_date", value);

    try {
        const { ok, data } = await requestJson("./php/space.php?action=meeting", formData);

        if (ok) {
            appState.space.meeting_date = value || null;
            closeMeetingForm();
            updateCountdown();
        } else {
            alert(errorText(data, "meeting.saveFailed"));
        }

    } catch (error) {
        console.error("만남 날짜 저장 오류:", error);
        alert(t("common.serverError"));
    }
}

function closeMeetingForm() {
    meetingForm.classList.add("hidden");
    meetingEditButton.classList.remove("hidden");
}

meetingEditButton.addEventListener("click", function() {
    meetingDateInput.value = appState.space.meeting_date || "";
    meetingForm.classList.remove("hidden");
    meetingEditButton.classList.add("hidden");
});

meetingForm.addEventListener("submit", function(event) {
    event.preventDefault();

    if (!meetingDateInput.value) {
        alert(t("meeting.selectDate"));
        return;
    }

    saveMeetingDate(meetingDateInput.value);
});

document.querySelector("#meeting-clear").addEventListener("click", function() {
    if (confirm(t("meeting.confirmClear"))) saveMeetingDate("");
});

document.querySelector("#meeting-cancel").addEventListener("click", closeMeetingForm);


// ##################################################
// 3. 도시 / 공간
// ##################################################

// =========================
// 내 도시 설정 / 공간 만들기·참여하기
// =========================

const citySearchForm = document.querySelector("#city-search-form");
const citySearchInput = document.querySelector("#city-search-input");
const cityResults = document.querySelector("#city-results");
const cityMessage = document.querySelector("#city-message");
const locationCancel = document.querySelector("#location-cancel");
const gpsButton = document.querySelector("#use-gps");


// 도시 설정 화면 열기 (canCancel: 이미 도시가 있어서 취소하고 돌아갈 수 있는지)
function openLocationSetup(canCancel) {
    citySearchForm.reset();
    cityResults.innerHTML = "";
    cityMessage.textContent = "";

    locationCancel.classList.toggle("hidden", !canCancel);

    showScreen("location");
    citySearchInput.focus();
}

// 취소하면 원래 보던 화면으로
locationCancel.addEventListener("click", () => loadApp(currentSpaceId()));


// 검색 결과 / 현재 위치 결과 한 줄 만들기
function createCityItem(place, onSelect) {
    const item = document.createElement("li");
    const button = createElement("button", "city-item");
    button.type = "button";

    button.append(
        createElement("strong", null, place.city),
        createElement("span", null, place.region),
        createElement("small", null, place.timezone)
    );

    button.addEventListener("click", onSelect);

    item.appendChild(button);
    return item;
}


// -------------------------
// 1. 도시 검색 (Open-Meteo Geocoding API)
// -------------------------

citySearchForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const keyword = citySearchInput.value.trim();
    if (keyword === "") return;

    cityResults.innerHTML = "";
    cityMessage.textContent = t("location.searching");

    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(keyword)}&count=6&language=${currentLang}&format=json`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        // 시간대 정보가 있는 결과만 사용
        const results = (data.results || []).filter(city => city.timezone);

        if (results.length === 0) {
            cityMessage.textContent = t("location.noResults");
            return;
        }

        cityMessage.textContent = t("location.choose");

        results.forEach(city => {
            const place = {
                city: city.name,
                region: [city.admin1, city.country].filter(Boolean).join(", "),
                timezone: city.timezone
            };

            cityResults.appendChild(createCityItem(place, () => selectSearchedCity(city)));
        });

    } catch (error) {
        console.error("도시 검색 오류:", error);
        cityMessage.textContent = t("location.searchFailed");
    }
});

// 검색한 도시 저장 (다른 언어 이름도 같이 가져와서 저장)
async function selectSearchedCity(city) {
    const placeNames = {};

    for (const lang of Object.keys(LANGUAGES)) {
        if (lang === currentLang) {
            placeNames[lang] = { city: city.name, country: city.country || "" };
            continue;
        }

        try {
            const response = await fetch(`https://geocoding-api.open-meteo.com/v1/get?id=${city.id}&language=${lang}`);
            const data = await response.json();

            if (data.name) {
                placeNames[lang] = { city: data.name, country: data.country || "" };
            }
        } catch (error) {
            // 다른 언어 이름을 못 가져와도 저장은 진행
            console.warn(`${lang} 도시 이름을 가져오지 못했습니다.`, error);
        }
    }

    saveLocation({
        city: city.name,
        country: city.country || "",
        countryCode: city.country_code || "",
        latitude: city.latitude,
        longitude: city.longitude,
        timezone: city.timezone,
        placeNames
    });
}


// -------------------------
// 2. 현재 위치로 찾기 (GPS → 가장 가까운 도시)
//    위치는 도시를 찾는 데 한 번만 쓰고, 소수점 2자리(약 1km)로 줄여서 사용
// -------------------------

gpsButton.addEventListener("click", function() {
    cityResults.innerHTML = "";

    if (!navigator.geolocation) {
        cityMessage.textContent = t("location.gpsUnsupported");
        return;
    }

    // 브라우저는 HTTPS(또는 localhost)에서만 위치를 알려줌
    if (!window.isSecureContext) {
        cityMessage.textContent = t("location.gpsInsecure");
        return;
    }

    cityMessage.textContent = t("location.locating");
    gpsButton.disabled = true;

    navigator.geolocation.getCurrentPosition(
        position => {
            findCityFromPosition(position.coords.latitude, position.coords.longitude);
        },
        error => {
            gpsButton.disabled = false;
            cityMessage.textContent = error.code === error.PERMISSION_DENIED
                ? t("location.gpsDenied")
                : t("location.gpsFailed");
        },
        {
            enableHighAccuracy: false, // 도시만 알면 되므로 정확도는 낮아도 됨
            timeout: 10000,
            maximumAge: 10 * 60 * 1000
        }
    );
});

async function findCityFromPosition(rawLatitude, rawLongitude) {
    const latitude = Math.round(rawLatitude * 100) / 100;
    const longitude = Math.round(rawLongitude * 100) / 100;

    try {
        // 언어별 도시 이름 (BigDataCloud) + 시간대 (Open-Meteo)
        const langs = Object.keys(LANGUAGES);

        const [placeResults, weatherData] = await Promise.all([
            Promise.all(langs.map(lang =>
                fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=${lang}`)
                    .then(response => response.json())
                    .catch(() => null)
            )),
            fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&timezone=auto&current=temperature_2m`)
                .then(response => response.json())
        ]);

        const placeNames = {};

        langs.forEach((lang, index) => {
            const place = placeResults[index];
            const city = place && (place.city || place.locality || place.principalSubdivision);

            if (city) {
                placeNames[lang] = { city, country: place.countryName || "" };
            }
        });

        const current = placeNames[currentLang] || Object.values(placeNames)[0];
        const timezone = weatherData.timezone;

        if (!current || !timezone || timezone === "GMT") {
            throw new Error("도시 또는 시간대를 찾지 못함");
        }

        const placeWithCode = placeResults.find(place => place && place.countryCode);

        const location = {
            city: current.city,
            country: current.country,
            countryCode: placeWithCode ? placeWithCode.countryCode : "",
            latitude,
            longitude,
            timezone,
            placeNames
        };

        // 바로 저장하지 않고 맞는지 확인받기
        cityMessage.textContent = t("location.confirm");
        cityResults.appendChild(createCityItem(
            { city: current.city, region: current.country, timezone },
            () => saveLocation(location)
        ));

    } catch (error) {
        console.error("현재 위치 도시 찾기 오류:", error);
        cityMessage.textContent = t("location.gpsFailed");

    } finally {
        gpsButton.disabled = false;
    }
}


// -------------------------
// 선택한 도시 저장
// -------------------------

async function saveLocation(location) {
    const formData = new FormData();
    formData.append("city", location.city);
    formData.append("country", location.country);
    formData.append("country_code", location.countryCode || "");
    formData.append("latitude", location.latitude);
    formData.append("longitude", location.longitude);
    formData.append("timezone", location.timezone);
    formData.append("place_names", JSON.stringify(location.placeNames));

    try {
        const { ok, data } = await requestJson("./php/space.php?action=location", formData);

        if (ok) {
            loadApp(currentSpaceId());
        } else {
            alert(errorText(data, "location.saveFailed"));
        }

    } catch (error) {
        console.error("도시 저장 오류:", error);
        alert(t("common.serverError"));
    }
}


// -------------------------
// 공간 만들기 / 참여하기
// -------------------------

const spaceCreateForm = document.querySelector("#space-create-form");
const spaceJoinForm = document.querySelector("#space-join-form");
const inviteCodeInput = spaceJoinForm.querySelector(".code-input");
const spaceBack = document.querySelector("#space-back");

// 공간 화면 열기 (canGoBack: 이미 다른 공간이 있어서 돌아갈 수 있는지)
function openSpaceSetup(canGoBack) {
    spaceCreateForm.reset();
    spaceJoinForm.reset();

    spaceBack.classList.toggle("hidden", !canGoBack);

    showScreen("space");
}

spaceBack.addEventListener("click", () => loadApp(currentSpaceId()));

// 초대코드는 대문자로 입력
inviteCodeInput.addEventListener("input", function() {
    inviteCodeInput.value = inviteCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
});

// 공간 만들기
spaceCreateForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const spaceName = spaceCreateForm.space_name.value.trim();

    if (spaceName === "") {
        alert(t("spaceSetup.nameRequired"));
        return;
    }

    const formData = new FormData();
    formData.append("space_name", spaceName);

    try {
        const { ok, data } = await requestJson("./php/space.php?action=create", formData);

        if (ok) {
            alert(t("spaceSetup.created", { code: data.invite_code }));
            clearPosts();
            loadApp(data.space_id);
        } else {
            alert(errorText(data, "spaceSetup.createFailed"));
        }

    } catch (error) {
        console.error("공간 만들기 오류:", error);
        alert(t("common.serverError"));
    }
});

// 초대코드로 참여하기
spaceJoinForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const code = inviteCodeInput.value.trim();

    if (!/^[A-Z0-9]{6}$/.test(code)) {
        alert(t("spaceSetup.codeInvalid"));
        return;
    }

    const formData = new FormData();
    formData.append("invite_code", code);

    try {
        const { ok, data } = await requestJson("./php/space.php?action=join", formData);

        if (ok) {
            alert(t("spaceSetup.joined", { name: data.space_name }));
            clearPosts();
            loadApp(data.space_id);
        } else {
            alert(errorText(data, "spaceSetup.joinFailed"));

            // 이미 참여 중인 공간이면 그 공간으로 이동
            if (data.code === "already_member") loadApp(data.space_id);
        }

    } catch (error) {
        console.error("공간 참여 오류:", error);
        alert(t("common.serverError"));
    }
});

// 공간 화면에서 도시 다시 설정
document.querySelector("#space-change-location").addEventListener("click", function() {
    openLocationSetup(true);
});


// ##################################################
// 4. 설정 패널
// ##################################################

// =========================
// 설정 패널 (내 정보 / 지금 공간 / 로그아웃)
// 로그아웃 처리는 script.js
// =========================

const settingsPanel = document.querySelector("#settings-panel");
const settingsButton = document.querySelector("#settings-button");
const settingsClose = document.querySelector("#settings-close");


// 패널 열기 / 닫기
function openSettings() {
    renderSettings();

    settingsPanel.classList.remove("hidden");
    document.body.classList.add("no-scroll");
    settingsClose.focus();
}

function closeSettings() {
    if (settingsPanel.classList.contains("hidden")) return;

    settingsPanel.classList.add("hidden");
    document.body.classList.remove("no-scroll");
    settingsButton.focus();
}

settingsButton.addEventListener("click", openSettings);
settingsClose.addEventListener("click", closeSettings);

// 바깥(어두운 부분)을 누르거나 Esc 키를 누르면 닫기
settingsPanel.addEventListener("click", function(event) {
    if (event.target === settingsPanel) closeSettings();
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") closeSettings();
});


// 패널 내용 채우기
function renderSettings() {
    const { me, space } = appState;
    if (!me) return;

    // 내 정보
    document.querySelector("#settings-avatar").textContent = me.name.charAt(0);
    document.querySelector("#settings-name").textContent = me.name;
    document.querySelector("#settings-city").textContent = getPlaceText(me);

    // 지금 공간 (공간이 없으면 숨김)
    document.querySelector("#settings-space-section").classList.toggle("hidden", !space);

    if (space) {
        document.querySelector("#settings-space-name").textContent = space.name;
        document.querySelector("#invite-code").textContent = space.invite_code;
        document.querySelector("#space-members-count").textContent =
            t("space.membersCount", { count: space.member_count, max: space.max_members });
    }
}

// 패널이 열린 채로 언어를 바꾸면 다시 채우기
document.addEventListener("languagechange", function() {
    if (!settingsPanel.classList.contains("hidden")) renderSettings();
});


// 초대코드 복사
document.querySelector("#copy-invite-code").addEventListener("click", async function() {
    const code = appState.space.invite_code;

    try {
        await navigator.clipboard.writeText(code);
        alert(t("space.copied", { code }));
    } catch (error) {
        // 클립보드를 쓸 수 없는 환경이면 직접 복사하도록
        prompt(t("space.copyPrompt"), code);
    }
});


// 내 도시 변경
document.querySelector("#change-location").addEventListener("click", function() {
    closeSettings();
    openLocationSetup(true);
});


// 공간 나가기
document.querySelector("#leave-space").addEventListener("click", async function() {
    const isLast = appState.space.member_count === 1;

    const message = isLast
        ? t("space.confirmLeaveLast")
        : t("space.confirmLeave", { name: appState.space.name });

    if (!confirm(message)) return;

    const formData = new FormData();
    formData.append("space_id", currentSpaceId());

    try {
        const { ok, data } = await requestJson("./php/space.php?action=leave", formData);

        if (ok) {
            closeSettings();
            clearPosts();
            loadApp(); // 남은 다른 공간이 있으면 그 공간으로, 없으면 공간 만들기 화면으로
        } else {
            alert(errorText(data, "space.leaveFailed"));
        }

    } catch (error) {
        console.error("공간 나가기 오류:", error);
        alert(t("common.serverError"));
    }
});
