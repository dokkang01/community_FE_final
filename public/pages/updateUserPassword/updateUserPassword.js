// 비밀번호 수정 페이지 로직
// - 현재 로그인한 사용자 정보 불러오기 (/users/me)
// - 비밀번호 유효성 검사 (signup.js와 동일한 규칙)
// - 비밀번호 확인 일치 검사
// - PATCH /users/{id}/password 로 비밀번호 변경

(function () {
  let passwordInput;
  let passwordConfirmInput;
  let pwHelpEl;
  let saveBtn;
  let currentUserId = null;

  /**
   * 비밀번호 유효성 검사
   */
  function validatePasswordValue(v) {
    if (!v) return { ok: false, msg: "*비밀번호를 입력해주세요" };
    if (v.length < 8 || v.length > 20) return { ok: false, msg: "*비밀번호는 8자 이상, 20자 이하여야 합니다." };
    const hasUpper = /[A-Z]/.test(v);
    const hasLower = /[a-z]/.test(v);
    const hasDigit = /\d/.test(v);
    const hasSpecial = /[^\w\s]/.test(v);
    if (!(hasUpper && hasLower && hasDigit && hasSpecial)) {
      return { ok: false, msg: "*대문자, 소문자, 숫자, 특수문자를 각각 최소 1개 포함해야 합니다." };
    }
    return { ok: true, msg: "" };
  }

  /**
   * 비밀번호 확인 검사
   */
  function validatePassword2Value(pw, pw2) {
    if (!pw2) return { ok: false, msg: "*비밀번호를 한번더 입력해주세요" };
    if (pw !== pw2) return { ok: false, msg: "*비밀번호가 다릅니다." };
    return { ok: true, msg: "" };
  }

  /**
   * 힌트 메시지 업데이트
   */
  function updateHint(helperEl, validation) {
    if (!helperEl) return;
    helperEl.textContent = validation.msg || "";
    helperEl.className = "hint";
    if (validation.msg) {
      if (validation.ok) {
        helperEl.classList.add("ok");
      } else {
        helperEl.classList.add("error");
      }
    }
  }

  /**
   * 현재 로그인한 사용자 정보 불러오기
   */
  async function loadCurrentUser() {
    if (!window.API || !API.ENDPOINTS || !API.ENDPOINTS.USERS_ME) {
      console.error("[updateUserPassword] API 설정을 찾을 수 없습니다.");
      alert("API 설정을 찾을 수 없습니다.");
      window.location.href = "/pages/login/login.html";
      return;
    }

    try {
      const res = await fetch(API.url(API.ENDPOINTS.USERS_ME), {
        credentials: "include",
      });

      if (res.status === 401) {
        alert("로그인이 필요합니다.");
        window.location.href = "/pages/login/login.html";
        return;
      }

      if (!res.ok) {
        console.error("[updateUserPassword] /users/me 요청 실패", res.status);
        alert("사용자 정보를 불러올 수 없습니다.");
        return;
      }

      const user = await res.json();
      currentUserId = user.id;

      if (!currentUserId) {
        alert("사용자 정보를 불러올 수 없습니다.");
        window.location.href = "/pages/login/login.html";
        return;
      }
    } catch (e) {
      console.error("[updateUserPassword] 사용자 정보 로드 중 오류", e);
      alert("사용자 정보를 불러오는 중 오류가 발생했습니다.");
      window.location.href = "/pages/login/login.html";
    }
  }

  /**
   * 비밀번호 변경 API 호출
   */
  async function updatePassword() {
    if (!currentUserId) {
      alert("사용자 정보를 불러올 수 없습니다.");
      return;
    }

    const password = passwordInput.value.trim();
    const passwordConfirm = passwordConfirmInput.value.trim();

    // 유효성 검사
    const pwValidation = validatePasswordValue(password);
    if (!pwValidation.ok) {
      updateHint(pwHelpEl, pwValidation);
      passwordInput.focus();
      return;
    }

    const pw2Validation = validatePassword2Value(password, passwordConfirm);
    if (!pw2Validation.ok) {
      updateHint(pwHelpEl, pw2Validation);
      passwordConfirmInput.focus();
      return;
    }

    // 모든 검사 통과
    updateHint(pwHelpEl, { ok: true, msg: "" });

    // 버튼 비활성화
    saveBtn.disabled = true;
    const originalText = saveBtn.textContent;
    saveBtn.textContent = "변경 중...";

    try {
      const res = await fetch(API.url(`/users/${currentUserId}/password`), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          newPassword: password,
          passwordCheck: passwordConfirm,
        }),
      });

      if (res.status === 401) {
        alert("로그인이 필요합니다.");
        window.location.href = "/pages/login/login.html";
        return;
      }

      if (res.status === 403) {
        alert("비밀번호를 변경할 권한이 없습니다.");
        return;
      }

      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage = "비밀번호 변경에 실패했습니다.";
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.message || errorMessage;
        } catch (e) {
          // JSON 파싱 실패 시 텍스트 그대로 사용
          if (errorText) {
            errorMessage = errorText;
          }
        }
        updateHint(pwHelpEl, { ok: false, msg: errorMessage });
        return;
      }

      // 성공
      alert("비밀번호가 변경되었습니다.");
      // 입력 필드 초기화
      passwordInput.value = "";
      passwordConfirmInput.value = "";
      updateHint(pwHelpEl, { ok: true, msg: "" });
      
      // 게시판으로 이동
      setTimeout(() => {
        window.location.href = "/pages/board/board.html";
      }, 500);

    } catch (e) {
      console.error("[updateUserPassword] 비밀번호 변경 중 오류", e);
      updateHint(pwHelpEl, { ok: false, msg: "비밀번호 변경 중 오류가 발생했습니다." });
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = originalText;
    }
  }

  /**
   * 초기화
   */
  function init() {
    passwordInput = document.getElementById("password");
    passwordConfirmInput = document.getElementById("passwordConfirm");
    pwHelpEl = document.getElementById("pwHelp");
    saveBtn = document.getElementById("saveBtn");

    if (!passwordInput || !passwordConfirmInput || !saveBtn) {
      console.error("[updateUserPassword] 필수 요소를 찾을 수 없습니다.");
      return;
    }

    // 비밀번호 입력 시 실시간 검사
    passwordInput.addEventListener("input", () => {
      const password = passwordInput.value.trim();
      const passwordConfirm = passwordConfirmInput.value.trim();
      
      if (password) {
        const validation = validatePasswordValue(password);
        updateHint(pwHelpEl, validation);
      } else {
        updateHint(pwHelpEl, { ok: true, msg: "" });
      }
      
      // 비밀번호 확인도 입력되어 있으면 일치 검사
      if (passwordConfirm) {
        const pw2Validation = validatePassword2Value(password, passwordConfirm);
        if (!pw2Validation.ok) {
          updateHint(pwHelpEl, pw2Validation);
        }
      }
    });

    // 비밀번호 확인 입력 시 실시간 검사
    passwordConfirmInput.addEventListener("input", () => {
      const password = passwordInput.value.trim();
      const passwordConfirm = passwordConfirmInput.value.trim();
      
      if (passwordConfirm) {
        const pw2Validation = validatePassword2Value(password, passwordConfirm);
        updateHint(pwHelpEl, pw2Validation);
      } else {
        updateHint(pwHelpEl, { ok: true, msg: "" });
      }
    });

    // 저장 버튼 클릭
    saveBtn.addEventListener("click", updatePassword);

    // Enter 키로도 제출 가능
    passwordInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        passwordConfirmInput.focus();
      }
    });

    passwordConfirmInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        updatePassword();
      }
    });

    // 사용자 정보 로드
    loadCurrentUser();
  }

  // DOMContentLoaded 시 초기화
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

