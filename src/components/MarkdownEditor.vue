<template>
  <div class="markdown-editor">
    <div class="editor-header">
      <p
        class="editor-title"
        @click="handleTitleClick"
        :title="hasUnsavedChanges ? '点击保存' : '已保存'"
      >
        > {{ displayPath ? ` ${displayPath}` : '' }}
        <span v-if="hasUnsavedChanges" class="unsaved-indicator"> （未保存，点击保存） </span>
      </p>
    </div>
    <textarea
      class="editor-content"
      v-model="content"
      placeholder="请编辑Markdown内容...（选中文件后自动加载）"
    ></textarea>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'

// 定义常量
const STORAGE_KEY_PREFIX = 'markdown-editor-'
const STORAGE_INDEX_KEY = 'markdown-editor-index'
const MAX_STORAGE_SIZE = 5 * 1024 * 1024 // 5MB

// 响应式数据
const content = ref('')
const currentFilename = ref('')
const hasUnsavedChanges = ref(false)
const savedContent = ref('')

// 定义props接收文件内容
const props = defineProps<{
  fileContent?: string
  fileName?: string
  fullPath?: string
}>()

// 定义emit，用于通知父组件内容变化和保存事件
const emit = defineEmits<{
  'update:content': [value: string]
  'save-content': [content: string, fileName: string]
}>()

// 计算要显示的路径（不包含根文件夹）
const displayPath = computed(() => {
  if (!props.fullPath || !props.fileName) {
    return props.fileName || ''
  }
  return props.fullPath
})

// 计算文件的唯一缓存键
const getFileStorageKey = (filename: string, fullPath?: string): string => {
  if (fullPath) {
    // 使用fullPath作为主要标识，移除特殊字符
    const safePath = fullPath.replace(/[^a-zA-Z0-9_\-\.\\/]/g, '_')
    return `${STORAGE_KEY_PREFIX}${safePath}`
  }
  return `${STORAGE_KEY_PREFIX}${filename || 'untitled'}`
}

// 估算字符串的字节大小
const getStringSizeInBytes = (str: string): number => {
  try {
    return new Blob([str]).size
  } catch {
    // 降级方案：粗略估算，假设每个字符2字节
    return str.length * 2
  }
}

// 管理缓存大小的函数
const manageStorageSize = () => {
  try {
    // 获取缓存索引
    const indexStr = localStorage.getItem(STORAGE_INDEX_KEY)
    let index: { [key: string]: { timestamp: number; size: number } } = {}

    if (indexStr) {
      index = JSON.parse(indexStr)
    }

    // 计算总大小
    let totalSize = 0
    Object.values(index).forEach((item) => {
      totalSize += item.size
    })

    // 如果超过最大限制，删除最旧的缓存
    if (totalSize > MAX_STORAGE_SIZE) {
      // 按时间戳排序，添加undefined检查
      const sortedKeys = Object.keys(index).sort((a, b) => {
        const timestampA = index[a]?.timestamp || 0
        const timestampB = index[b]?.timestamp || 0
        return timestampA - timestampB
      })

      // 逐个删除，直到大小合适
      for (const key of sortedKeys) {
        if (totalSize <= MAX_STORAGE_SIZE * 0.8) {
          // 预留20%空间
          break
        }

        localStorage.removeItem(key)
        // 添加undefined检查
        if (index[key]?.size) {
          totalSize -= index[key].size
        }
        delete index[key]
      }

      // 更新索引
      localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify(index))
    }
  } catch (error) {
    console.error('管理缓存大小失败:', error)
  }
}

// 保存文件到localStorage
const saveToLocalStorage = () => {
  if (!currentFilename.value && !props.fullPath) {
    return
  }

  try {
    const storageKey = getFileStorageKey(currentFilename.value, props.fullPath)
    const fileData = {
      filename: currentFilename.value || '未命名文件',
      fullPath: props.fullPath || '',
      content: content.value,
      timestamp: Date.now(),
    }

    const fileDataStr = JSON.stringify(fileData)
    const fileSize = getStringSizeInBytes(fileDataStr)

    // 更新索引
    const indexStr = localStorage.getItem(STORAGE_INDEX_KEY)
    let index: { [key: string]: { timestamp: number; size: number } } = {}

    if (indexStr) {
      index = JSON.parse(indexStr)
    }

    index[storageKey] = {
      timestamp: Date.now(),
      size: fileSize,
    }

    // 保存文件数据和更新索引
    localStorage.setItem(storageKey, fileDataStr)
    localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify(index))

    // 管理缓存大小
    manageStorageSize()
  } catch (error) {
    console.error('保存到本地存储失败:', error)
  }
}

