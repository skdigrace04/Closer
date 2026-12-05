
// =========================
// 화면 버튼 연결
// (메인 화면·공간·설정은 app.js, 게시판은 board.js, 채팅은 chat.js, 지구본은 globe.js, 번역은 i18n.js)
// =========================

document.querySelector("#go-login-home").addEventListener("click", showLogin);
document.querySelector("#go-signup").addEventListener("click", showSignup);
document.querySelector("#go-login").addEventListener("click", showLogin);

document.querySelectorAll(".back-home").forEach(button => {
    button.addEventListener("click", showLogin);
});


// 아이디 중복 확인

const signupId = document.querySelector("#signup-id");
const checkIdButton = document.querySelector("#check-id-button");
const idCheckMessage = document.querySelector("#id-check-message");

let isIdChecked = false;

// 중복 확인 문구 (언어를 바꿔도 다시 표시할 수 있도록 번역 키로 저장)
let idCheckKey = "";

function setIdMessage(key) {
    idCheckKey = key;
    idCheckMessage.textContent = key ? t(key) : "";
}

// 아이디를 수정하면 중복 확인 상태 초기화
signupId.addEventListener("input", function() {
    isIdChecked = false;
    setIdMessage("");
});

// 중복 확인 버튼
checkIdButton.addEventListener("click", async function() {
    const id = signupId.value.trim();

    if (!/^[A-Za-z0-9]+$/.test(id)) {
        isIdChecked = false;
        setIdMessage("signup.idRule");
        return;
    }

    const formData = new FormData();
    formData.append("custom_id", id);

    try {
        const { ok, data } = await requestJson("./php/check_id.php", formData);

        if (ok) {
            isIdChecked = data.available;
            setIdMessage(data.available ? "signup.idAvailable" : "signup.idTaken");
        } else {
            isIdChecked = false;
            setIdMessage(`errors.${data.code}` in translations[currentLang] ? `errors.${data.code}` : "signup.idCheckFailed");
        }

    } catch (error) {
        isIdChecked = false;
        console.error(error);
        setIdMessage("common.serverError");
    }
});


// 회원가입 입력값 검사

const signupForm = document.querySelector("#signup-form");

signupForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    // 아이디 중복 확인 여부
    if (!isIdChecked) {
        alert(t("signup.checkIdFirst"));
        return;
    }

    const id = signupForm.custom_id.value.trim();
    const password = signupForm.custom_pwd.value;
    const passwordCheck = signupForm.custom_pwd_check.value;
    const birth = signupForm.custom_birth.value;
    const phone = signupForm.custom_phone.value.trim();
    const email = signupForm.custom_email.value.trim();

    // 아이디 검사
    if (!/^[A-Za-z0-9]+$/.test(id)) {
        alert(t("signup.idRule"));
        return;
    }

    // 비밀번호 검사
    const passwordPattern =
        /^(?=.*[A-Za-z])(?=.*[0-9])(?=.*[!@#$%^&*]).{8,}$/;

    if (!passwordPattern.test(password)) {
        alert(t("signup.passwordRule"));
        return;
    }

    // 비밀번호 확인
    if (password !== passwordCheck) {
        alert(t("signup.passwordMismatch"));
        return;
    }

    // 생년월일 검사
    const birthDate = new Date(`${birth}T00:00:00`);
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();

    if (
        today.getMonth() < birthDate.getMonth() ||
        (today.getMonth() === birthDate.getMonth() &&
        today.getDate() < birthDate.getDate())
    ) {
        age--;
    }

    if (age < 14) {
        alert(t("signup.age"));
        return;
    }

    // 전화번호 검사 (해외 번호도 가능하도록: 숫자, +, -, 공백 / 숫자 7~15자리)
    const phoneDigits = phone.replace(/\D/g, "");

    if (!/^\+?[0-9\s-]+$/.test(phone) || phoneDigits.length < 7 || phoneDigits.length > 15) {
        alert(t("signup.phoneRule"));
        return;
    }

    // 이메일 검사
    const emailPattern = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

    if (!emailPattern.test(email)) {
        alert(t("signup.emailRule"));
        return;
    }

    // 회원가입 정보 서버로 전송
    const formData = new FormData(signupForm);

    try {
        const { ok, data } = await requestJson("./php/signup.php", formData);

        if (ok) {
            alert(t("signup.done"));

            signupForm.reset();

            isIdChecked = false;
            setIdMessage("");

            showLogin();

        } else {
            alert(errorText(data, "signup.failed"));
        }

    } catch (error) {
        console.error("회원가입 오류:", error);
        alert(t("common.serverError"));
    }
});


// 로그인 처리

const loginForm = document.querySelector("#login-form");

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const formData = new FormData(loginForm);

    try {
        const { ok, data } = await requestJson("./php/login.php", formData);

        if (ok) {
            loginForm.reset();
            loadApp();
        } else {
            alert(errorText(data, "login.failed"));
        }

    } catch (error) {
        console.error("로그인 오류:", error);
        alert(t("common.serverError"));
    }
});


// =========================
// 로그인 후 어느 화면을 보여줄지 결정
//   1. 로그인 안 함      → 로그인 화면
//   2. 도시 설정 안 함   → 도시 설정 화면
//   3. 참여한 공간 없음  → 공간 만들기/참여 화면
//   4. 모두 완료         → 메인 화면 (spaceId가 있으면 그 공간)
// =========================

async function loadApp(spaceId) {
    const url = spaceId ? `./php/space.php?action=info&space_id=${spaceId}` : "./php/space.php?action=info";

    try {
        const { ok, data } = await requestJson(url);

        if (!ok) {
            resetApp();
            showLogin();
            return;
        }

        appState = data;
        updateAuthButtons(true);

        if (!data.me.city) {
            stopChat();
            openLocationSetup(false);
            return;
        }

        if (!data.space) {
            stopChat();
            clearPosts();
            openSpaceSetup(false);
            return;
        }

        renderHome();
        showHome();
        loadPosts();
        startChat(); // 채팅 + 온라인 상태 확인 시작 (chat.js)

    } catch (error) {
        console.error("로그인 상태 확인 실패:", error);
        resetApp();
        showLogin();
    }
}

// 로그아웃 등으로 화면 정보 초기화
function resetApp() {
    appState = { me: null, spaces: [], max_spaces: 0, space: null, members: [] };

    memberList.innerHTML = "";
    clearPosts();
    stopChat();
    closeSettings();
    updateAuthButtons(false);
}

// 언어를 바꾸면 JS로 그린 부분 다시 그리기
document.addEventListener("languagechange", function() {
    if (appState.space) {
        renderHome();
        renderPosts();
    }

    // 회원가입 화면의 중복 확인 문구도 새 언어로
    setIdMessage(idCheckKey);
});

loadApp();


// 로그인 상태에 따른 헤더 버튼 변경

function updateAuthButtons(loggedIn) {
    // 로그인 전: Log in 버튼 / 로그인 후: 설정(⚙) 버튼
    document.querySelector("#go-login-home").classList.toggle("hidden", loggedIn);
    document.querySelector("#settings-button").classList.toggle("hidden", !loggedIn);
}


// 로그아웃 처리 (설정 패널 안의 버튼)

document.querySelector("#logout-button").addEventListener("click", async function() {
    if (!confirm(t("logout.confirm"))) return;

    try {
        const { ok } = await requestJson("./php/logout.php", new FormData());

        if (ok) {
            alert(t("logout.done"));

            resetApp();
            showLogin();

        } else {
            alert(t("logout.failed"));
        }

    } catch (error) {
        console.error("로그아웃 오류:", error);
        alert(t("common.serverError"));
    }
});
