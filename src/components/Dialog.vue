<template>
  <div v-if="visible" class="dialog-overlay" @click.self="handleOverlayClick">
    <div class="dialog-container">
      <div class="dialog-header">
        <h3 class="dialog-title">{{ title }}</h3>
        <button class="dialog-close-btn" @click="handleClose">×</button>
      </div>
      <div class="dialog-content">
        <p v-for="(paragraph, index) in paragraphs" :key="index" class="dialog-paragraph">
          {{ paragraph }}
        </p>
        <slot></slot>
      </div>
      <div v-if="showFooter" class="dialog-footer">
        <slot name="footer"></slot>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

// 定义props
const props = defineProps<{
  visible: boolean
  title: string
  paragraphs?: string[]
  showFooter?: boolean
}>()

// 定义emit
const emit = defineEmits<{
  close: []
}>()

// 处理关闭按钮点击
const handleClose = () => {
  emit('close')
}

// 处理遮罩层点击
const handleOverlayClick = () => {
  emit('close')
}
</script>

<style scoped>
.dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.dialog-container {
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dialog-header {
  padding: 16px 20px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.dialog-title {
  margin: 0;
  font-size: 18px;
  font-weight: 500;
  color: #333;
}

.dialog-close-btn {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: #666;
  padding: 0;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.dialog-close-btn:hover {
  background-color: #f0f0f0;
  color: #333;
}

.dialog-content {
  padding: 20px;
  flex: 1;
  /* 移除这里的overflow-y: auto，避免双层滚动条 */
}

.dialog-paragraph {
  margin: 0 0 12px 0;
  line-height: 1.6;
  color: #555;
}

.dialog-paragraph:last-child {
  margin-bottom: 0;
}

.dialog-footer {
  padding: 16px 20px;
  border-top: 1px solid #e5e7eb;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* 添加自定义滚动条样式 */
.dialog-container {
  overflow-y: auto;
  /* 确保容器有滚动条而不是内容区域 */
}
</style>