// 处理标题点击保存
const handleTitleClick = () => {
  if (hasUnsavedChanges.value && currentFilename.value) {
    saveContent()
  }
}

// 保存内容到文件系统
const saveContent = async () => {
  if (currentFilename.value) {
    try {
      emit('save-content', content.value, currentFilename.value)
      savedContent.value = content.value
      hasUnsavedChanges.value = false
      console.log('内容已保存')
    } catch (error) {
      console.error('保存内容失败:', error)
    }
  }
}

// 刷新阻止处理函数
const handleBeforeUnload = (event: BeforeUnloadEvent) => {
  if (hasUnsavedChanges.value) {
    // 取消默认行为
    event.preventDefault()
    // Chrome需要设置returnValue
    event.returnValue = ''
    // 返回一个非空字符串会触发确认对话框
    return '您有未保存的更改，确定要离开吗？'
  }
}

// 页面隐藏时保存到localStorage
const handlePageVisibilityChange = () => {
  if (document.visibilityState === 'hidden' && hasUnsavedChanges.value) {
    saveToLocalStorage()
  }
}

// 组件挂载
onMounted(() => {
  // 添加刷新阻止事件
  window.addEventListener('beforeunload', handleBeforeUnload)
  // 页面隐藏时保存到localStorage用于失物招领
  document.addEventListener('visibilitychange', handlePageVisibilityChange)
})

// 组件卸载
onUnmounted(() => {
  // 移除事件监听器
  window.removeEventListener('beforeunload', handleBeforeUnload)
  document.removeEventListener('visibilitychange', handlePageVisibilityChange)
  // 卸载前保存一次
  if (hasUnsavedChanges.value) {
    saveToLocalStorage()
  }
})

// 监听props变化，更新编辑器内容
watch(
  () => props.fullPath,
  (newFullPath, oldFullPath) => {
    if (newFullPath && newFullPath !== oldFullPath) {
      // 切换文件时，确保保存当前未保存的内容
      if (hasUnsavedChanges.value) {
        saveToLocalStorage()
      }
      hasUnsavedChanges.value = false
    }
  },
  { immediate: true },
)

// 监听fileContent变化
watch(
  () => props.fileContent,
  async (newContent) => {
    if (newContent !== undefined) {
      await nextTick()
      content.value = newContent
      savedContent.value = newContent
      hasUnsavedChanges.value = false
    }
  },
  { immediate: true },
)

// 监听fileName变化
watch(
  () => props.fileName,
  (newFileName) => {
    if (newFileName !== undefined) {
      currentFilename.value = newFileName
      savedContent.value = content.value
      hasUnsavedChanges.value = false
    }
  },
  { immediate: true },
)

// 监听内容变化，标记未保存状态并实时保存到localStorage用于失物招领
watch(content, (newContent) => {
  emit('update:content', newContent)

  if (newContent !== savedContent.value) {
    hasUnsavedChanges.value = true
    // 实时保存到localStorage用于失物招领
    saveToLocalStorage()
  } else {
    hasUnsavedChanges.value = false
  }
})
</script>

<style scoped>
.markdown-editor {
  height: 100%;
  width: 100%;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
}

.editor-header {
  margin-bottom: 3px;
  padding-bottom: 6px;
}

.editor-title {
  cursor: pointer;
  margin: 0;
  display: inline-flex;
  align-items: center;
  transition: color 0.2s;
}

.editor-title:hover {
  color: #007bff;
}

.unsaved-indicator {
  color: #dc3545;
  font-size: 12px;
  margin-left: 8px;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    opacity: 0.6;
  }
  50% {
    opacity: 1;
  }
  100% {
    opacity: 0.6;
  }
}

.editor-content {
  flex: 1;
  width: 100%;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  padding: 10px;
  font-size: 14px;
  line-height: 1.5;
  resize: none;
  outline: none;
}

.editor-content:focus {
  border-color: #80bdff;
  box-shadow: 0 0 0 0.2rem rgba(0, 123, 255, 0.25);
}
</style>
