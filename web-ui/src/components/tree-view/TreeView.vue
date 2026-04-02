<script setup lang="ts">
import { computed } from "vue";
import { useAgentsStore } from "@/stores/agents";
import TreeViewNode from "./TreeViewNode.vue";

const agents = useAgentsStore();

const selectedAgent = computed(() => agents.selectedAgent.value);
</script>

<template>
  <div class="tree-view">
    <p v-if="!selectedAgent" class="empty-note">Select an agent to browse its roots.</p>
    <ul v-else class="tree-view-list">
      <TreeViewNode
        v-for="root in selectedAgent.root_dirs ?? []"
        :key="root"
        :label="root"
        :path="root"
      />
    </ul>
  </div>
</template>
