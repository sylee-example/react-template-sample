// 커밋 메시지 규칙: '<type>: <설명>' (예: 'feat: 검색 영역 추가')
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // 한글 설명이 'AG Grid', 'README' 같은 영문으로 시작해도 허용
    'subject-case': [0],
  },
};
