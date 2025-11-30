<script setup lang="ts">
// 引入子组件
import { ref } from 'vue'
import FileExplorer from './components/FileExplorer.vue'
import MarkdownEditor from './components/MarkdownEditor.vue'
import MarkmapRenderer from './components/MarkmapRenderer.vue'
import Dialog from './components/Dialog.vue'

// 文件内容状态管理
const currentFileContent = ref('')
const currentFileName = ref('')
const currentFileFullPath = ref('')

// 引用FileExplorer组件实例
const fileExplorerRef = ref<InstanceType<typeof FileExplorer> | null>(null)

// 失物招领相关状态
const lostFoundDialogVisible = ref(false)
const lostFoundFiles = ref<
  Array<{
    key: string
    filename: string
    fullPath: string
    content: string
    timestamp: number
    size: number
  }>
>([])

// 授权弹窗相关状态
const authDialogVisible = ref(false)
const authDialogTitle = ref('')
const authDialogParagraphs = ref<string[]>([])

// 处理文件内容更新
const handleFileContentUpdate = (content: string, filename: string, fullPath: string) => {
  currentFileContent.value = content
  currentFileName.value = filename
  currentFileFullPath.value = fullPath
}

// 处理保存内容
const handleSaveContent = async (content: string, fileName: string) => {
  if (fileExplorerRef.value) {
    try {
      const success = await fileExplorerRef.value.saveFile(
        fileName,
        content,
        currentFileFullPath.value,
      )
      if (success) {
        console.log('保存成功')
      } else {
        console.error('保存失败')
      }
    } catch (error) {
      console.error('保存时出错:', error)
    }
  }
}

// 格式化时间戳
const formatTimestamp = (timestamp: number): string => {
  const date = new Date(timestamp)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

// 打开失物招领弹窗
const handleLostAndFound = () => {
  try {
    const STORAGE_KEY_PREFIX = 'markdown-editor-'
    const STORAGE_INDEX_KEY = 'markdown-editor-index'

    // 获取缓存索引
    const indexStr = localStorage.getItem(STORAGE_INDEX_KEY)
    const index: { [key: string]: { timestamp: number; size: number } } = indexStr
      ? JSON.parse(indexStr)
      : {}

    // 清空之前的文件列表
    lostFoundFiles.value = []

    // 遍历localStorage获取所有缓存的文件
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith(STORAGE_KEY_PREFIX) && key !== STORAGE_INDEX_KEY) {
        try {
          const fileDataStr = localStorage.getItem(key)
          if (fileDataStr) {
            const fileData = JSON.parse(fileDataStr)
            lostFoundFiles.value.push({
              key,
              filename: fileData.filename || '未命名文件',
              fullPath: fileData.fullPath || '',
              content: fileData.content || '',
              timestamp: fileData.timestamp || 0,
              size: index[key]?.size || 0,
            })
          }
        } catch (error) {
          console.error('解析缓存文件失败:', key, error)
        }
      }
    })

    // 按时间戳排序（最新的在前）
    lostFoundFiles.value.sort((a, b) => b.timestamp - a.timestamp)

    // 显示弹窗
    lostFoundDialogVisible.value = true
  } catch (error) {
    console.error('打开失物招领失败:', error)
    alert('打开失物招领失败')
  }
}

// 复制文件内容到剪贴板
const copyToClipboard = (content: string, filename: string) => {
  navigator.clipboard
    .writeText(content)
    .then(() => {
      alert(`已将"${filename}"的内容复制到剪贴板！`)
    })
    .catch((err) => {
      console.error('复制失败:', err)
      alert('复制失败，请手动复制')
    })
}

// 删除缓存的文件
const deleteLostFile = (key: string) => {
  if (confirm('确定要删除这个缓存文件吗？')) {
    try {
      localStorage.removeItem(key)

      // 更新索引
      const indexStr = localStorage.getItem('markdown-editor-index')
      if (indexStr) {
        const index = JSON.parse(indexStr)
        delete index[key]
        localStorage.setItem('markdown-editor-index', JSON.stringify(index))
      }

      // 从列表中移除
      const index = lostFoundFiles.value.findIndex((file) => file.key === key)
      if (index > -1) {
        lostFoundFiles.value.splice(index, 1)
      }
    } catch (error) {
      console.error('删除缓存失败:', error)
      alert('删除缓存失败')
    }
  }
}

