const BACKEND_BASE_URL = 'https://kimd02.space/api';
// const BACKEND_BASE_URL = 'http://localhost:8080/api';
window.API = {
  BASE_URL: BACKEND_BASE_URL,

  ENDPOINTS: {
    USERS_ME: '/users/me',
    LOGIN: '/users/login',
    LOGOUT: '/users/logout',
    SIGNUP: '/users/signup',
    EMAIL_DUP: '/users/check-email',
    NICK_DUP: '/users/check-nickname',
    IMAGE_UPLOAD: '/images/presigned-upload',
  },

  url(path) {
    return `${this.BASE_URL}${path}`;
  }
};
