
// =========================
// 3D 지구본 (Three.js, <canvas> 에 그림)
//   - 멤버가 사는 도시에 핀 + 이름/기분/현지 시간 라벨
//   - 나와 다른 멤버를 잇는 곡선, 그 위를 움직이는 빛
//   - 지금 시각의 실제 낮/밤 (태양이 머리 위에 있는 위치에 빛을 둠)
//   - 드래그해서 돌리기, 가만히 두면 천천히 회전
// =========================

const globeSection = document.querySelector("#globe-section");
const globeBox = document.querySelector("#globe");

const EARTH_TEXTURE = "https://cdn.jsdelivr.net/npm/three-globe@2.31.0/example/img/earth-day.jpg";
const PIN_COLOR_ONLINE = 0x7CC47F;
const PIN_COLOR_OFFLINE = 0xF4A878;
const ARC_COLOR = 0xF4A878;

let globe = null;            // Three.js 객체들
let globeSpaceId = null;     // 지금 지구본이 보여주는 공간 (공간이 바뀌면 다시 가운데 맞춤)


// -------------------------
// 위도/경도 → 3D 좌표 (반지름 1인 구 위의 점)
// -------------------------
function latLonToVector(lat, lon, radius = 1) {
    const phi = (90 - lat) * Math.PI / 180;     // 북극에서 내려온 각도
    const theta = (lon + 180) * Math.PI / 180;  // 경도

    return new THREE.Vector3(
        -radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
    );
}

// 지금 태양이 바로 머리 위에 있는 위치 (낮/밤 표시용, 대략 계산)
function getSunPosition() {
    const now = new Date();
    const start = Date.UTC(now.getUTCFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - start) / 86400000);

    const lat = 23.44 * Math.sin(2 * Math.PI * (284 + dayOfYear) / 365);   // 계절
    const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
    let lon = (12 - utcHours) * 15;                                         // 정오인 곳

    if (lon > 180) lon -= 360;
    if (lon < -180) lon += 360;

    return { lat, lon };
}


// -------------------------
// 처음 한 번 만들기
// -------------------------
function initGlobe() {
    // Three.js를 못 불러왔으면 (인터넷 문제 등) 지구본 영역을 숨김
    if (!window.THREE) {
        globeSection.classList.add("hidden");
        return false;
    }

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.setAttribute("aria-hidden", "true");
    globeBox.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, 4.3);

    // 지구 전체를 담는 그룹 (이 그룹을 돌리면 지구, 핀, 곡선, 햇빛이 같이 돎)
    const group = new THREE.Group();
    scene.add(group);

    // 지구 (사진을 불러오기 전까지는 크림색 공)
    const earthMaterial = new THREE.MeshPhongMaterial({ color: 0xFFE9C4, shininess: 6 });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 64), earthMaterial);
    group.add(earth);

    new THREE.TextureLoader().load(EARTH_TEXTURE, texture => {
        earthMaterial.map = texture;
        earthMaterial.color.set(0xFFF4E0);   // 사진에 살짝 따뜻한 색을 섞음
        earthMaterial.needsUpdate = true;
    });

    // 지구를 감싸는 은은한 빛 (대기)
    const glow = new THREE.Mesh(
        new THREE.SphereGeometry(1.08, 48, 48),
        new THREE.MeshBasicMaterial({ color: 0xFFE08A, transparent: true, opacity: 0.18, side: THREE.BackSide })
    );
    scene.add(glow);

    // 빛: 전체를 은은하게 + 태양 방향에서 강하게 (그룹 안에 넣어서 지구와 같이 돎)
    scene.add(new THREE.AmbientLight(0xFFF1DC, 0.28));

    const sun = new THREE.DirectionalLight(0xFFFFFF, 1.25);
    group.add(sun);
    group.add(sun.target);

    // 핀, 곡선, 라벨이 들어갈 곳
    const markers = new THREE.Group();
    group.add(markers);

    const labelLayer = createElement("div", "globe-labels");
    globeBox.appendChild(labelLayer);

    globe = {
        renderer, scene, camera, group, sun, markers, labelLayer,
        pins: [],        // { member, mesh, label }
        travelers: [],   // 곡선 위를 움직이는 빛 { mesh, curve, t }
        dragging: false,
        lastInteraction: 0
    };

    setupDrag();
    resizeGlobe();
    new ResizeObserver(resizeGlobe).observe(globeBox);

    requestAnimationFrame(animateGlobe);
    return true;
}