// 关闭失物招领弹窗
const closeLostFoundDialog = () => {
  lostFoundDialogVisible.value = false
}

// 显示授权弹窗
const showAuthDialog = () => {
  authDialogTitle.value = '文件夹访问权限请求'
  authDialogParagraphs.value = [
    '为了能够读取和编辑您的Markdown文件，我们需要获取您选择的本地文件夹的访问权限。',
    '本应用使用Web File System API来安全地访问您的文件系统。该API允许网页应用在用户明确授权的情况下读取和写入文件。移动端和旧版本的浏览器可能暂时不支持此功能。',
    '如果您使用的浏览器不支持此功能，您可以更换更新版本的浏览器：',
    '- Google Chrome: https://www.google.cn/chrome',
    '- Microsoft Edge: https://www.microsoft.com/zh-cn/edge',
    '- Mozilla Firefox: http://www.firefox.com.cn/  ,可能需要手动启用实验性支持',
    '- Opera: https://www.opera.com/zh-cn',
  ]
  authDialogVisible.value = true
}

// 关闭授权弹窗
const closeAuthDialog = () => {
  authDialogVisible.value = false
}

// 将showAuthDialog方法暴露给子组件
const provide = { showAuthDialog }
</script>

<template>
  <!-- 垂直布局（a + b） -->
  <div class="app-container">
    <!-- a区 -->
    <header class="section-a">
      <h1>proto-markmap</h1>
      <div class="feature-bar">
        <span class="feature-item" @click="handleLostAndFound">失物招领</span>
      </div>
    </header>

    <!-- b主体区 水平布局 -->
    <main class="section-b">
      <!-- 文件夹/文件 -->
      <section class="section-b-1">
        <FileExplorer
          ref="fileExplorerRef"
          @update-file-content="handleFileContentUpdate"
          :show-auth-dialog="showAuthDialog"
        />
      </section>

      <!--编辑 -->
      <section class="section-b-2">
        <MarkdownEditor
          :file-content="currentFileContent"
          :file-name="currentFileName"
          :full-path="currentFileFullPath"
          @save-content="handleSaveContent"
        />
      </section>

      <!-- 渲染 -->
      <section class="section-b-3">
        <MarkmapRenderer />
      </section>
    </main>

    <!-- 失物招领弹窗 -->
    <Dialog
      :visible="lostFoundDialogVisible"
      title="失物招领 - 未保存的文件内容"
      @close="closeLostFoundDialog"
      :show-footer="true"
    >
      <div v-if="lostFoundFiles.length === 0" style="text-align: center; padding: 20px">
        <p>没有找到未保存的文件内容</p>
      </div>
      <div v-else class="lost-found-files">
        <div v-for="file in lostFoundFiles" :key="file.key" class="lost-found-file-item">
          <div class="file-info">
            <div class="file-header">
              <strong>{{ file.filename }}</strong>
              <div class="file-meta">
                <span>{{ formatTimestamp(file.timestamp) }}</span>
                <span>{{ formatFileSize(file.size) }}</span>
              </div>
            </div>
            <div v-if="file.fullPath" class="file-path">{{ file.fullPath }}</div>
            <div class="file-preview">
              {{ file.content.substring(0, 100) }}{{ file.content.length > 100 ? '...' : '' }}
            </div>
          </div>
          <div class="file-actions">
            <button class="btn-copy" @click="copyToClipboard(file.content, file.filename)">
              复制内容
            </button>
            <button class="btn-delete" @click="deleteLostFile(file.key)">删除</button>
          </div>
        </div>
      </div>
      <template #footer>
        <button class="btn-close" @click="closeLostFoundDialog">关闭</button>
      </template>
    </Dialog>

    <!-- 授权弹窗 -->
    <Dialog
      :visible="authDialogVisible"
      :title="authDialogTitle"
      :paragraphs="authDialogParagraphs"
      @close="closeAuthDialog"
      :show-footer="true"
    >
      <template #footer>
        <button class="btn-close" @click="closeAuthDialog">我知道了</button>
      </template>
    </Dialog>
  </div>
