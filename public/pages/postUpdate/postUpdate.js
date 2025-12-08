// postUpdate.js
// 게시글 수정 페이지 로직
// - URL에서 postId를 읽어와 기존 게시글 데이터 로드
// - 제목과 내용만 수정 가능
// - PATCH 요청으로 게시글 업데이트

const UPDATE_ENDPOINT = "/posts";
const TIMEOUT_MS = 15000;

// Elements
const form = document.getElementById("post-form");
const contentEl = document.getElementById("post-content");
const titleEl = document.getElementById("post-title");
const errorEl = document.getElementById("error");
const successEl = document.getElementById("success");
const submitBtn = document.getElementById("submit-btn");
const cancelBtn = document.getElementById("cancel-btn");

/**
 * 현재 URL에서 postId를 추출한다.
 */
function getPostIdFromLocation() {
  const params = new URLSearchParams(window.location.search);
  return params.get("postId") || params.get("id");
}

/**
 * 현재 로그인한 사용자 정보를 조회한다.
 */
async function getCurrentUser() {
  if (!window.API || !API.ENDPOINTS || !API.ENDPOINTS.USERS_ME) {
    throw new Error("API 설정 누락");
  }

  const res = await fetch(API.url(API.ENDPOINTS.USERS_ME), {
    credentials: "include",
  });

  if (!res.ok) {
    if (res.status === 401) {
      alert("로그인이 필요합니다.");
      window.location.href = "/pages/login/login.html";
      throw new Error("인증 필요");
    }
    throw new Error(`사용자 정보 조회 실패: ${res.status}`);
  }

  return await res.json();
}

/**
 * 게시글 상세 정보를 조회한다.
 */
async function fetchPostDetail(postId) {
  if (!window.API || !API.url) {
    throw new Error("API 설정 누락");
  }

  const url = `${API.url(`/board/posts/${encodeURIComponent(postId)}`)}`;

  const res = await fetch(url, {
    credentials: "include",
  });

  if (!res.ok) {
    throw new Error(`게시글 조회 실패: ${res.status}`);
  }

  const response = await res.json();
  return response.data || response;
}

/**
 * 게시글을 업데이트한다.
 */
async function updatePost(postId, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(API.url(`${UPDATE_ENDPOINT}/${encodeURIComponent(postId)}`), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    throw new Error("네트워크 오류입니다. 서버와 CORS 설정을 확인하세요.");
  }
  clearTimeout(timer);
  
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const errorMessage = errorData.message || errorData.error || `수정 실패 (${res.status})`;
    throw new Error(errorMessage);
  }
  
  const ct = res.headers.get("content-type") || "";
  return ct.includes("application/json") ? (await res.json().catch(() => null)) : (await res.text().catch(() => ""));
}

// 페이지 로드 시 게시글 데이터 불러오기
document.addEventListener("DOMContentLoaded", async () => {
  const postId = getPostIdFromLocation();
  if (!postId) {
    errorEl.textContent = "잘못된 접근입니다. 게시글 ID가 없습니다.";
    setTimeout(() => {
      window.location.href = "/pages/board/board.html";
    }, 2000);
    return;
  }

  // 현재 사용자 정보 가져오기
  let currentUser = null;
  try {
    currentUser = await getCurrentUser();
  } catch (err) {
    console.error("[postUpdate] 사용자 정보 조회 실패:", err);
    errorEl.textContent = "로그인이 필요합니다.";
    setTimeout(() => {
      window.location.href = "/pages/login/login.html";
    }, 2000);
    return;
  }

  // 게시글 데이터 불러오기
  try {
    const post = await fetchPostDetail(postId);
    
    // 작성자 확인
    if (currentUser.id !== post.authorId) {
      errorEl.textContent = "본인이 작성한 게시글만 수정할 수 있습니다.";
      setTimeout(() => {
        window.location.href = `/pages/postView/postView.html?postId=${postId}`;
      }, 2000);
      return;
    }

    // 폼에 기존 데이터 채우기
    if (titleEl && post.title) {
      titleEl.value = post.title;
    }
    if (contentEl && post.content) {
      contentEl.value = post.content;
    }

    // 헤더의 뒤로가기 버튼 설정
    const headerPlaceholder = document.getElementById("header-placeholder");
    if (headerPlaceholder) {
      const headerScript = document.createElement("script");
      headerScript.type = "module";
      headerScript.textContent = `
        import { mountHeader } from "/component/header/insertHeader.js";
        (async () => {
          await mountHeader("header-placeholder", {
            addProfileMenu: true,
            addBackButton: true,
            backHref: "/pages/postView/postView.html?postId=${postId}",
          });
        })();
      `;
      document.body.appendChild(headerScript);
    }

  } catch (err) {
    console.error("[postUpdate] 게시글 조회 실패:", err);
    errorEl.textContent = err.message || "게시글 정보를 불러오지 못했습니다.";
    setTimeout(() => {
      window.location.href = "/pages/board/board.html";
    }, 2000);
  }
});

// 취소 버튼 클릭 이벤트
cancelBtn?.addEventListener("click", () => {
  const postId = getPostIdFromLocation();
  if (postId) {
    window.location.href = `/pages/postView/postView.html?postId=${postId}`;
  } else {
    window.location.href = "/pages/board/board.html";
  }
});

// 폼 제출 이벤트
form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";
  successEl.textContent = "";

  const postId = getPostIdFromLocation();
  if (!postId) {
    errorEl.textContent = "게시글 ID가 없습니다.";
    return;
  }

  const title = titleEl?.value.trim();
  if (!title) {
    errorEl.textContent = "제목을 입력해주세요.";
    titleEl?.focus();
    return;
  }

  if (title.length > 26) {
    errorEl.textContent = "제목은 최대 26글자까지 입력 가능합니다.";
    titleEl?.focus();
    return;
  }

  const content = contentEl?.value.trim();
  if (!content) {
    errorEl.textContent = "내용을 입력해주세요.";
    contentEl?.focus();
    return;
  }

  const prev = submitBtn?.textContent;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "수정 중...";
  }

  try {
    const payload = {
      title,
      content,
    };

    await updatePost(postId, payload);
    successEl.textContent = "게시글이 수정되었습니다.";
    
    // 성공 후 게시글 상세 페이지로 이동
    setTimeout(() => {
      window.location.href = `/pages/postView/postView.html?postId=${postId}`;
    }, 700);
  } catch (err) {
    console.error("[postUpdate] 게시글 수정 실패:", err);
    errorEl.textContent = err.message || "수정에 실패했습니다.";
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = prev || "수정 완료";
    }
  }
});

