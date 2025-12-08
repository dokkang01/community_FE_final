// === Backend config (wire later) ===
const CREATE_ENDPOINT = "/posts"; 
const TIMEOUT_MS = 15000;
const S3_BASE = "https://express-backend-roy.s3.ap-northeast-2.amazonaws.com/";

// Elements
const form = document.getElementById("post-form");
const contentEl = document.getElementById("post-content");
const titleEl = document.getElementById("post-title");
const errorEl = document.getElementById("error");
const successEl = document.getElementById("success");
const submitBtn = document.getElementById("submit-btn");
const uploadAreaEl = document.getElementById("upload-area");
const imageInputEl = document.getElementById("post-image");
const imagePreviewContainer = document.getElementById("image-preview-container");

// 업로드된 이미지 정보 저장 (key, file, previewUrl)
let uploadedImages = [];

async function createPost(payload){
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res;
  try{
    res = await fetch(API.url(CREATE_ENDPOINT), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  }catch(err){
    clearTimeout(timer);
    throw new Error("네트워크 오류입니다. 서버와 CORS 설정을 확인하세요.");
  }
  clearTimeout(timer);
  if(!res.ok){
    const msg = (await res.text().catch(()=>'')) || `작성 실패 (${res.status})`;
    throw new Error(msg);
  }
  const ct = res.headers.get("content-type")||"";
  return ct.includes("application/json") ? (await res.json().catch(()=>null)) : (await res.text().catch(()=>""));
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
 * 이미지 URL을 생성한다 (S3 key를 전체 URL로 변환)
 */
function buildImageUrl(key) {
  if (!key) return null;
  if (/^https?:\/\//.test(key)) return key;
  return S3_BASE.replace(/\/$/, "") + "/" + key.replace(/^\//, "");
}

/**
 * 이미지 프리뷰를 추가한다
 */
function addImagePreview(file, key) {
  const previewItem = document.createElement("div");
  previewItem.className = "preview-item";
  
  const img = document.createElement("img");
  img.src = URL.createObjectURL(file);
  img.alt = "이미지 미리보기";
  
  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "remove-btn";
  removeBtn.textContent = "×";
  removeBtn.setAttribute("aria-label", "이미지 제거");
  
  // 제거 버튼 클릭 이벤트
  removeBtn.addEventListener("click", () => {
    uploadedImages = uploadedImages.filter(img => img.key !== key);
    previewItem.remove();
    updateUploadAreaVisibility();
  });
  
  previewItem.appendChild(img);
  previewItem.appendChild(removeBtn);
  imagePreviewContainer.appendChild(previewItem);
}

/**
 * 업로드 영역 표시 여부 업데이트
 */
function updateUploadAreaVisibility() {
  if (uploadAreaEl) {
    if (uploadedImages.length > 0) {
      uploadAreaEl.style.display = "flex";
    } else {
      uploadAreaEl.style.display = "flex";
    }
  }
}

// === 이미지 업로드 이벤트 ===
if (uploadAreaEl && imageInputEl) {
  uploadAreaEl.addEventListener("click", () => {
    imageInputEl.click();
  });

  // 키보드 접근성
  uploadAreaEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      imageInputEl.click();
    }
  });

  imageInputEl.addEventListener("change", async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (!window.ImageUploader || typeof window.ImageUploader.uploadImage !== "function") {
      console.error("ImageUploader is not available");
      alert("이미지 업로드 모듈을 찾을 수 없습니다.");
      return;
    }

    // 여러 파일 처리
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      try {
        // 업로드 중 피드백
        uploadAreaEl.style.opacity = "0.7";

        // "POST" kind로 이미지 업로드
        const key = await window.ImageUploader.uploadImage("POST", file);
        
        // 업로드된 이미지 정보 저장
        uploadedImages.push({
          key: key,
          file: file,
          position: uploadedImages.length + 1
        });

        // 프리뷰 추가
        addImagePreview(file, key);

      } catch (err) {
        console.error("이미지 업로드 실패:", err);
        alert(`${file.name} 업로드에 실패했습니다: ${err.message || "알 수 없는 오류"}`);
      } finally {
        uploadAreaEl.style.opacity = "";
      }
    }

    // input 초기화 (같은 파일 다시 선택 가능하도록)
    imageInputEl.value = "";
    updateUploadAreaVisibility();
  });
}

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = ""; successEl.textContent = "";

  const title = titleEl?.value.trim();
  if (!title) { errorEl.textContent = "제목을 입력해주세요."; return; }

  const content = contentEl?.value.trim();
  if(!content){ errorEl.textContent = "내용을 입력해주세요."; return; }

  const prev = submitBtn?.textContent;
  if (submitBtn){ submitBtn.disabled = true; submitBtn.textContent = "업로드 중..."; }

  try{
    // 현재 로그인한 사용자 정보 가져오기
    const currentUser = await getCurrentUser();
    
    if (!currentUser || !currentUser.id) {
      throw new Error("사용자 정보를 가져올 수 없습니다. 다시 로그인해주세요.");
    }

    // 이미지 URL 배열 생성 (position 순서대로)
    const imageUrls = uploadedImages
      .sort((a, b) => a.position - b.position)
      .map(img => buildImageUrl(img.key))
      .filter(url => url !== null);

    const payload = {
      authorId: currentUser.id,
      title,
      content,
      postImage: imageUrls.length > 0 ? imageUrls : null, // 이미지가 있으면 배열, 없으면 null
    };

    await createPost(payload);
    successEl.textContent = "게시글이 업로드되었습니다.";
    setTimeout(()=>{ window.location.href = "/pages/board/board.html"; }, 700);
  }catch(err){
    errorEl.textContent = err.message || "작성에 실패했습니다.";
  }finally{
    if (submitBtn){ submitBtn.disabled = false; submitBtn.textContent = prev || "완료"; }
  }
});