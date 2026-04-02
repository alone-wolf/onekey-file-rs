<script setup lang="ts">
import type { FileIconName } from "@/lib/file-icons";

const props = defineProps<{
  name: FileIconName;
}>();
</script>

<template>
  <span class="file-type-icon" :data-kind="props.name" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <template v-if="props.name === 'folder'">
        <path d="M3 7.5h6l2 2H21v8.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </template>
      <template v-else-if="props.name === 'code'">
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M14 3v5h5" />
        <path d="m10 11-2 2 2 2" />
        <path d="m14 11 2 2-2 2" />
      </template>
      <template v-else-if="props.name === 'text'">
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M14 3v5h5" />
        <path d="M9 12h6" />
        <path d="M9 15h6" />
        <path d="M9 18h4" />
      </template>
      <template v-else-if="props.name === 'archive'">
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M14 3v5h5" />
        <path d="M11 9h2" />
        <path d="M11 12h2" />
        <path d="M11 15h2" />
        <path d="M11 18h2" />
      </template>
      <template v-else-if="props.name === 'image'">
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M14 3v5h5" />
        <circle cx="10" cy="12" r="1.5" />
        <path d="m8 18 3.5-3.5 2.5 2.5 2-2L19 18" />
      </template>
      <template v-else-if="props.name === 'audio'">
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M14 3v5h5" />
        <path d="M10 16V11l5-1v5" />
        <circle cx="10" cy="17" r="1" />
        <circle cx="15" cy="16" r="1" />
      </template>
      <template v-else-if="props.name === 'video'">
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M14 3v5h5" />
        <rect x="8.5" y="11" width="7" height="5" rx="1" />
        <path d="m11.5 12.2 2.8 1.3-2.8 1.3z" />
      </template>
      <template v-else-if="props.name === 'document'">
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M14 3v5h5" />
        <rect x="9" y="11" width="6" height="7" rx="1" />
        <path d="M11 13h2" />
        <path d="M11 15h2" />
      </template>
      <template v-else>
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M14 3v5h5" />
      </template>
    </svg>
  </span>
</template>
