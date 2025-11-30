<template>
  <div class="markmap-renderer">
    <div class="renderer-content">
      <p class="placeholder">暂无内容（编辑Markdown后自动渲染）</p>
    </div>
  </div>
</template>

<script setup lang="ts">
// 后续集成markmap-lib，实现Markdown→思维导图渲染
</script>

<style scoped>
.markmap-renderer {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.renderer-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6c757d;
  font-size: 14px;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  padding: 10px;
}
</style>
