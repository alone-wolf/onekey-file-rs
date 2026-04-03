<script setup lang="ts">
import {
  ArchiveRestore,
  ArrowUp,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  FolderPlus,
  Hash,
  LogOut,
  Move,
  PanelLeftClose,
  PanelRightOpen,
  Pencil,
  PencilLine,
  RefreshCw,
  Settings2,
  Trash2,
  Upload,
} from "lucide-vue-next";

const props = defineProps<{
  name:
    | "up"
    | "copy"
    | "edit"
    | "logout"
    | "hide"
    | "chevron"
    | "hidden"
    | "preview"
    | "preview-panel"
    | "hash"
    | "download"
    | "upload"
    | "new-folder"
    | "rename"
    | "move"
    | "delete"
    | "zip"
    | "unzip"
    | "refresh"
    | "settings";
}>();

const ICONS = {
  up: ArrowUp,
  copy: Copy,
  edit: PencilLine,
  logout: LogOut,
  hide: PanelLeftClose,
  chevron: ChevronRight,
  hidden: EyeOff,
  preview: Eye,
  "preview-panel": PanelRightOpen,
  hash: Hash,
  download: Download,
  upload: Upload,
  "new-folder": FolderPlus,
  rename: Pencil,
  move: Move,
  delete: Trash2,
  zip: FileArchive,
  unzip: ArchiveRestore,
  refresh: RefreshCw,
  settings: Settings2,
} as const;
</script>

<template>
  <component :is="ICONS[props.name]" class="action-icon" aria-hidden="true" />
</template>
