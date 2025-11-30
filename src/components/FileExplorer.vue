<template>
  <div class="file-explorer">
    <div class="explorer-header">
      <p>资源管理器</p>
    </div>
    <button class="auth-btn" @click="handleAuthClick">选择本地文件夹</button>
    <div class="file-list" v-if="fileTree">
      <!-- 显示当前选择的文件夹名称 -->
      <div class="selected-folder" v-if="fileTree.kind === 'directory'">
        当前文件夹: {{ fileTree.name }}
      </div>
      <!-- 只渲染根文件夹的子项，而不是整个目录树 -->
      <div class="tree-container">
        <template v-if="fileTree.children && fileTree.children.length">
          <FileItem
            v-for="(child, index) in fileTree.children"
            :key="child.name + '_' + index"
            :item="child"
            :level="0"
            @file-click="handleFileClick"
          />
        </template>
        <p v-else class="placeholder">当前文件夹为空</p>
      </div>
    </div>
    <div class="file-list" v-else>
      <p class="placeholder">待添加</p>
    </div>
  </div>
</template>

<!-- 添加样式 -->
<style scoped>
/* 已有的样式保持不变 */
.selected-folder {
  padding: 6px 10px;
  background-color: #e9ecef;
  border-radius: 4px;
  font-weight: 500;
  margin-bottom: 2px;
}
</style>

<script setup lang="ts">
import { ref } from 'vue'
import FileItem from './FileItem.vue'

// 定义文件/目录项的接口
interface FileSystemItem {
  kind: 'file' | 'directory'
  name: string
  children?: FileSystemItem[]
  [key: string]: any
}

// 定义props，接收显示授权弹窗的方法
const props = defineProps<{
  showAuthDialog?: () => void
}>()

// 响应式数据
const fileTree = ref<FileSystemItem | null>(null)
// 保存根目录句柄，用于后续文件操作
const rootDirectoryHandle = ref<any>(null)
// 定义文件内容事件，用于传递给父组件
const emit = defineEmits<{
  'update-file-content': [content: string, filename: string, fullPath: string]
}>()

// 定义点击事件处理函数
const handleAuthClick = async () => {
  try {
    // 调用showDirectoryPicker API，使用window前缀确保TypeScript能识别
    const directoryHandle = await window.showDirectoryPicker()
    rootDirectoryHandle.value = directoryHandle
    const root = await processHandle(directoryHandle)
    fileTree.value = root
  } catch (error) {
    console.error('选择文件夹失败:', error)
    // 如果有showAuthDialog方法，调用它显示授权弹窗
    if (props.showAuthDialog) {
      props.showAuthDialog()
    }
  }
}

// 处理文件点击事件
const handleFileClick = async (filePath: string) => {
  try {
    // 根据文件路径获取文件内容
    const content = await readFileContent(filePath)
    // 发送事件，传递文件内容、文件名和完整路径（不包含根文件夹）
    const filename = filePath.split('/').pop() || ''
    emit('update-file-content', content, filename, filePath)
  } catch (error) {
    console.error('读取文件内容失败:', error)
  }
}

// 根据文件路径读取文件内容 - 优化实现
async function readFileContent(filePath: string): Promise<string> {
  try {
    // 现在filePath已经是不包含根文件夹的路径，直接处理
    const pathParts = filePath.split('/').filter(Boolean)
    let currentHandle = rootDirectoryHandle.value

    // 逐级导航到文件位置
    for (let i = 0; i < pathParts.length; i++) {
      const name = pathParts[i]

      // 检查是否是最后一个部分（文件）
      if (i === pathParts.length - 1) {
        try {
          // 尝试作为文件打开
          const fileHandle = await currentHandle.getFileHandle(name)
          const file = await fileHandle.getFile()
          return await file.text()
        } catch (fileError) {
          // 如果失败，尝试作为目录打开并查找（处理边缘情况）
          try {
            currentHandle = await currentHandle.getDirectoryHandle(name)
            // 如果是目录，尝试查找index.md或README.md
            const indexFile = await findDefaultFileInDirectory(currentHandle)
            if (indexFile) return indexFile
          } catch (dirError) {
            // 两者都失败，抛出原始错误
            throw fileError
          }
        }
      } else {
        // 进入子目录
        currentHandle = await currentHandle.getDirectoryHandle(name)
      }
    }

    // 处理根目录下的文件
    if (pathParts.length === 0) {
      const fileHandle = await rootDirectoryHandle.value.getFileHandle(filePath)
      const file = await fileHandle.getFile()
      return await file.text()
    }

    throw new Error('文件路径无效')
  } catch (error) {
    console.error('读取文件内容时出错:', error)
    throw error
  }
}