function resizeGlobe() {
    if (!globe) return;

    const width = globeBox.clientWidth;
    const height = globeBox.clientHeight;
    if (!width || !height) return;

    globe.renderer.setSize(width, height);
    globe.camera.aspect = width / height;
    globe.camera.updateProjectionMatrix();
}


// -------------------------
// 멤버 정보로 핀 / 곡선 / 라벨 다시 만들기 (renderHome 에서 호출)
// -------------------------
function updateGlobe() {
    if (!globe && !initGlobe()) return;

    // 이전 핀, 곡선, 라벨 지우기
    globe.markers.clear();
    globe.labelLayer.innerHTML = "";
    globe.pins = [];
    globe.travelers = [];

    const members = appState.members.filter(m => m.latitude !== null && m.longitude !== null);
    const me = members.find(m => m.is_me);

    members.forEach(member => {
        const position = latLonToVector(member.latitude, member.longitude, 1.01);

        // 핀 (작은 구)
        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(member.is_me ? 0.032 : 0.026, 16, 16),
            new THREE.MeshBasicMaterial({ color: PIN_COLOR_OFFLINE })
        );
        mesh.position.copy(position);
        globe.markers.add(mesh);

        // 라벨 (HTML이라 글자가 선명하고 번역도 쉬움)
        const label = createElement("div", "globe-label");
        if (member.is_me) label.classList.add("me");
        globe.labelLayer.appendChild(label);

        globe.pins.push({ member, mesh, label });

        // 나와 이 멤버를 잇는 곡선
        if (me && member !== me) addArc(me, member);
    });

    updateGlobeLabels();
    updateSun();

    // 다른 공간으로 바뀌었으면 멤버들이 잘 보이도록 가운데 맞춤
    if (globeSpaceId !== currentSpaceId()) {
        globeSpaceId = currentSpaceId();
        centerGlobe(members);
    }
}

// 두 도시를 잇는 곡선 (지구 표면을 따라가다가 가운데가 살짝 떠오름)
function addArc(from, to) {
    const start = latLonToVector(from.latitude, from.longitude);
    const end = latLonToVector(to.latitude, to.longitude);
    const angle = start.angleTo(end);

    if (angle < 0.01) return;   // 같은 도시면 곡선 없음

    const points = [];

    for (let i = 0; i <= 64; i++) {
        const t = i / 64;

        // 두 점 사이를 구 표면을 따라 이동 (slerp) + 높이
        const point = new THREE.Vector3()
            .copy(start).multiplyScalar(Math.sin((1 - t) * angle))
            .add(end.clone().multiplyScalar(Math.sin(t * angle)))
            .divideScalar(Math.sin(angle));

        const height = 1.01 + Math.sin(Math.PI * t) * angle * 0.18;
        points.push(point.normalize().multiplyScalar(height));
    }

    const curve = new THREE.CatmullRomCurve3(points);

    const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(100)),
        new THREE.LineBasicMaterial({ color: ARC_COLOR, transparent: true, opacity: 0.85 })
    );
    globe.markers.add(line);

    // 곡선 위를 오가는 작은 빛
    const traveler = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xFFF9E8 })
    );
    globe.markers.add(traveler);
    globe.travelers.push({ mesh: traveler, curve, t: Math.random() });
}

// 멤버들의 가운데 지점이 앞으로 오도록 돌리기
function centerGlobe(members) {
    if (members.length === 0) return;

    const sum = new THREE.Vector3();
    members.forEach(m => sum.add(latLonToVector(m.latitude, m.longitude)));
    sum.normalize();

    const lat = Math.asin(sum.y) * 180 / Math.PI;
    const theta = Math.atan2(sum.z, -sum.x);   // latLonToVector 의 경도 각도

    globe.group.rotation.set(lat * Math.PI / 180 * 0.8, Math.PI / 2 - theta, 0);
}

// 지금 시각의 햇빛 방향
function updateSun() {
    const { lat, lon } = getSunPosition();
    globe.sun.position.copy(latLonToVector(lat, lon, 10));
}


