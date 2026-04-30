<script setup lang="ts">
import {
  ArchiveRestore,
  ArrowUp,
  ChevronRight,
  CircleUserRound,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  FolderPlus,
  Hash,
  House,
  LogOut,
  Move,
  PanelLeftClose,
  PanelRightOpen,
  Pencil,
  PencilLine,
  RefreshCw,
  Search,
  Settings2,
  ListTodo,
  Trash2,
  Upload,
} from "lucide-vue-next";

const props = defineProps<{
  name:
    | "home"
    | "up"
    | "copy"
    | "edit"
    | "logout"
    | "hide"
    | "chevron"
    | "user"
    | "hidden"
    | "preview"
    | "preview-panel"
    | "hash"
    | "download"
    | "download-zip"
    | "upload"
    | "new-folder"
    | "rename"
    | "move"
    | "delete"
    | "zip"
    | "unzip"
    | "refresh"
    | "settings"
    | "search-advanced"
    | "tasks";
}>();

const ICONS = {
  home: House,
  up: ArrowUp,
  copy: Copy,
  edit: PencilLine,
  logout: LogOut,
  hide: PanelLeftClose,
  chevron: ChevronRight,
  user: CircleUserRound,
  hidden: EyeOff,
  preview: Eye,
  "preview-panel": PanelRightOpen,
  hash: Hash,
  download: Download,
  "download-zip": FileArchive,
  upload: Upload,
  "new-folder": FolderPlus,
  rename: Pencil,
  move: Move,
  delete: Trash2,
  zip: FileArchive,
  unzip: ArchiveRestore,
  refresh: RefreshCw,
  settings: Settings2,
  "search-advanced": Search,
  tasks: ListTodo,
} as const;
</script>

<template>
  <component :is="ICONS[props.name]" class="action-icon" aria-hidden="true" />
</template>