// 在目录中查找默认文件
async function findDefaultFileInDirectory(dirHandle: any): Promise<string> {
  const defaultFiles = ['index.md', 'README.md']

  for (const fileName of defaultFiles) {
    try {
      const fileHandle = await dirHandle.getFileHandle(fileName)
      const file = await fileHandle.getFile()
      return await file.text()
    } catch (e) {
      // 继续尝试下一个
    }
  }

  throw new Error('未找到默认文件')
}

async function processHandle(directoryHandle: any): Promise<FileSystemItem | null> {
  // 创建一个新对象，不修改原始句柄
  const item: FileSystemItem = {
    kind: directoryHandle.kind,
    name: directoryHandle.name,
  }

  // 过滤隐藏文件/文件夹（以.开头的）
  if (item.name.startsWith('.')) {
    return null
  }

  // 对于文件，检查是否为.md文件
  if (directoryHandle.kind === 'file') {
    // 只保留.md文件
    if (item.name.endsWith('.md')) {
      return item
    }
    // 对于非.md文件，返回null（会在父级处理时过滤掉）
    return null
  }

  // 对于目录，递归处理子项
  item.children = []

  try {
    // 得到异步迭代器
    const iter = directoryHandle.entries()
    for await (const [name, handle] of iter) {
      // 过滤隐藏文件/文件夹
      if (name.startsWith('.')) {
        continue
      }
      // 创建新对象存储信息
      const childItem = await processHandle(handle)
      // 只添加非null的子项（过滤掉非.md文件和隐藏文件）
      if (childItem) {
        item.children.push(childItem)
      }
    }

    // 按类型和名称排序：文件夹在前，文件在后；名称按字母顺序
    item.children.sort((a, b) => {
      if (a.kind !== b.kind) {
        return a.kind === 'directory' ? -1 : 1
      }
      return a.name.localeCompare(b.name)
    })
  } catch (error) {
    console.error('处理目录内容失败:', error)
  }

  return item
}

// 添加保存文件的方法
// 将export const改为局部函数
const saveFileContent = async (filePath: string, content: string): Promise<boolean> => {
  try {
    if (!rootDirectoryHandle.value) {
      console.error('未选择根目录')
      return false
    }

    // 现在filePath已经是不包含根文件夹的路径，直接处理
    const pathParts = filePath.split('/').filter(Boolean)
    let currentHandle = rootDirectoryHandle.value

    // 逐级导航到文件位置
    for (let i = 0; i < pathParts.length - 1; i++) {
      const name = pathParts[i]
      currentHandle = await currentHandle.getDirectoryHandle(name)
    }

    // 获取文件名
    const fileName = pathParts[pathParts.length - 1] || filePath

    // 获取文件句柄
    const fileHandle = await currentHandle.getFileHandle(fileName, { create: false })

    // 创建可写流
    const writable = await fileHandle.createWritable()

    // 写入内容
    await writable.write(content)

    // 关闭流（完成写入）
    await writable.close()

    console.log('文件保存成功:', filePath)
    return true
  } catch (error) {
    console.error('保存文件失败:', error)
    return false
  }
}

// 定义一个方法供App.vue调用
const saveFile = async (fileName: string, content: string, fullPath?: string) => {
  // 使用完整路径（如果提供），否则使用文件名
  const pathToUse = fullPath || fileName
  return await saveFileContent(pathToUse, content)
}

// 向父组件暴露方法
defineExpose({
  saveFile,
})
</script>

<style scoped>
.file-explorer {
  height: 100%;
  display: flex;
  flex-direction: column;
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
}

.explorer-header {
  display: flex;
  height: 30px;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2px;
  padding-bottom: 2px;
}

.auth-btn {
  padding: 4px 8px;
  font-size: 12px;
  background: #ffffff;
  color: rgb(0, 0, 0);
  border: 1px solid #000000;
  border-radius: 4px;
  margin-bottom: 10px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.auth-btn:hover {
  background: #000000;
  color: #ffffff;
}

.file-list {
  flex: 1;
  overflow-y: auto;
  font-size: 14px;
}

.placeholder {
  color: #6c757d;
  text-align: center;
  padding: 20px;
}

.tree-container {
  padding: 5px 0;
}
</style>