// -------------------------
// 라벨 내용 (이름, 기분, 현지 시간, 접속 상태)
// chat.js 에서 접속 상태가 바뀔 때, 기분을 바꿀 때도 호출
// -------------------------
function updateGlobeLabels() {
    if (!globe) return;

    globe.pins.forEach(pin => {
        const member = appState.members.find(m => m.id === pin.member.id) || pin.member;
        const presence = (typeof lastPresence !== "undefined" ? lastPresence : []).find(p => p.id === member.id);
        const online = presence ? presence.online : false;
        const mood = member.mood && MOODS[member.mood] ? MOODS[member.mood].emoji + " " : "";

        pin.label.innerHTML = "";
        pin.label.append(
            createElement("strong", null, mood + member.name),
            createElement("span", null, member.timezone ? formatTime(member.timezone) : "")
        );

        pin.label.classList.toggle("online", online);
        pin.mesh.material.color.setHex(online ? PIN_COLOR_ONLINE : PIN_COLOR_OFFLINE);
    });
}

// 현지 시간과 햇빛은 1분마다 갱신
setInterval(() => {
    if (globe && appState.space) {
        updateGlobeLabels();
        updateSun();
    }
}, 60 * 1000);

document.addEventListener("languagechange", () => setTimeout(updateGlobeLabels, 0));


// -------------------------
// 드래그해서 돌리기
// -------------------------
function setupDrag() {
    const canvas = globe.renderer.domElement;
    let lastX = 0;
    let lastY = 0;

    canvas.addEventListener("pointerdown", event => {
        globe.dragging = true;
        lastX = event.clientX;
        lastY = event.clientY;
        canvas.setPointerCapture(event.pointerId);
    });

    canvas.addEventListener("pointermove", event => {
        if (!globe.dragging) return;

        globe.group.rotation.y += (event.clientX - lastX) * 0.006;
        globe.group.rotation.x += (event.clientY - lastY) * 0.006;

        // 위아래로는 너무 많이 뒤집히지 않게
        globe.group.rotation.x = Math.max(-1.2, Math.min(1.2, globe.group.rotation.x));

        lastX = event.clientX;
        lastY = event.clientY;
    });

    const stop = () => {
        globe.dragging = false;
        globe.lastInteraction = Date.now();
    };

    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);
}


// -------------------------
// 매 프레임 그리기
// -------------------------
// (Three.js를 못 불러왔을 때 여기서 오류가 나지 않도록 확인)
const cameraDirection = window.THREE ? new THREE.Vector3() : null;
const worldPosition = window.THREE ? new THREE.Vector3() : null;

function animateGlobe() {
    requestAnimationFrame(animateGlobe);

    // 메인 화면이 안 보이거나 다른 탭이면 그리지 않음 (배터리 절약)
    if (document.hidden || globeBox.offsetParent === null) return;

    // 가만히 두면 천천히 회전 (드래그 후 3초 동안은 멈춤)
    if (!globe.dragging && Date.now() - globe.lastInteraction > 3000) {
        globe.group.rotation.y += 0.0012;
    }

    // 곡선 위의 빛 이동
    globe.travelers.forEach(traveler => {
        traveler.t = (traveler.t + 0.004) % 1;
        traveler.mesh.position.copy(traveler.curve.getPoint(traveler.t));
    });

    globe.renderer.render(globe.scene, globe.camera);
    placeLabels();
}

// 3D 핀 위치 → 화면 위치에 라벨 놓기 (지구 뒤쪽에 있으면 숨김)
function placeLabels() {
    const width = globeBox.clientWidth;
    const height = globeBox.clientHeight;

    cameraDirection.copy(globe.camera.position).normalize();

    globe.pins.forEach(pin => {
        pin.mesh.getWorldPosition(worldPosition);

        const facing = worldPosition.clone().normalize().dot(cameraDirection);
        pin.label.classList.toggle("behind", facing < 0.15);

        worldPosition.project(globe.camera);
        const x = (worldPosition.x + 1) / 2 * width;
        const y = (-worldPosition.y + 1) / 2 * height;

        pin.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, calc(-100% - 10px))`;
    });
}
