/// <reference types="vite/client" />

// 添加FileSystem API类型声明
declare interface Window {
  showDirectoryPicker: () => Promise<FileSystemDirectoryHandle>
}

declare interface FileSystemDirectoryHandle {
  kind: 'directory'
  name: string
  entries: () => AsyncIterableIterator<[string, FileSystemHandle]>
  getDirectoryHandle: (name: string) => Promise<FileSystemDirectoryHandle>
  getFileHandle: (name: string) => Promise<FileSystemFileHandle>
}

declare interface FileSystemFileHandle {
  kind: 'file'
  name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<FileSystemWritableFileStream>
}

declare interface FileSystemHandle {
  kind: 'file' | 'directory'
  name: string
}

declare interface FileSystemWritableFileStream {
  write: (data: string | ArrayBuffer | ArrayBufferView | FileSystemWriteChunkType) => Promise<void>
  close: () => Promise<void>
}

declare interface FileSystemWriteChunkType {
  type: 'write' | 'seek' | 'truncate'
  position?: number
  data?: string | ArrayBuffer | ArrayBufferView
  size?: number
}
