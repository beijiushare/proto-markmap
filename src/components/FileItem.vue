<template>
  <div class="tree-item">
    <div
      class="tree-item-content"
      :style="{ paddingLeft: `${level * 16}px` }"
      @click="handleItemClick"
    >
      <!-- 展开/折叠指示器 - 所有目录都显示，无论是否为空 -->
      <span v-if="item.kind === 'directory'" class="expand-indicator">
        {{ isExpanded ? '▼' : '►' }}
      </span>

      <!-- 只给.md文件显示图标 -->
      <span
        v-if="item.kind === 'file' && item.name.endsWith('.md')"
        class="item-icon icon-md"
      ></span>

      <!-- 文件名 -->
      <span class="item-name">{{ item.name }}</span>
    </div>

    <!-- 子项 -->
    <transition name="fade">
      <div
        v-if="item.kind === 'directory' && item.children?.length && isExpanded"
        class="tree-item-children"
      >
        <FileItem
          v-for="(child, index) in item.children"
          :key="child.name + '_' + index"
          :item="child"
          :level="level + 1"
          :parent-path="fullPath"
          @file-click="$emit('file-click', $event)"
        />
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

// 定义文件/目录项的接口
interface FileSystemItem {
  kind: 'file' | 'directory'
  name: string
  children?: FileSystemItem[]
  [key: string]: any
}

// 定义组件的属性 - 移除directory-handle属性
const props = defineProps<{
  item: FileSystemItem
  level: number
  parentPath?: string
}>()

// 定义事件
const emit = defineEmits<{
  'file-click': [filePath: string]
}>()

// 计算当前项的完整路径
const fullPath = computed(() => {
  if (props.parentPath) {
    return `${props.parentPath}/${props.item.name}`
  }
  return props.item.name
})

// 默认展开二级目录（level为0时是根目录，level为1时是一级子目录）
const isExpanded = ref(props.level <= 1 && props.item.kind === 'directory')

// 处理项目点击
const handleItemClick = () => {
  if (props.item.kind === 'directory') {
    // 如果是目录，切换展开状态
    isExpanded.value = !isExpanded.value
  } else if (props.item.kind === 'file' && props.item.name.endsWith('.md')) {
    // 如果是.md文件，触发文件点击事件
    emit('file-click', fullPath.value)
  }
}
</script>

<style scoped>
.tree-item {
  user-select: none;
}

.tree-item-content {
  display: flex;
  align-items: center;
  padding: 2px 4px;
  cursor: pointer;
  border-radius: 3px;
  transition: background-color 0.15s;
}

.tree-item-content:hover {
  background-color: #e9ecef;
}

.expand-indicator {
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #666;
  flex-shrink: 0;
}

.item-icon {
  width: 16px;
  height: 16px;
  margin-right: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* 只保留MD文件图标样式 */
.icon-md::before {
  content: '📝';
}

.item-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 动画效果 */
.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-2px);
}
</style>
