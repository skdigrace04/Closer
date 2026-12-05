
// =========================
// 다국어 (한국어 / English)
//
// 사용법
//   HTML : <p data-i18n="board.title"></p>
//          <input data-i18n-placeholder="login.id">
//          <p data-i18n-html="location.desc"></p>   (<br> 같은 태그가 들어간 문장)
//          <button data-i18n-aria="settings.close">✕</button>   (아이콘 버튼의 이름)
//   JS   : t("board.title")
//          t("space.membersCount", { count: 3, max: 8 })   → {count}, {max} 자리에 값이 들어감
//
// 새 언어를 추가하려면 translations에 같은 키로 블록을 하나 더 만들고
// LANGUAGES 와 auth.php 의 SUPPORTED_LANGUAGES 에 추가하면 됨
// =========================

const LANGUAGES = {
    ko: { label: "한국어", locale: "ko-KR" },
    en: { label: "English", locale: "en-US" }
};

const translations = {
    ko: {
        // 공통
        "common.save": "저장",
        "common.cancel": "취소",
        "common.clear": "지우기",
        "common.copy": "복사",
        "common.edit": "수정",
        "common.delete": "삭제",
        "common.back": "돌아가기",
        "common.serverError": "서버 연결에 실패했습니다.",
        "common.homeButton": "홈으로",

        // 페이지 / 헤더 / 하단
        "page.title": "Closer - 우리만의 작은 공간",
        "header.tagline": "우리만의 작은 공간",
        "header.login": "로그인",
        "footer.text": "어디에 있든, 작은 마음을 담아 만들었어요.",

        // 메인
        "intro.title": "멀리 있어도,<br>조금 더 가까이.",
        "intro.sub": "서로 다른 곳에서, 같은 하루를 보내는 우리",
        "space.addOption": "＋ 새 공간 만들기 / 참여하기",

        // 멤버 카드
        "member.noCity": "도시 미설정",
        "member.meBadge": "나",
        "member.sameTime": "나와 같은 시간",
        "member.ahead": "나보다 {time} 빨라요",
        "member.behind": "나보다 {time} 느려요",
        "member.hours": "{h}시간",
        "member.hoursMinutes": "{h}시간 {m}분",
        "member.inviteTitle": "함께할 사람",
        "member.inviteDesc": "초대코드를 보내 초대해요",

        // 날씨
        "weather.loading": "불러오는 중...",
        "weather.clear": "맑음",
        "weather.partly": "구름 조금",
        "weather.cloudy": "흐림",
        "weather.rain": "비",
        "weather.snow": "눈",
        "weather.showers": "소나기",
        "weather.snowShowers": "눈 소나기",
        "weather.thunder": "천둥번개",
        "weather.unknown": "날씨 정보 없음",
        "weather.failed": "정보를 불러오지 못했습니다.",

        // 통화 가능 시간
        "call.label": "통화하기 좋은 시간",
        "call.checkingTitle": "확인하는 중...",
        "call.inviteTitle": "함께할 사람을 초대해요",
        "call.goodTitle": "지금 통화하기 좋아요!",
        "call.badTitle": "지금은 통화하기 조금 어려워요",
        "call.checking": "모두의 현지 시간을 확인하고 있어요.",
        "call.inviteDesc": "초대코드를 보내면 함께 통화하기 좋은 시간을 알려드려요.",
        "call.goodTwo": "지금은 두 사람 모두 통화하기 좋은 시간이에요.",
        "call.goodAll": "지금은 모두 통화하기 좋은 시간이에요.",
        "call.bad": "{names}에게는 지금 조금 늦거나 이른 시간이에요. ({ok}/{total}명 가능)",
        "call.me": "나",
        "call.member": "{name}님",

        // 다음 만남
        "meeting.label": "다음 만남",
        "meeting.met": "만났어요!",
        "meeting.noDate": "아직 정해진 날짜가 없어요",
        "meeting.noDateMessage": "다음에 만날 날을 함께 정해보세요.",
        "meeting.counting": "다시 만날 날을 세고 있어요.",
        "meeting.today": "드디어 오늘 만나요!",
        "meeting.past": "다음 만남 날짜를 새로 정해보세요.",
        "meeting.set": "날짜 정하기",
        "meeting.change": "날짜 변경",
        "meeting.selectDate": "날짜를 선택해주세요.",
        "meeting.confirmClear": "만남 날짜를 지울까요?",
        "meeting.saveFailed": "날짜를 저장하지 못했습니다.",

        // 게시판
        "board.label": "우리의 순간",
        "board.title": "오늘의 우리를 남겨요",
        "board.placeholder": "오늘 있었던 일을 나눠주세요.",
        "board.addPhoto": "📷 사진 추가",
        "board.changePhoto": "📷 사진 바꾸기",
        "board.removePhoto": "사진 삭제",
        "board.submit": "올리기",
        "board.empty": "아직 남겨진 이야기가 없어요. 첫 글을 남겨보세요!",
        "board.contentRequired": "내용을 입력해주세요.",
        "board.onlyImages": "사진 파일만 올릴 수 있어요.",
        "board.imageTooLarge": "사진은 5MB 이하만 올릴 수 있어요.",
        "board.confirmDelete": "이 글을 삭제할까요?",
        "board.imageAlt": "{name}님이 올린 사진",
        "board.previewAlt": "첨부한 사진 미리보기",
        "board.saveFailed": "게시글 저장에 실패했습니다.",
        "board.updateFailed": "게시글 수정에 실패했습니다.",
        "board.deleteFailed": "게시글 삭제에 실패했습니다.",

        // 공간 설정
        "space.inviteCode": "초대코드",
        "space.membersCount": "{count} / {max}명이 함께하고 있어요",
        "space.changeCity": "내 도시 변경",
        "space.leave": "공간 나가기",
        "space.copied": "초대코드 {code}를 복사했어요.",
        "space.copyPrompt": "아래 초대코드를 복사해주세요.",
        "space.confirmLeave": "'{name}' 공간에서 나갈까요?",
        "space.confirmLeaveLast": "마지막 멤버가 나가면 공간과 게시글이 모두 삭제돼요. 정말 나갈까요?",
        "space.leaveFailed": "공간에서 나가지 못했습니다.",

        // 3D 지구본
        "globe.label": "우리의 지구",
        "globe.hint": "드래그해서 돌려보세요 · 밝은 쪽이 지금 낮이에요",

        // 오늘 기분
        "mood.title": "오늘 기분은 어때요?",
        "mood.set": "＋ 오늘 기분",
        "mood.clear": "지우기",
        "mood.saveFailed": "기분을 저장하지 못했습니다.",
        "mood.happy": "행복해요",
        "mood.love": "설레요",
        "mood.excited": "신나요",
        "mood.calm": "평온해요",
        "mood.tired": "피곤해요",
        "mood.sad": "우울해요",
        "mood.angry": "화나요",
        "mood.sick": "아파요",
        "mood.hungry": "배고파요",
        "mood.cheer": "응원해줘요",
        "mood.missing": "보고 싶어요",
        "mood.busy": "바빠요",

        // 채팅 / 접속 상태
        "chat.title": "채팅",
        "chat.open": "채팅 열기",
        "chat.placeholder": "메시지를 입력하세요",
        "chat.send": "보내기",
        "chat.empty": "아직 대화가 없어요. 먼저 인사해보세요!",
        "chat.onlineCount": "{online}/{total}명 접속 중",
        "chat.sendFailed": "메시지를 보내지 못했습니다.",
        "chat.read": "읽음",
        "chat.unreadBy": "아직 안 읽음: {names}",
        "presence.online": "접속 중",
        "presence.lastSeen": "{time} 접속",

        // 설정 패널
        "settings.title": "설정",
        "settings.profileLabel": "내 정보",
        "settings.spaceLabel": "지금 공간",
        "settings.close": "닫기",
        "settings.logout": "로그아웃",

        // 도시 설정 화면
        "location.title": "어디에 있나요?",
        "location.desc": "지금 지내고 있는 도시를 알려주세요.<br>시간과 날씨를 보여줄 때 사용해요.",
        "location.placeholder": "도시 이름 (예: 서울특별시, Paris)",
        "location.search": "검색",
        "location.useGps": "📍 현재 위치로 찾기",
        "location.gpsNote": "위치는 도시를 찾는 데 한 번만 쓰고 저장하지 않아요.",
        "location.searching": "검색 중...",
        "location.noResults": "검색 결과가 없어요. 정식 이름(예: 서울특별시)이나 영어 이름(예: Seoul)으로 검색해보세요.",
        "location.choose": "지내고 있는 도시를 골라주세요.",
        "location.searchFailed": "도시 검색에 실패했어요. 잠시 후 다시 시도해주세요.",
        "location.locating": "현재 위치를 확인하고 있어요...",
        "location.confirm": "이 도시가 맞나요? 맞으면 눌러서 저장해주세요.",
        "location.gpsUnsupported": "이 브라우저에서는 위치 기능을 쓸 수 없어요. 도시를 검색해주세요.",
        "location.gpsInsecure": "위치 기능은 HTTPS 주소(또는 localhost)에서만 쓸 수 있어요. 도시를 검색해주세요.",
        "location.gpsDenied": "위치 권한이 거부되었어요. 도시를 검색해주세요.",
        "location.gpsFailed": "현재 위치를 찾지 못했어요. 도시를 검색해주세요.",
        "location.saveFailed": "도시를 저장하지 못했습니다.",

        // 공간 만들기 / 참여 화면
        "spaceSetup.title": "우리의 공간",
        "spaceSetup.desc": "함께할 공간을 새로 만들거나,<br>받은 초대코드로 참여해요.",
        "spaceSetup.createTitle": "새 공간 만들기",
        "spaceSetup.namePlaceholder": "공간 이름 (예: 우리 가족, 서울-파리)",
        "spaceSetup.create": "만들기",
        "spaceSetup.or": "또는",
        "spaceSetup.joinTitle": "초대코드로 참여하기",
        "spaceSetup.codePlaceholder": "초대코드 6자리",
        "spaceSetup.join": "참여하기",
        "spaceSetup.changeCity": "내 도시 다시 설정하기",
        "spaceSetup.nameRequired": "공간 이름을 입력해주세요.",
        "spaceSetup.created": "공간이 만들어졌어요!\n초대코드 {code}를 함께할 사람에게 보내주세요.",
        "spaceSetup.joined": "'{name}' 공간에 참여했어요!",
        "spaceSetup.codeInvalid": "초대코드 6자리를 정확히 입력해주세요.",
        "spaceSetup.createFailed": "공간을 만들지 못했습니다.",
        "spaceSetup.joinFailed": "공간에 참여하지 못했습니다.",

        // 로그인
        "login.title": "다시 만나서 반가워요!",
        "login.desc": "다시 우리만의 공간으로 들어와요.",
        "login.id": "아이디",
        "login.password": "비밀번호",
        "login.submit": "로그인",
        "login.noAccount": "아직 계정이 없나요?",
        "login.goSignup": "회원가입",
        "login.failed": "로그인에 실패했습니다.",
        "logout.confirm": "로그아웃하시겠습니까?",
        "logout.done": "로그아웃되었습니다.",
        "logout.failed": "로그아웃에 실패했습니다.",

        // 회원가입
        "signup.title": "Closer 가입하기",
        "signup.desc": "우리만의 작은 공간을 만들어 보세요.",
        "signup.checkId": "중복 확인",
        "signup.passwordCheck": "비밀번호 확인",
        "signup.name": "이름",
        "signup.male": "남성",
        "signup.female": "여성",
        "signup.private": "공개안함",
        "signup.phone": "전화번호 (예: 010-1234-5678, +33 6 12 34 56 78)",
        "signup.email": "이메일",
        "signup.submit": "회원가입",
        "signup.hasAccount": "이미 계정이 있나요?",
        "signup.goLogin": "로그인",
        "signup.idRule": "아이디는 영문과 숫자만 사용할 수 있어요.",
        "signup.idAvailable": "사용 가능한 아이디입니다.",
        "signup.idTaken": "이미 사용 중인 아이디입니다.",
        "signup.idCheckFailed": "중복 확인에 실패했습니다.",
        "signup.checkIdFirst": "아이디 중복 확인을 먼저 해주세요.",
        "signup.passwordRule": "비밀번호는 8자 이상이며 영문, 숫자, 특수문자를 포함해야 합니다.",
        "signup.passwordMismatch": "비밀번호가 일치하지 않습니다.",
        "signup.age": "만 14세 이상만 가입할 수 있습니다.",
        "signup.phoneRule": "전화번호 형식이 올바르지 않습니다. (숫자, +, -, 공백만 사용)",
        "signup.emailRule": "올바른 이메일 형식이 아닙니다.",
        "signup.done": "회원가입이 완료되었습니다!",
        "signup.failed": "회원가입에 실패했습니다.",

        // 서버 오류 코드
        "errors.login_required": "로그인이 필요합니다.",
        "errors.not_member": "이 공간의 멤버가 아니에요.",
        "errors.invalid_request": "잘못된 요청입니다.",
        "errors.server_error": "서버에서 문제가 생겼어요. 잠시 후 다시 시도해주세요.",
        "errors.content_required": "내용을 입력해주세요.",
        "errors.content_too_long": "내용은 1000자 이하로 입력해주세요.",
        "errors.image_too_large": "사진은 5MB 이하만 올릴 수 있어요.",
        "errors.image_type": "JPG, PNG, GIF, WEBP 사진만 올릴 수 있어요.",
        "errors.image_upload_failed": "사진 업로드에 실패했습니다.",
        "errors.post_not_found": "게시글을 찾을 수 없습니다.",
        "errors.post_not_owner": "본인이 작성한 글만 수정하거나 삭제할 수 있어요.",
        "errors.space_name_required": "공간 이름을 입력해주세요.",
        "errors.space_name_too_long": "공간 이름은 30자 이하로 입력해주세요.",
        "errors.too_many_spaces": "공간은 최대 {max}개까지 참여할 수 있어요.",
        "errors.invite_code_invalid": "초대코드 6자리를 정확히 입력해주세요.",
        "errors.invite_code_not_found": "존재하지 않는 초대코드예요.",
        "errors.already_member": "이미 참여 중인 공간이에요.",
        "errors.space_full": "이 공간은 이미 {max}명이 모두 모였어요.",
        "errors.location_invalid": "도시 정보가 올바르지 않습니다.",
        "errors.date_invalid": "날짜 형식이 올바르지 않습니다.",
        "errors.id_required": "아이디를 입력해주세요.",
        "errors.login_fields_required": "아이디와 비밀번호를 입력해주세요.",
        "errors.login_failed": "아이디 또는 비밀번호가 올바르지 않습니다.",
        "errors.signup_fields_required": "모든 항목을 입력해주세요.",
        "errors.id_taken": "이미 사용 중인 아이디입니다.",
        "errors.message_required": "메시지를 입력해주세요.",
        "errors.message_too_long": "메시지가 너무 길어요."
    },

    en: {
        "common.save": "Save",
        "common.cancel": "Cancel",
        "common.clear": "Clear",
        "common.copy": "Copy",
        "common.edit": "Edit",
        "common.delete": "Delete",
        "common.back": "Go back",
        "common.serverError": "Could not connect to the server.",
        "common.homeButton": "Home",

        "page.title": "Closer - Our Little Space",
        "header.tagline": "Our little space",
        "header.login": "Log in",
        "footer.text": "Made with a little love, wherever we are.",

        "intro.title": "A little closer,<br>even miles apart.",
        "intro.sub": "Different places, the same day — together.",
        "space.addOption": "＋ Create / join a space",

        "member.noCity": "No city yet",
        "member.meBadge": "ME",
        "member.sameTime": "Same time as you",
        "member.ahead": "{time} ahead of you",
        "member.behind": "{time} behind you",
        "member.hours": "{h}h",
        "member.hoursMinutes": "{h}h {m}m",
        "member.inviteTitle": "Someone special",
        "member.inviteDesc": "Send them the invite code",

        "weather.loading": "Loading...",
        "weather.clear": "Clear",
        "weather.partly": "Partly cloudy",
        "weather.cloudy": "Cloudy",
        "weather.rain": "Rain",
        "weather.snow": "Snow",
        "weather.showers": "Showers",
        "weather.snowShowers": "Snow showers",
        "weather.thunder": "Thunderstorm",
        "weather.unknown": "No weather data",
        "weather.failed": "Couldn't load the weather.",

        "call.label": "A GOOD TIME TO CALL",
        "call.checkingTitle": "Checking...",
        "call.inviteTitle": "Invite your people",
        "call.goodTitle": "It's a good time to call!",
        "call.badTitle": "Not the best time to call",
        "call.checking": "Checking everyone's local time.",
        "call.inviteDesc": "Invite someone and we'll tell you when it's a good time to call.",
        "call.goodTwo": "It's a good time for both of you.",
        "call.goodAll": "It's a good time for everyone.",
        "call.bad": "It's a bit late or early for {names} right now. ({ok}/{total} available)",
        "call.me": "you",
        "call.member": "{name}",

        "meeting.label": "OUR NEXT MEETING",
        "meeting.met": "We've met!",
        "meeting.noDate": "No date set yet",
        "meeting.noDateMessage": "Pick the day you'll meet next.",
        "meeting.counting": "Counting down the days until we meet again.",
        "meeting.today": "Today is the day!",
        "meeting.past": "Time to plan your next meeting.",
        "meeting.set": "Set a date",
        "meeting.change": "Change date",
        "meeting.selectDate": "Please choose a date.",
        "meeting.confirmClear": "Clear the meeting date?",
        "meeting.saveFailed": "Couldn't save the date.",

        "board.label": "OUR MOMENTS",
        "board.title": "Share a piece of today",
        "board.placeholder": "What happened today?",
        "board.addPhoto": "📷 Add photo",
        "board.changePhoto": "📷 Change photo",
        "board.removePhoto": "Remove photo",
        "board.submit": "Post",
        "board.empty": "Nothing here yet. Be the first to share!",
        "board.contentRequired": "Please write something.",
        "board.onlyImages": "Only image files can be uploaded.",
        "board.imageTooLarge": "Photos must be 5MB or smaller.",
        "board.confirmDelete": "Delete this post?",
        "board.imageAlt": "Photo shared by {name}",
        "board.previewAlt": "Preview of the attached photo",
        "board.saveFailed": "Couldn't save the post.",
        "board.updateFailed": "Couldn't update the post.",
        "board.deleteFailed": "Couldn't delete the post.",

        "space.inviteCode": "Invite code",
        "space.membersCount": "{count} of {max} members",
        "space.changeCity": "Change my city",
        "space.leave": "Leave space",
        "space.copied": "Copied invite code {code}.",
        "space.copyPrompt": "Copy the invite code below.",
        "space.confirmLeave": "Leave '{name}'?",
        "space.confirmLeaveLast": "You're the last member. Leaving will delete this space and all its posts. Continue?",
        "space.leaveFailed": "Couldn't leave the space.",

        "globe.label": "OUR WORLD",
        "globe.hint": "Drag to spin · the bright side is daytime now",

        "mood.title": "How are you feeling today?",
        "mood.set": "＋ Today's mood",
        "mood.clear": "Clear",
        "mood.saveFailed": "Couldn't save your mood.",
        "mood.happy": "Happy",
        "mood.love": "In love",
        "mood.excited": "Excited",
        "mood.calm": "Calm",
        "mood.tired": "Tired",
        "mood.sad": "Down",
        "mood.angry": "Angry",
        "mood.sick": "Sick",
        "mood.hungry": "Hungry",
        "mood.cheer": "Cheer me on",
        "mood.missing": "Missing you",
        "mood.busy": "Busy",

        "chat.title": "Chat",
        "chat.open": "Open chat",
        "chat.placeholder": "Type a message",
        "chat.send": "Send",
        "chat.empty": "No messages yet. Say hi!",
        "chat.onlineCount": "{online} of {total} online",
        "chat.sendFailed": "Couldn't send the message.",
        "chat.read": "Read",
        "chat.unreadBy": "Not read yet: {names}",
        "presence.online": "Online",
        "presence.lastSeen": "Active {time}",

        "settings.title": "Settings",
        "settings.profileLabel": "MY PROFILE",
        "settings.spaceLabel": "THIS SPACE",
        "settings.close": "Close",
        "settings.logout": "Log out",

        "location.title": "Where are you?",
        "location.desc": "Which city are you living in now?<br>We use it to show your time and weather.",
        "location.placeholder": "City name (e.g. Seoul, Paris)",
        "location.search": "Search",
        "location.useGps": "📍 Use my current location",
        "location.gpsNote": "Your location is used once to find the city and is never stored.",
        "location.searching": "Searching...",
        "location.noResults": "No results. Try the official or English name of the city.",
        "location.choose": "Choose the city you live in.",
        "location.searchFailed": "City search failed. Please try again later.",
        "location.locating": "Finding your location...",
        "location.confirm": "Is this your city? Tap it to save.",
        "location.gpsUnsupported": "This browser doesn't support location. Please search for your city.",
        "location.gpsInsecure": "Location only works on HTTPS (or localhost). Please search for your city.",
        "location.gpsDenied": "Location permission was denied. Please search for your city.",
        "location.gpsFailed": "Couldn't find your location. Please search for your city.",
        "location.saveFailed": "Couldn't save your city.",

        "spaceSetup.title": "Our space",
        "spaceSetup.desc": "Create a new space,<br>or join one with an invite code.",
        "spaceSetup.createTitle": "Create a new space",
        "spaceSetup.namePlaceholder": "Space name (e.g. Our family, Seoul-Paris)",
        "spaceSetup.create": "Create",
        "spaceSetup.or": "or",
        "spaceSetup.joinTitle": "Join with an invite code",
        "spaceSetup.codePlaceholder": "6-character code",
        "spaceSetup.join": "Join",
        "spaceSetup.changeCity": "Set my city again",
        "spaceSetup.nameRequired": "Please enter a space name.",
        "spaceSetup.created": "Your space is ready!\nSend the invite code {code} to the people you want to invite.",
        "spaceSetup.joined": "You joined '{name}'!",
        "spaceSetup.codeInvalid": "Please enter the 6-character invite code.",
        "spaceSetup.createFailed": "Couldn't create the space.",
        "spaceSetup.joinFailed": "Couldn't join the space.",

        "login.title": "Welcome back!",
        "login.desc": "Welcome back to your little space.",
        "login.id": "Username",
        "login.password": "Password",
        "login.submit": "Log in",
        "login.noAccount": "Don't have an account?",
        "login.goSignup": "Sign up",
        "login.failed": "Login failed.",
        "logout.confirm": "Do you want to log out?",
        "logout.done": "You have been logged out.",
        "logout.failed": "Logout failed.",

        "signup.title": "Join Closer",
        "signup.desc": "Make a little space of your own.",
        "signup.checkId": "Check",
        "signup.passwordCheck": "Confirm password",
        "signup.name": "Name",
        "signup.male": "Male",
        "signup.female": "Female",
        "signup.private": "Prefer not to say",
        "signup.phone": "Phone (e.g. +33 6 12 34 56 78)",
        "signup.email": "Email",
        "signup.submit": "Sign up",
        "signup.hasAccount": "Already have an account?",
        "signup.goLogin": "Log in",
        "signup.idRule": "Usernames can only contain letters and numbers.",
        "signup.idAvailable": "This username is available.",
        "signup.idTaken": "This username is already taken.",
        "signup.idCheckFailed": "Couldn't check the username.",
        "signup.checkIdFirst": "Please check your username first.",
        "signup.passwordRule": "Passwords need at least 8 characters, including a letter, a number and a symbol.",
        "signup.passwordMismatch": "Passwords do not match.",
        "signup.age": "You must be at least 14 years old to sign up.",
        "signup.phoneRule": "Please enter a valid phone number (digits, +, - and spaces only).",
        "signup.emailRule": "Please enter a valid email address.",
        "signup.done": "Sign-up complete!",
        "signup.failed": "Sign-up failed.",

        "errors.login_required": "Please log in.",
        "errors.not_member": "You're not a member of this space.",
        "errors.invalid_request": "Invalid request.",
        "errors.server_error": "Something went wrong on the server. Please try again later.",
        "errors.content_required": "Please write something.",
        "errors.content_too_long": "Posts can be up to 1000 characters.",
        "errors.image_too_large": "Photos must be 5MB or smaller.",
        "errors.image_type": "Only JPG, PNG, GIF and WEBP photos are allowed.",
        "errors.image_upload_failed": "Photo upload failed.",
        "errors.post_not_found": "Post not found.",
        "errors.post_not_owner": "You can only edit or delete your own posts.",
        "errors.space_name_required": "Please enter a space name.",
        "errors.space_name_too_long": "Space names can be up to 30 characters.",
        "errors.too_many_spaces": "You can join up to {max} spaces.",
        "errors.invite_code_invalid": "Please enter the 6-character invite code.",
        "errors.invite_code_not_found": "That invite code doesn't exist.",
        "errors.already_member": "You're already in this space.",
        "errors.space_full": "This space already has {max} members.",
        "errors.location_invalid": "The city information is invalid.",
        "errors.date_invalid": "Invalid date.",
        "errors.id_required": "Please enter a username.",
        "errors.login_fields_required": "Please enter your username and password.",
        "errors.login_failed": "Incorrect username or password.",
        "errors.signup_fields_required": "Please fill in every field.",
        "errors.id_taken": "This username is already taken.",
        "errors.message_required": "Please type a message.",
        "errors.message_too_long": "This message is too long."
    }
};


