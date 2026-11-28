import { defineConfig } from 'vite'

// 主页（website/）是纯静态单页，不需要构建，这里只提供一个本地预览服务器：
//
//   pnpm serve:website
//
// 页面里的资源路径全部写成相对的（assets/...），所以部署到 GitHub Pages 的
// /lansend/ 子路径下也能正常加载，无需设置 base。
export default defineConfig({
  root: 'website',
  server: {
    port: 5174,
  },
})
