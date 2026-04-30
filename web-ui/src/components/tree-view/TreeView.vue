<script setup lang="ts">
import { computed } from "vue";
import { buildAgentHomePath } from "@/lib/virtual-path";
import { useResourcesStore } from "@/stores/resources";
import type { ResourceTreeNode } from "@/types/resources";
import TreeViewNode from "./TreeViewNode.vue";

const resources = useResourcesStore();

const treeNodes = computed<ResourceTreeNode[]>(() =>
  resources.visibleAgents.value.map((agent) => ({
    kind: "agent",
    id: `agent:${agent.agent_id}`,
    label: agent.display_name,
    path: buildAgentHomePath(agent.agent_id),
    agent_id: agent.agent_id,
    online: agent.status === "online",
    disabled: false,
    meta: agent.hostname,
  })),
);
</script>

<template>
  <div class="tree-view">
    <p v-if="treeNodes.length === 0" class="empty-note">No agents available.</p>
    <ul v-else class="tree-view-list">
      <TreeViewNode v-for="node in treeNodes" :key="node.id" :node="node" />
    </ul>
  </div>
</template>
