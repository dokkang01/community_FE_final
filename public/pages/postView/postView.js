// postView.js
// 게시글 상세 페이지 로직
// - 쿼리스트링에서 postId를 읽어와 게시글 상세 조회
// - 작성자 프로필 이미지 표시

/**
 * 현재 URL에서 postId를 추출한다.
 * 예: postView.html?postId=1 또는 ?id=1
 */
function getPostIdFromLocation() {
  const params = new URLSearchParams(window.location.search);
  return params.get("postId") || params.get("id");
}

/**
 * 프로필 이미지 URL을 반환한다.
 * - URL이 없거나 비어있으면 기본 이미지 사용
 * - 전체 URL(http:// 또는 https://로 시작)이면 그대로 사용
 * - S3 key인 경우 S3 base URL을 붙여서 반환
 */
function avatarUrl(url, nickname) {
  const DEFAULT_AVATAR = '/assets/images/user.png';
  const S3_BASE = 'https://express-backend-roy.s3.ap-northeast-2.amazonaws.com/';
  
  if (!url || url.trim() === '') {
    return DEFAULT_AVATAR;
  }
  
  // 이미 전체 URL인 경우 그대로 반환
  if (/^https?:\/\//.test(url)) {
    return url;
  }
  
  // S3 key인 경우 base URL을 붙여서 반환
  return S3_BASE.replace(/\/$/, '') + '/' + url.replace(/^\//, '');
}

/**
 * 날짜를 포맷팅한다.
 */
function fmtDate(iso) {
  try {
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day} ${hh}:${mm}`;
  } catch {
    return iso;
  }
}

/**
 * 게시글 상세 정보를 화면에 바인딩한다.
 * @param {Object} post - 게시글 데이터
 * @param {number|null} currentUserId - 현재 로그인한 사용자 ID
 */
function renderPost(post, currentUserId = null) {
  if (!post) return;

  const titleEl = document.getElementById("post-title");
  const nicknameEl = document.getElementById("author-nickname");
  const createdAtEl = document.getElementById("created-at");
  const contentBody = document.querySelector(".content-body");
  const authorAvatarEl = document.getElementById("author-avatar");
  const editBtn = document.querySelector(".btn-edit");
  const deleteBtn = document.querySelector(".btn-delete");

  if (titleEl && post.title) {
    titleEl.textContent = post.title;
  }

  if (nicknameEl && post.authorNickname) {
    nicknameEl.textContent = post.authorNickname;
  }

  if (createdAtEl && post.createdTime) {
    const formattedDate = fmtDate(post.createdTime);
    createdAtEl.textContent = formattedDate;
    createdAtEl.setAttribute("datetime", post.createdTime);
  }

  if (contentBody) {
    contentBody.innerHTML = '';
    
    // 디버깅: renderPost에서 받은 post 객체 확인
    console.log("[postView] renderPost 호출됨, post 객체:", post);
    console.log("[postView] post.content 값:", post.content);
    console.log("[postView] post.content 타입:", typeof post.content);
    
    // content 필드 확인 (다양한 가능한 필드명 체크)
    const content = post.content || post.body || post.text || '';
    
    console.log("[postView] 최종 content 값:", content);
    console.log("[postView] content가 비어있는가?", !content || content.trim() === '');
    
    if (content && String(content).trim() !== '') {
      // 줄바꿈을 <br>로 변환하여 표시
      const contentText = String(content)
        .replace(/\r\n/g, '<br>')
        .replace(/\r/g, '<br>')
        .replace(/\n/g, '<br>');
      
      console.log("[postView] 변환된 contentText:", contentText.substring(0, 100));
      
      const p = document.createElement('p');
      p.innerHTML = contentText;
      contentBody.appendChild(p);
      
      console.log("[postView] 내용이 성공적으로 표시되었습니다.");
    } else {
      // 내용이 없는 경우
      const p = document.createElement('p');
      p.textContent = '내용이 없습니다.';
      p.style.color = 'var(--fg-muted)';
      p.style.fontStyle = 'italic';
      contentBody.appendChild(p);
      console.warn("[postView] 게시글 내용이 없습니다. post 객체 전체:", JSON.stringify(post, null, 2));
    }
    
    // 게시글 이미지 렌더링
    console.log("[postView] renderPost - 이미지 체크 시작");
    console.log("[postView] post.images 값:", post.images);
    console.log("[postView] post.images 타입:", typeof post.images);
    console.log("[postView] post.images가 배열인가?", Array.isArray(post.images));
    
    if (post.images && Array.isArray(post.images) && post.images.length > 0) {
      console.log("[postView] 게시글 이미지 발견:", post.images.length, "개");
      console.log("[postView] 이미지 배열 전체:", JSON.stringify(post.images, null, 2));
      
      // position 순서대로 정렬
      const sortedImages = [...post.images].sort((a, b) => {
        const posA = a.position !== undefined ? a.position : 0;
        const posB = b.position !== undefined ? b.position : 0;
        return posA - posB;
      });
      
      console.log("[postView] 정렬된 이미지:", sortedImages);
      
      sortedImages.forEach((img, index) => {
        console.log(`[postView] 이미지 ${index + 1} 처리 시작:`, img);
        
        // 이미지 URL 처리 (S3 key일 경우 전체 URL로 변환)
        let imageUrl = img.url || img.imageUrl || '';
        
        console.log(`[postView] 이미지 ${index + 1} 원본 URL:`, imageUrl);
        
        // S3 key인 경우 전체 URL로 변환
        if (imageUrl && !/^https?:\/\//.test(imageUrl)) {
          const S3_BASE = 'https://express-backend-roy.s3.ap-northeast-2.amazonaws.com/';
          imageUrl = S3_BASE.replace(/\/$/, '') + '/' + imageUrl.replace(/^\//, '');
          console.log(`[postView] 이미지 ${index + 1} S3 URL 변환:`, imageUrl);
        }
        
        console.log(`[postView] 이미지 ${index + 1} 최종 URL:`, imageUrl);
        
        if (!imageUrl || imageUrl.trim() === '') {
          console.warn(`[postView] 이미지 ${index + 1}의 URL이 없습니다.`);
          return;
        }
        
        // 이미지 컨테이너 생성
        const imageContainer = document.createElement('div');
        imageContainer.className = 'post-image-container';
        
        const imgEl = document.createElement('img');
        imgEl.src = imageUrl;
        imgEl.alt = `게시글 이미지 ${index + 1}`;
        imgEl.className = 'post-image';
        imgEl.loading = 'lazy'; // 지연 로딩
        
        // 이미지 로드 성공 로그
        imgEl.onload = function() {
          console.log(`[postView] 이미지 ${index + 1} 로드 성공:`, imageUrl);
        };
        
        // 이미지 로드 에러 처리
        imgEl.onerror = function() {
          console.error(`[postView] 이미지 ${index + 1} 로드 실패:`, imageUrl);
          this.style.display = 'none';
          const errorMsg = document.createElement('p');
          errorMsg.className = 'image-error';
          errorMsg.textContent = '이미지를 불러올 수 없습니다.';
          errorMsg.style.color = 'var(--fg-muted)';
          errorMsg.style.fontSize = '14px';
          errorMsg.style.textAlign = 'center';
          errorMsg.style.padding = '16px';
          imageContainer.appendChild(errorMsg);
        };
        
        imageContainer.appendChild(imgEl);
        contentBody.appendChild(imageContainer);
        console.log(`[postView] 이미지 ${index + 1} DOM에 추가 완료`);
      });
      
      console.log("[postView] 모든 이미지 렌더링 완료");
    } else {
      console.log("[postView] 게시글에 이미지가 없습니다.", {
        hasImages: !!post.images,
        isArray: Array.isArray(post.images),
        length: post.images?.length || 0
      });
    }
  }

  // 작성자 프로필 이미지 설정
  if (authorAvatarEl && post.authorNickname) {
    authorAvatarEl.src = avatarUrl(post.authorProfilePicture, post.authorNickname);
    authorAvatarEl.alt = `${post.authorNickname}의 프로필 이미지`;
    authorAvatarEl.onerror = function() {
      this.src = '/assets/images/user.png';
    };
  }

  // 댓글 수 표시
  const commentCountEl = document.getElementById("comment-count");
  if (commentCountEl && post.comments && Array.isArray(post.comments)) {
    commentCountEl.textContent = String(post.comments.length);
  }

  // 조회수 표시
  const viewCountEl = document.getElementById("view-count");
  if (viewCountEl) {
    const viewCount = post.viewCount !== undefined ? post.viewCount : 0;
    viewCountEl.textContent = String(viewCount);
  }

  // 좋아요 수 및 상태 표시
  const likeCountEl = document.getElementById("like-count");
  const likeCardEl = document.getElementById("like-card");
  
  if (likeCountEl) {
    const likeCount = post.likeCount !== undefined ? post.likeCount : 0;
    likeCountEl.textContent = String(likeCount);
  }
  
  if (likeCardEl) {
    // 좋아요 상태에 따라 스타일 적용
    if (post.isLiked) {
      likeCardEl.classList.add('liked');
    } else {
      likeCardEl.classList.remove('liked');
    }
  }

  // 작성자 확인 및 수정/삭제 버튼 표시
  const isAuthor = currentUserId !== null && post.authorId !== undefined && 
                   Number(currentUserId) === Number(post.authorId);
  
  if (editBtn) {
    if (isAuthor) {
      editBtn.style.display = 'inline-block';
      // 기존 이벤트 리스너 제거 후 새로 추가 (중복 방지)
      const newEditBtn = editBtn.cloneNode(true);
      editBtn.parentNode.replaceChild(newEditBtn, editBtn);
      newEditBtn.addEventListener('click', () => {
        window.location.href = `/pages/postUpdate/postUpdate.html?postId=${post.id}`;
      });
    } else {
      editBtn.style.display = 'none';
    }
  }
  
  if (deleteBtn) {
    if (isAuthor) {
      deleteBtn.style.display = 'inline-block';
      // 기존 이벤트 리스너 제거 후 새로 추가 (중복 방지)
      const newDeleteBtn = deleteBtn.cloneNode(true);
      deleteBtn.parentNode.replaceChild(newDeleteBtn, deleteBtn);
      
      newDeleteBtn.addEventListener('click', async () => {
        // 삭제 확인
        const confirmed = confirm('정말로 이 레시피를 삭제하시겠습니까?\n삭제된 게시글은 복구할 수 없습니다.');
        if (!confirmed) {
          return;
        }

        // 삭제 진행 중 표시
        const originalText = newDeleteBtn.textContent;
        newDeleteBtn.disabled = true;
        newDeleteBtn.textContent = '삭제 중...';
        newDeleteBtn.style.opacity = '0.6';

        try {
          await deletePost(post.id);
          alert('게시글이 삭제되었습니다.');
          // 게시판으로 리다이렉트
          window.location.href = '/pages/board/board.html';
        } catch (err) {
          console.error('[postView] 게시글 삭제 중 오류:', err);
          alert(err.message || '게시글 삭제에 실패했습니다. 잠시 후 다시 시도해주세요.');
          
          // 버튼 상태 복원
          newDeleteBtn.disabled = false;
          newDeleteBtn.textContent = originalText;
          newDeleteBtn.style.opacity = '';
        }
      });
    } else {
      deleteBtn.style.display = 'none';
    }
  }
}

/**
 * 댓글 목록을 화면에 렌더링한다.
 */
function renderComments(comments) {
  if (!comments || !Array.isArray(comments)) return;

  const commentListEl = document.querySelector(".comment-list");
  if (!commentListEl) return;

  commentListEl.innerHTML = '';

  if (comments.length === 0) {
    const li = document.createElement('li');
    li.className = 'comment-item';
    li.textContent = '댓글이 없습니다.';
    li.style.textAlign = 'center';
    li.style.color = 'var(--fg-muted)';
    commentListEl.appendChild(li);
    return;
  }

  comments.forEach(comment => {
    const li = document.createElement('li');
    li.className = 'comment-item';

    const meta = document.createElement('div');
    meta.className = 'comment-meta';

    const avatar = document.createElement('img');
    avatar.className = 'comment-avatar';
    avatar.src = avatarUrl(comment.authorProfilePicture, comment.authorNickname);
    avatar.alt = `${comment.authorNickname || '작성자'}의 프로필 이미지`;
    avatar.onerror = function() {
      this.src = '/assets/images/user.png';
    };

    const author = document.createElement('span');
    author.className = 'comment-author';
    author.textContent = comment.authorNickname || '';

    const time = document.createElement('time');
    time.className = 'comment-time';
    if (comment.createdTime) {
      const formattedDate = fmtDate(comment.createdTime);
      time.textContent = formattedDate;
      time.setAttribute("datetime", comment.createdTime);
    }

    meta.appendChild(avatar);
    meta.appendChild(author);
    meta.appendChild(time);

    const text = document.createElement('p');
    text.className = 'comment-text';
    text.textContent = comment.content || '';

    li.appendChild(meta);
    li.appendChild(text);
    commentListEl.appendChild(li);
  });
}

/**
 * 현재 로그인한 사용자 정보를 조회한다.
 */
async function getCurrentUser() {
  if (!window.API || !API.ENDPOINTS || !API.ENDPOINTS.USERS_ME) {
    throw new Error("API 설정 누락");
  }

  const url = API.url(API.ENDPOINTS.USERS_ME);
  console.log("[postView] getCurrentUser 호출:", url);

  try {
    const res = await fetch(url, {
      credentials: "include",
    });

    console.log("[postView] /users/me 응답 상태:", res.status, res.statusText);

    if (!res.ok) {
      // 401은 비로그인 상태를 의미하므로 예외를 던지되 리다이렉트는 하지 않음
      // (게시글은 비로그인 사용자도 볼 수 있어야 함)
      if (res.status === 401) {
        console.log("[postView] 401 응답: 비로그인 상태 또는 토큰 만료");
        throw new Error("인증 필요");
      }
      
      const errorText = await res.text().catch(() => "");
      console.error("[postView] /users/me 요청 실패:", res.status, errorText);
      throw new Error(`사용자 정보 조회 실패: ${res.status}`);
    }

    const userData = await res.json();
    console.log("[postView] 사용자 정보 조회 성공:", userData);
    return userData;
  } catch (err) {
    // 네트워크 에러나 기타 에러도 처리
    if (err.message === "인증 필요") {
      throw err; // 인증 필요 에러는 그대로 전달
    }
    console.error("[postView] getCurrentUser 에러:", err);
    throw err;
  }
}

/**
 * 게시글을 삭제한다.
 * 엔드포인트는 DELETE /api/posts/{postId}
 */
async function deletePost(postId) {
  if (!window.API || !API.url) {
    throw new Error("API 설정 누락");
  }

  const url = API.url(`/posts/${encodeURIComponent(postId)}`);

  const res = await fetch(url, {
    method: "DELETE",
    credentials: "include",
  });

  if (!res.ok) {
    if (res.status === 401) {
      throw new Error("로그인이 필요합니다.");
    }
    if (res.status === 403) {
      throw new Error("게시글을 삭제할 권한이 없습니다.");
    }
    if (res.status === 404) {
      throw new Error("게시글을 찾을 수 없습니다.");
    }
    
    const errorText = await res.text().catch(() => "");
    let errorMessage = "게시글 삭제에 실패했습니다.";
    try {
      const errorJson = JSON.parse(errorText);
      errorMessage = errorJson.message || errorMessage;
    } catch (e) {
      if (errorText) {
        errorMessage = errorText;
      }
    }
    throw new Error(errorMessage);
  }

  // 204 No Content 또는 200 OK 모두 성공으로 처리
  return true;
}

/**
 * 댓글을 생성한다.
 * 엔드포인트는 /api/posts/{postId}/comments
 */
async function createComment(postId, authorId, content) {
  if (!window.API || !API.url) {
    throw new Error("API 설정 누락");
  }

  const url = `${API.url(`/posts/${encodeURIComponent(postId)}/comments`)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({
      authorId: authorId,
      content: content.trim(),
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const errorMessage = errorData.message || errorData.error || `댓글 작성 실패: ${res.status}`;
    throw new Error(errorMessage);
  }

  return await res.json();
}

/**
 * 백엔드에서 게시글 상세를 조회한다.
 * 엔드포인트는 /api/board/posts/{id}
 */
async function fetchPostDetail(postId, userId = null) {
  if (!window.API || !API.url) {
    console.error("[postView] API 설정을 찾을 수 없습니다.");
    throw new Error("API 설정 누락");
  }

  let url = `${API.url(`/board/posts/${encodeURIComponent(postId)}`)}`;
  if (userId) {
    url += `?userId=${encodeURIComponent(userId)}`;
  }

  console.log("[postView] fetchPostDetail 호출:", url);

  const res = await fetch(url, {
    credentials: "include",
  });

  console.log("[postView] fetchPostDetail 응답 상태:", res.status, res.statusText);

  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    console.error("[postView] 게시글 조회 실패:", res.status, errorText);
    throw new Error(`게시글 조회 실패: ${res.status}`);
  }

  const response = await res.json();
  
  // 디버깅: 전체 응답 구조 확인
  console.log("[postView] 전체 API 응답:", response);
  
  // API 응답 구조: { message: "post_detail", data: PostDetailResponse }
  const postData = response.data || response;
  
  // 디버깅: 파싱된 게시글 데이터 확인
  console.log("[postView] 파싱된 게시글 데이터:", postData);
  console.log("[postView] 게시글 필드들:", {
    id: postData.id,
    title: postData.title,
    content: postData.content,
    hasContent: !!postData.content,
    contentType: typeof postData.content,
    contentLength: postData.content?.length || 0,
    contentPreview: postData.content ? String(postData.content).substring(0, 100) : "없음",
    hasImages: !!postData.images,
    imagesType: typeof postData.images,
    imagesIsArray: Array.isArray(postData.images),
    imagesLength: Array.isArray(postData.images) ? postData.images.length : 0,
    allKeys: Object.keys(postData)
  });
  
  // 이미지 데이터 상세 로깅
  if (postData.images) {
    console.log("[postView] 이미지 데이터 상세:", JSON.stringify(postData.images, null, 2));
    if (Array.isArray(postData.images)) {
      postData.images.forEach((img, idx) => {
        console.log(`[postView] 이미지 ${idx + 1}:`, {
          id: img.id,
          url: img.url,
          imageUrl: img.imageUrl,
          position: img.position,
          allKeys: Object.keys(img)
        });
      });
    }
  } else {
    console.log("[postView] postData.images가 없거나 null입니다.");
  }
  
  return postData;
}

/**
 * 게시글 좋아요 토글
 */
async function toggleLike(postId, userId) {
  if (!window.API || !API.url) {
    throw new Error("API 설정 누락");
  }

  const url = `${API.url(`/posts/${encodeURIComponent(postId)}/likes`)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({
      userId: userId,
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const errorMessage = errorData.message || errorData.error || `좋아요 처리 실패: ${res.status}`;
    throw new Error(errorMessage);
  }

  return await res.json();
}

/**
 * 게시글과 댓글을 다시 불러와서 화면을 갱신한다.
 */
async function refreshPostAndComments(postId, userId = null) {
  try {
    const post = await fetchPostDetail(postId, userId);
    renderPost(post, userId); // userId 전달
    if (post.comments) {
      renderComments(post.comments);
    }
  } catch (err) {
    console.error("[postView] 게시글 갱신 중 오류:", err);
    alert("게시글 정보를 불러오지 못했습니다.");
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const postId = getPostIdFromLocation();
  if (!postId) {
    console.error("[postView] URL에 postId가 없습니다.");
    alert("잘못된 접근입니다. 게시글 정보를 불러올 수 없습니다.");
    window.location.href = "/pages/board/board.html";
    return;
  }

  let currentUserId = null;
  try {
    // 현재 사용자 정보 가져오기
    const currentUser = await getCurrentUser();
    currentUserId = currentUser?.id || null;
    console.log("[postView] 현재 사용자 ID:", currentUserId);
  } catch (err) {
    console.warn("[postView] 사용자 정보를 가져올 수 없습니다. (비로그인 상태일 수 있음)", err);
    // 비로그인 상태로 계속 진행 (게시글은 볼 수 있어야 함)
  }

  let postData = null;
  try {
    console.log("[postView] 게시글 상세 조회 시작, postId:", postId, "userId:", currentUserId);
    postData = await fetchPostDetail(postId, currentUserId);
    console.log("[postView] 게시글 상세 조회 성공");
    renderPost(postData, currentUserId); // currentUserId 전달
    if (postData.comments) {
      renderComments(postData.comments);
    }
  } catch (err) {
    console.error("[postView] 게시글 상세 조회 중 오류:", err);
    // 401 에러인 경우 특별 처리
    if (err.message && err.message.includes("401")) {
      console.error("[postView] 401 에러: 인증 문제. 쿠키 확인 필요");
      // 게시글 조회는 비로그인도 가능해야 하므로, 인증 없이 다시 시도
      try {
        console.log("[postView] 인증 없이 게시글 조회 재시도");
        postData = await fetchPostDetail(postId, null);
        renderPost(postData, null);
        if (postData.comments) {
          renderComments(postData.comments);
        }
        return;
      } catch (retryErr) {
        console.error("[postView] 재시도도 실패:", retryErr);
      }
    }
    alert("게시글 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.");
    window.location.href = "/pages/board/board.html";
    return;
  }

  // 좋아요 버튼 기능 초기화
  const likeCardEl = document.getElementById("like-card");
  if (likeCardEl && currentUserId) {
    likeCardEl.addEventListener("click", async () => {
      // 클릭 애니메이션
      likeCardEl.style.transform = "scale(0.95)";
      setTimeout(() => {
        likeCardEl.style.transform = "";
      }, 150);

      try {
        const response = await toggleLike(postId, currentUserId);
        
        // 좋아요 수 업데이트
        const likeCountEl = document.getElementById("like-count");
        if (likeCountEl) {
          likeCountEl.textContent = String(response.likeCount);
        }
        
        // 좋아요 상태 업데이트
        if (response.isLiked) {
          likeCardEl.classList.add('liked');
        } else {
          likeCardEl.classList.remove('liked');
        }
      } catch (err) {
        console.error("[postView] 좋아요 처리 중 오류:", err);
        alert(err.message || "좋아요 처리에 실패했습니다. 잠시 후 다시 시도해주세요.");
      }
    });

    // 키보드 접근성 (Enter 키로도 클릭 가능)
    likeCardEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        likeCardEl.click();
      }
    });
  } else if (likeCardEl && !currentUserId) {
    // 로그인하지 않은 경우 클릭 시 로그인 페이지로 이동
    likeCardEl.addEventListener("click", () => {
      if (confirm("좋아요 기능을 사용하려면 로그인이 필요합니다. 로그인 페이지로 이동하시겠습니까?")) {
        window.location.href = "/pages/login/login.html";
      }
    });
  }

  // 댓글 작성 기능 초기화
  const commentInput = document.getElementById("comment-input");
  const commentSubmitBtn = document.querySelector(".comment-submit");

  if (commentSubmitBtn && commentInput) {
    commentSubmitBtn.addEventListener("click", async () => {
      const content = commentInput.value.trim();
      
      if (!content) {
        alert("댓글 내용을 입력해주세요.");
        commentInput.focus();
        return;
      }

      // 버튼 비활성화
      commentSubmitBtn.disabled = true;
      commentSubmitBtn.textContent = "등록 중...";

      try {
        // 현재 사용자 정보 가져오기
        const currentUser = await getCurrentUser();
        
        if (!currentUser || !currentUser.id) {
          throw new Error("사용자 정보를 가져올 수 없습니다.");
        }

        // 댓글 작성
        await createComment(postId, currentUser.id, content);

        // 성공 시 입력 필드 초기화
        commentInput.value = "";

        // 게시글과 댓글 목록 새로고침
        await refreshPostAndComments(postId, currentUser.id);
      } catch (err) {
        console.error("[postView] 댓글 작성 중 오류:", err);
        alert(err.message || "댓글 작성에 실패했습니다. 잠시 후 다시 시도해주세요.");
      } finally {
        // 버튼 다시 활성화
        commentSubmitBtn.disabled = false;
        commentSubmitBtn.textContent = "등록";
      }
    });

    // Enter 키로도 댓글 작성 가능 (Shift+Enter는 줄바꿈)
    commentInput.addEventListener("keydown", async (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        commentSubmitBtn.click();
      }
    });
  }
});