</template>

<!-- 样式部分保持不变 -->
<style scoped>
:root {
  --section-a-height: 60px;
  --gap: 1px;
}

/* 1. 基础重置：保证高度继承的起点 */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

/* 核心：让 html/body 成为高度的“根容器” */
html,
body {
  height: 100vh; /* 视口高度作为唯一基准 */
  width: 100%;
  overflow: hidden;
}

/* 2. 应用容器：100% 继承 body 高度，Flex 垂直布局 */
.app-container {
  display: flex;
  flex-direction: column;
  height: 100%; /* 关键：继承父级（body）的 100vh，而非手动写死 */
  width: 100%;
}

/* 3. 区块a：固定高度，不影响高度继承 */
.section-a {
  height: 35px;
  padding: 10 20px;
  background: #ffffff;
  color: rgb(0, 0, 0);
  border-bottom: 0.3px solid #0000002e;
  display: flex;
  align-items: center; /* 优雅垂直居中，替代 line-height */
  flex-shrink: 0; /* 防止被压缩 */
  justify-content: space-between; /* 标题和功能栏分开 */
}

.section-a h1 {
  margin-left: 15px;
  font-size: 18px;
  font-weight: 500;
}

/* 功能栏样式 */
.feature-bar {
  display: flex;
  gap: 20px;
  margin-right: 20px;
}

.feature-item {
  cursor: pointer;
  font-size: 14px;
  user-select: none;
}

.feature-item:hover {
  color: #007bff;
}

/* 4. 区块b：Flex:1 自动占满剩余高度（核心修复） */
/* 修改section-b样式，移除可能冲突的height属性 */
.section-b {
  flex: 1 1 auto; /* 只保留flex属性，让它自动占满剩余空间 */
  display: flex;
  gap: var(--gap);
  background: #e5e7eb;
  width: 100%;
}

/* 5. 子区块：100% 继承 section-b 高度，形成闭环 */
.section-b-1,
.section-b-2,
.section-b-3 {
  flex: 0 0 20%; /* 2:4:4 比例 */
  min-width: 200px;
  padding: 10px;
  background: #f8f9fa;
  border: 0.3px solid #00000014;
  height: 100%; /* 关键：继承 section-b 的高度 */
  overflow-y: auto;
}

/* 修正 2/3 区块的比例和背景 */
.section-b-2 {
  flex: 0 0 40%;
  min-width: 300px;
  background: white;
  display: flex;
  flex-direction: column; /* 让编辑器撑满自身高度 */
}

.section-b-3 {
  flex: 0 0 40%;
  min-width: 300px;
}

/* 失物招领样式 */
.lost-found-files {
  max-height: 500px;
  overflow-y: auto;
}

.lost-found-file-item {
  padding: 16px;
  margin-bottom: 12px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background-color: #f9fafb;
}

.file-info {
  margin-bottom: 12px;
}

.file-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 8px;
}

.file-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 12px;
  color: #6b7280;
  gap: 4px;
}

.file-path {
  font-size: 13px;
  color: #6b7280;
  margin-bottom: 8px;
  word-break: break-all;
}

.file-preview {
  font-size: 13px;
  color: #374151;
  background-color: #f3f4f6;
  padding: 8px;
  border-radius: 4px;
  white-space: pre-wrap;
  max-height: 100px;
  overflow-y: auto;
  font-family: monospace;
}

.file-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.btn-copy,
.btn-delete,
.btn-close {
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.2s;
}

.btn-copy {
  background-color: #10b981;
  color: white;
}

.btn-copy:hover {
  background-color: #059669;
}

.btn-delete {
  background-color: #ef4444;
  color: white;
}

.btn-delete:hover {
  background-color: #dc2626;
}

.btn-close {
  background-color: #6b7280;
  color: white;
}

.btn-close:hover {
  background-color: #4b5563;
}
</style>
