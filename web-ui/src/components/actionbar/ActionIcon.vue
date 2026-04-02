<script setup lang="ts">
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
    | "refresh";
}>();
</script>

<template>
  <svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
    <template v-if="props.name === 'up'">
      <path d="M12 19V5" />
      <path d="M6.5 10.5 12 5l5.5 5.5" />
    </template>
    <template v-else-if="props.name === 'copy'">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" />
    </template>
    <template v-else-if="props.name === 'edit'">
      <path d="M4 20h4l10-10-4-4L4 16v4z" />
      <path d="M12.5 7.5 16.5 11.5" />
      <path d="M14 6l1.5-1.5a2.1 2.1 0 0 1 3 3L17 9" />
    </template>
    <template v-else-if="props.name === 'logout'">
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="M14 16l5-4-5-4" />
      <path d="M9 12h10" />
    </template>
    <template v-else-if="props.name === 'hide'">
      <path d="M5 5 19 19" />
      <path d="M9 5h10a2 2 0 0 1 2 2v10" />
      <path d="M15 19H5a2 2 0 0 1-2-2V7" />
    </template>
    <template v-else-if="props.name === 'chevron'">
      <path d="m8.5 10.5 3.5 3.5 3.5-3.5" />
    </template>
    <template v-else-if="props.name === 'hidden'">
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M4 20 20 4" />
    </template>
    <template v-else-if="props.name === 'preview'">
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="3" />
    </template>
    <template v-else-if="props.name === 'preview-panel'">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M8 5v14" />
      <path d="M11.5 12s2-3 4.5-3 4.5 3 4.5 3-2 3-4.5 3-4.5-3-4.5-3z" />
      <circle cx="16" cy="12" r="1.2" />
    </template>
    <template v-else-if="props.name === 'hash'">
      <path d="M9 3 7 21" />
      <path d="M17 3 15 21" />
      <path d="M4 9h18" />
      <path d="M3 15h18" />
    </template>
    <template v-else-if="props.name === 'download'">
      <path d="M12 4v11" />
      <path d="M7 10.5 12 15.5l5-5" />
      <path d="M5 19h14" />
    </template>
    <template v-else-if="props.name === 'upload'">
      <path d="M12 20V9" />
      <path d="M7 13.5 12 8.5l5 5" />
      <path d="M5 5h14" />
    </template>
    <template v-else-if="props.name === 'new-folder'">
      <path d="M3 7.5h6l2 2H21v9.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M15 14h-4" />
      <path d="M13 12v4" />
    </template>
    <template v-else-if="props.name === 'rename'">
      <path d="M4 20h4l10-10-4-4L4 16v4z" />
      <path d="M12.5 7.5 16.5 11.5" />
      <path d="M14 6l1.5-1.5a2.1 2.1 0 0 1 3 3L17 9" />
    </template>
    <template v-else-if="props.name === 'move'">
      <path d="M4 12h16" />
      <path d="M14 6l6 6-6 6" />
      <path d="M10 6 4 12l6 6" />
    </template>
    <template v-else-if="props.name === 'delete'">
      <path d="M5 7h14" />
      <path d="M9 7V4h6v3" />
      <path d="M8 7v11a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V7" />
      <path d="M10 11v5" />
      <path d="M14 11v5" />
    </template>
    <template v-else-if="props.name === 'zip'">
      <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M14 3v5h5" />
      <path d="M11 8h2" />
      <path d="M11 11h2" />
      <path d="M11 14h2" />
      <path d="M11 17h2" />
    </template>
    <template v-else-if="props.name === 'unzip'">
      <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M14 3v5h5" />
      <path d="M12 17V9" />
      <path d="M8.5 12.5 12 9l3.5 3.5" />
    </template>
    <template v-else-if="props.name === 'refresh'">
      <path d="M20 6v5h-5" />
      <path d="M4 18v-5h5" />
      <path d="M6.5 9a7 7 0 0 1 10.7-2.7L20 11" />
      <path d="M17.5 15a7 7 0 0 1-10.7 2.7L4 13" />
    </template>
  </svg>
</template>
