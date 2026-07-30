# 游走（Youzou）

一个用于旅游场景的智能行程规划平台演示：

- 输入想去景点，自动生成多条可选路线
- 综合预算、时间、体力和兴趣进行排期
- 提供景点历史文化信息、地图导航和短视频发现入口
- 支持路线分享、点赞、打分与“最受喜爱”推荐机制

## 本地启动

```bash
npm install
npm run dev
```

`npm run dev` 会同时启动：
- 前端：Vite (`http://localhost:5173`)
- 后端代理：Amap Proxy (`http://localhost:8787`)

## 高德地图配置

项目通过 Vite 环境变量读取高德配置，不在源码中硬编码密钥。

1. 复制 `.env.example` 为 `.env.local`
2. 填入你的高德配置：

```env
VITE_AMAP_KEY=前端JS_API_Key
VITE_AMAP_SECURITY_JS_CODE=前端JS_API安全秘钥
AMAP_WEBSERVICE_KEY=后端Web服务Key
AMAP_WEBSERVICE_SECURITY_JS_CODE=后端Web服务安全秘钥
AMAP_API_PORT=8787
```

> 注意：`.env.local` 已被 `.gitignore` 忽略，不会被提交到代码仓库。

## 后端代理接口（避免前端直连 Web 服务 Key）

已内置代理接口：
- `GET /api/health`
- `GET /api/amap/weather?city=北京`
- `GET /api/amap/geocode?address=故宫博物院`

开发时前端通过 Vite Proxy 访问 `/api/*`，由本地后端转发到高德 `restapi`。
