
// =========================
// 공유 게시판 (지금 보고 있는 공간의 글)
// =========================

const postForm = document.querySelector("#post-form");
const postContent = document.querySelector("#post-content");
const postImage = document.querySelector("#post-image");
const postLength = document.querySelector("#post-length");
const postSubmit = document.querySelector("#post-submit");
const postPreview = document.querySelector("#post-preview");
const postPreviewImage = document.querySelector("#post-preview-image");
const postList = document.querySelector("#post-list");
const postEmpty = document.querySelector("#post-empty");

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

// 마지막으로 불러온 글 목록 (언어를 바꿀 때 다시 그리기용)
let loadedPosts = [];


// 선택한 사진이 올바른지 확인
function isValidImage(file) {
    if (!file) return true;

    if (!file.type.startsWith("image/")) {
        alert(t("board.onlyImages"));
        return false;
    }

    if (file.size > MAX_IMAGE_SIZE) {
        alert(t("board.imageTooLarge"));
        return false;
    }

    return true;
}


// 글자 수 표시
postContent.addEventListener("input", function() {
    postLength.textContent = `${postContent.value.length} / 1000`;
});


// 사진 선택 시 미리보기
postImage.addEventListener("change", function() {
    const file = postImage.files[0];

    if (!file || !isValidImage(file)) {
        clearPostImage();
        return;
    }

    // 이전 미리보기 주소 정리
    if (postPreviewImage.src) URL.revokeObjectURL(postPreviewImage.src);

    postPreviewImage.src = URL.createObjectURL(file);
    postPreview.classList.remove("hidden");
});


// 미리보기 사진 빼기
function clearPostImage() {
    postImage.value = "";

    if (postPreviewImage.src) URL.revokeObjectURL(postPreviewImage.src);
    postPreviewImage.removeAttribute("src");
    postPreview.classList.add("hidden");
}

document.querySelector("#post-preview-remove").addEventListener("click", clearPostImage);


// 게시글 작성
postForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const content = postContent.value.trim();

    if (content === "") {
        alert(t("board.contentRequired"));
        return;
    }

    if (!isValidImage(postImage.files[0])) return;

    const formData = new FormData(postForm);
    formData.set("content", content);
    formData.append("space_id", currentSpaceId());

    postSubmit.disabled = true;

    try {
        const { ok, data } = await requestJson("./php/post.php?action=write", formData);

        if (ok) {
            postForm.reset();
            clearPostImage();
            postLength.textContent = "0 / 1000";

            loadPosts();
        } else {
            alert(errorText(data, "board.saveFailed"));
        }

    } catch (error) {
        console.error("게시글 작성 오류:", error);
        alert(t("common.serverError"));

    } finally {
        postSubmit.disabled = false;
    }
});


// 게시글 목록 불러오기
async function loadPosts() {
    const spaceId = currentSpaceId();
    if (!spaceId) return;

    try {
        const { ok, data } = await requestJson(`./php/post.php?action=list&space_id=${spaceId}`);

        // 불러오는 사이에 다른 공간으로 이동했으면 무시
        if (spaceId !== currentSpaceId()) return;

        if (!ok) {
            console.error(data.code);
            return;
        }

        loadedPosts = data.posts;
        renderPosts();

    } catch (error) {
        console.error("게시글 목록 오류:", error);
    }
}

function renderPosts() {
    postList.innerHTML = "";

    loadedPosts.forEach(post => {
        postList.appendChild(createPostCard(post));
    });

    postEmpty.classList.toggle("hidden", loadedPosts.length > 0);
}


// 게시판 비우기 (로그아웃, 공간 이동 시)
function clearPosts() {
    loadedPosts = [];
    postList.innerHTML = "";
    postEmpty.classList.add("hidden");
}


