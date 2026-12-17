// 안내 페이지 스타일 진입점. 글꼴 CSS를 모듈로 불러와 woff2 전용 변환(vite.config)을 거치게 함
// 빌드 시 CSS는 <link>로 추출되며, 이 스크립트 자체는 동작 코드 없음
import '@fontsource/gowun-dodum/400.css'
import '@fontsource/nanum-gothic-coding/400.css'
import '@fontsource/nanum-gothic-coding/700.css'
import './privacy.css'
import { applyUiTheme, readUiTheme } from './uiTheme'

applyUiTheme(readUiTheme())
