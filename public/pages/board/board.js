const LIST_ENDPOINT = "/board/posts"; // connect this to listRecentPosts()

const listEl = document.getElementById('list');
const emptyEl = document.getElementById('empty');
const errorEl = document.getElementById('error');
let allPosts = [];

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

function showSkeletons(n = 5) {
  listEl.innerHTML = '';
  if (emptyEl) emptyEl.style.display = 'none';
  if (errorEl) errorEl.style.display = 'none';
  for (let i = 0; i < n; i++) {
    const sk = document.createElement('div');
    sk.className = 'skeleton';
    listEl.appendChild(sk);
  }
}

function renderList(items) {
  listEl.innerHTML = '';
  if (!items || items.length === 0) {
    emptyEl.style.display = 'block';
    return;
  }
  emptyEl.style.display = 'none';

  const frag = document.createDocumentFragment();
  items.forEach(p => {
    // 카드 전체를 링크로 만들기
    const item = document.createElement('a');
    item.className = 'item';
    item.href = `/pages/postView/postView.html?postId=${p.id}`;
    
    const meta = document.createElement('div');
    meta.className = 'meta';
    
    const title = document.createElement('h3');
    title.className = 'title';
    title.textContent = p.title;
    
    const subtitle = document.createElement('div');
    subtitle.className = 'subtitle';
    subtitle.innerHTML = `👤 ${p.authorNickname || '익명'}`;
    
    // 통계 정보 (조회수, 좋아요, 댓글)
    const stats = document.createElement('div');
    stats.className = 'stats';
    
    const viewStat = document.createElement('span');
    viewStat.className = 'stat-item';
    viewStat.innerHTML = `👁️ ${p.viewCount || 0}`;
    
    const likeStat = document.createElement('span');
    likeStat.className = 'stat-item';
    likeStat.innerHTML = `❤️ ${p.likeCount || 0}`;
    
    const commentStat = document.createElement('span');
    commentStat.className = 'stat-item';
    commentStat.innerHTML = `💬 ${p.commentsCount || 0}`;
    
    stats.appendChild(viewStat);
    stats.appendChild(likeStat);
    stats.appendChild(commentStat);
    
    const date = document.createElement('div');
    date.className = 'date';
    date.textContent = fmtDate(p.createdTime);

    meta.appendChild(title);
    meta.appendChild(subtitle);
    meta.appendChild(stats);
    meta.appendChild(date);
    
    item.appendChild(meta);
    frag.appendChild(item);
  });
  listEl.appendChild(frag);
}


/**
 * 백엔드에서 게시글 목록을 조회한다.
 * 각 게시글에는 작성자 프로필 이미지(authorProfilePicture)가 포함된다.
 */
async function fetchPosts() {
  if (!window.API || !API.url) {
    console.error('[board] API 설정을 찾을 수 없습니다.');
    throw new Error('API 설정 누락');
  }
  
  const res = await fetch(API.url(LIST_ENDPOINT), { credentials: 'include' });
  if (!res.ok) {
    throw new Error(`게시글을 불러오지 못했습니다. (${res.status})`);
  }
  
  const data = await res.json();
  if (!Array.isArray(data)) {
    throw new Error('서버 응답 형식이 올바르지 않습니다.');
  }
  
  // 각 게시글의 프로필 이미지 정보 확인 (디버깅용)
  console.log('[board] 게시글 목록 로드 완료:', data.length, '개');
  if (data.length > 0) {
    console.log('[board] 첫 번째 게시글 샘플:', {
      id: data[0].id,
      authorNickname: data[0].authorNickname,
      authorProfilePicture: data[0].authorProfilePicture
    });
  }
  
  return data;
}

(async function init() {
  showSkeletons(4);
  try {
    allPosts = await fetchPosts();
    renderList(allPosts);
  } catch (err) {
    listEl.innerHTML = '';
    errorEl.textContent = err.message || '목록을 불러오지 못했습니다.';
    errorEl.style.display = 'block';
  }
})();