// 작성 시각을 보는 사람의 시간대와 언어로 표시
function formatPostDate(timestamp) {
    return new Intl.DateTimeFormat(getLocale(), {
        timeZone: (appState.me && appState.me.timezone) || undefined,
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(new Date(timestamp * 1000));
}


// 게시글 카드 만들기
function createPostCard(post) {
    const card = createElement("article", "post-card");
    if (post.is_mine) card.classList.add("mine");

    // 작성자 정보
    const header = createElement("div", "post-header");
    const avatar = createElement("div", "post-avatar", post.author.charAt(0));
    const meta = createElement("div", "post-meta");

    meta.append(
        createElement("span", "post-author", post.author),
        createElement("span", "post-date", formatPostDate(post.created_ts))
    );

    header.append(avatar, meta);

    // 내가 쓴 글이면 수정/삭제 버튼
    if (post.is_mine) {
        const buttons = createElement("div", "post-buttons");
        const editButton = createElement("button", "edit-button", t("common.edit"));
        const deleteButton = createElement("button", "delete-button", t("common.delete"));

        editButton.type = "button";
        deleteButton.type = "button";

        editButton.addEventListener("click", () => showEditForm(card, post));
        deleteButton.addEventListener("click", () => deletePost(post.id));

        buttons.append(editButton, deleteButton);
        header.appendChild(buttons);
    }

    card.appendChild(header);

    // 본문
    const body = createElement("div", "post-body");
    body.appendChild(createElement("p", "post-content", post.content));

    // 사진
    if (post.image) {
        const image = createElement("img", "post-image");
        image.src = post.image;
        image.alt = t("board.imageAlt", { name: post.author });
        image.loading = "lazy";
        image.addEventListener("click", () => openImageViewer(post.image));

        body.appendChild(image);
    }

    card.appendChild(body);

    return card;
}


// 게시글 수정 화면으로 바꾸기
function showEditForm(card, post) {
    const body = card.querySelector(".post-body");
    const buttons = card.querySelector(".post-buttons");

    buttons.classList.add("hidden");

    const form = createElement("form", "post-edit");

    const textarea = document.createElement("textarea");
    textarea.value = post.content;
    textarea.maxLength = 1000;
    textarea.required = true;

    // 사진 변경 옵션
    const options = createElement("div", "post-edit-options");

    const fileLabel = createElement("label", "file-label", post.image ? t("board.changePhoto") : t("board.addPhoto"));
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/jpeg,image/png,image/gif,image/webp";
    fileLabel.appendChild(fileInput);

    const fileName = createElement("span", "file-name");

    options.append(fileLabel, fileName);

    let removeCheck = null;

    if (post.image) {
        const removeLabel = createElement("label", "remove-check");
        removeCheck = document.createElement("input");
        removeCheck.type = "checkbox";
        removeLabel.append(removeCheck, t("board.removePhoto"));
        options.appendChild(removeLabel);
    }

    fileInput.addEventListener("change", function() {
        const file = fileInput.files[0];

        if (!isValidImage(file)) {
            fileInput.value = "";
            fileName.textContent = "";
            return;
        }

        fileName.textContent = file ? file.name : "";

        // 새 사진을 고르면 사진 삭제 체크는 해제
        if (file && removeCheck) removeCheck.checked = false;
    });

    // 저장 / 취소 버튼
    const editButtons = createElement("div", "post-edit-buttons");
    const cancelButton = createElement("button", "cancel-button", t("common.cancel"));
    const saveButton = createElement("button", "save-button", t("common.save"));

    cancelButton.type = "button";
    saveButton.type = "submit";

    editButtons.append(cancelButton, saveButton);

    form.append(textarea, options, editButtons);

    // 원래 내용 숨기고 수정 폼 보여주기
    body.classList.add("hidden");
    card.appendChild(form);
    textarea.focus();

    cancelButton.addEventListener("click", function() {
        form.remove();
        body.classList.remove("hidden");
        buttons.classList.remove("hidden");
    });

    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const content = textarea.value.trim();

        if (content === "") {
            alert(t("board.contentRequired"));
            return;
        }

        const formData = new FormData();
        formData.append("post_id", post.id);
        formData.append("content", content);

        if (fileInput.files[0]) {
            formData.append("image", fileInput.files[0]);
        }

        if (removeCheck && removeCheck.checked) {
            formData.append("remove_image", "1");
        }

        saveButton.disabled = true;

        try {
            const { ok, data } = await requestJson("./php/post.php?action=update", formData);

            if (ok) {
                loadPosts();
            } else {
                alert(errorText(data, "board.updateFailed"));
                saveButton.disabled = false;
            }

        } catch (error) {
            console.error("게시글 수정 오류:", error);
            alert(t("common.serverError"));
            saveButton.disabled = false;
        }
    });
}


// 게시글 삭제
async function deletePost(postId) {
    if (!confirm(t("board.confirmDelete"))) return;

    const formData = new FormData();
    formData.append("post_id", postId);

    try {
        const { ok, data } = await requestJson("./php/post.php?action=delete", formData);

        if (ok) {
            loadPosts();
        } else {
            alert(errorText(data, "board.deleteFailed"));
        }

    } catch (error) {
        console.error("게시글 삭제 오류:", error);
        alert(t("common.serverError"));
    }
}


// 사진 크게 보기
function openImageViewer(src) {
    const viewer = createElement("div", "image-viewer");
    const image = document.createElement("img");

    image.src = src;
    image.alt = "";

    viewer.appendChild(image);
    viewer.addEventListener("click", () => viewer.remove());

    document.body.appendChild(viewer);
}