// 처음 언어: 예전에 고른 언어 → 브라우저 언어 → 영어
function detectLanguage() {
    try {
        const saved = localStorage.getItem("lang");
        if (saved && LANGUAGES[saved]) return saved;
    } catch (error) {
        // 저장소를 쓸 수 없는 환경이면 무시
    }

    return (navigator.language || "").toLowerCase().startsWith("ko") ? "ko" : "en";
}

let currentLang = detectLanguage();

// Intl 날짜/시간 표시에 쓸 지역 코드 (ko-KR, en-US)
function getLocale() {
    return LANGUAGES[currentLang].locale;
}


// 번역 문장 가져오기
function t(key, params = {}) {
    let text = translations[currentLang][key] ?? translations.ko[key] ?? key;

    Object.entries(params).forEach(([name, value]) => {
        text = text.split(`{${name}}`).join(value);
    });

    return text;
}

// 서버 오류 코드 → 문장 (모르는 코드면 기본 문장)
function errorText(data, fallbackKey) {
    const key = `errors.${data && data.code}`;
    return translations[currentLang][key] ? t(key, data) : t(fallbackKey);
}


// HTML에 표시된 문장을 현재 언어로 바꾸기
function applyTranslations() {
    document.documentElement.lang = currentLang;
    document.title = t("page.title");

    document.querySelectorAll("[data-i18n]").forEach(element => {
        element.textContent = t(element.dataset.i18n);
    });

    // 번역 사전에 직접 적어둔 문장만 사용하므로 innerHTML을 써도 안전
    document.querySelectorAll("[data-i18n-html]").forEach(element => {
        element.innerHTML = t(element.dataset.i18nHtml);
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
        element.placeholder = t(element.dataset.i18nPlaceholder);
    });

    document.querySelectorAll("[data-i18n-alt]").forEach(element => {
        element.alt = t(element.dataset.i18nAlt);
    });

    // 아이콘만 있는 버튼(⚙, ✕)의 이름 (화면 낭독기용)
    document.querySelectorAll("[data-i18n-aria]").forEach(element => {
        element.setAttribute("aria-label", t(element.dataset.i18nAria));
        element.title = t(element.dataset.i18nAria);
    });
}


// 언어 바꾸기
function setLanguage(lang) {
    if (!LANGUAGES[lang]) return;

    currentLang = lang;

    try {
        localStorage.setItem("lang", lang);
    } catch (error) {
        // 저장소를 쓸 수 없는 환경이면 이번 방문에만 적용
    }

    applyTranslations();

    // 화면에서 JS로 그린 부분(카드, 게시글 등)도 다시 그리기
    document.dispatchEvent(new CustomEvent("languagechange"));
}


// 언어 선택 메뉴
const languageSelect = document.querySelector("#language-select");

Object.entries(LANGUAGES).forEach(([code, info]) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = info.label;
    languageSelect.appendChild(option);
});

languageSelect.value = currentLang;
languageSelect.addEventListener("change", () => setLanguage(languageSelect.value));

applyTranslations();
