# GeoStory

基于 Vue 3 + Vite 的个人旅行记录应用，支持地图、相册与时间线三种模式。

## 功能

- **Map**：在地图上查看旅行记录，导入 travel 日记（名称、坐标、时间、备注）
- **Album**：导入与管理照片，关联 travel，编辑元数据
- **Time**：时间线（开发中）

数据保存在项目本地的 `JournalData/` 目录，首次使用时会自动创建所需文件和文件夹。

## 环境要求

- [Node.js](https://nodejs.org/) 18 或更高版本
- npm

## 快速开始

```bash
# 克隆仓库
git clone https://github.com/Boyuuuu/GeoStory.git
cd GeoStory

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

浏览器打开终端显示的地址（通常是 `http://localhost:5173`）。

## 数据目录

```
JournalData/
├── travel.json      # 旅行记录（Map 模式）
├── photo.json       # 照片元数据（Album 模式）
└── Album/           # 照片文件与缩略图
```

这些文件默认不会提交到 Git（见 `.gitignore`），每个人的数据留在本地。

## 常用命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器（**完整功能**，含导入/保存 API） |
| `npm run build` | 构建前端静态文件到 `dist/` |
| `npm run preview` | 预览构建结果（仅静态页面，**不含**数据读写 API） |

## 部署说明

当前项目的导入、保存功能依赖 Vite 开发服务器中的自定义 API（`server/` 目录），**请使用 `npm run dev` 在本地或服务器上运行**。

若只部署 `dist/` 静态文件，页面可以打开，但无法导入 travel、上传照片或保存编辑。

后续如需正式部署，需要额外搭建 Node 服务来承载这些 API。

## 技术栈

- Vue 3
- Vite
- MapLibre GL
- sharp（照片缩略图）

## License

MIT
