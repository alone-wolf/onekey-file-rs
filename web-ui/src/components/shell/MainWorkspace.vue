<script setup lang="ts">
import ActionBar from "@/components/actionbar/ActionBar.vue";
import PathBar from "@/components/pathbar/PathBar.vue";
import FilesPanel from "@/components/files/FilesPanel.vue";
</script>

<template>
  <section class="workspace-column">
    <PathBar />
    <ActionBar />
    <FilesPanel />
  </section>
</template>
