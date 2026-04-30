<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive } from "vue";
import ActionIcon from "@/components/actionbar/ActionIcon.vue";
import TooltipAnchor from "@/components/feedback/TooltipAnchor.vue";
import { getVirtualPathParent } from "@/lib/virtual-path";
import { useFilesStore } from "@/stores/files";
import { useResourcesStore } from "@/stores/resources";
import { useUiStore } from "@/stores/ui";
import TreeView from "./TreeView.vue";

const ui = useUiStore();
const files = useFilesStore();
const resources = useResourcesStore();

const titleMenu = reactive({
  open: false,
  x: 0,
  y: 0,
});

function closeTitleMenu(): void {
  titleMenu.open = false;
}

function handleDocumentClick(): void {
  closeTitleMenu();
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleDocumentClick);
});

async function handleRefreshClick(): Promise<void> {
  if (!files.currentPath.value) {
    return;
  }

  try {
    await files.ensureDirectoryLoaded(files.currentPath.value, { force: true });
    await files.openPath(files.currentPath.value);
  } catch (error) {
    ui.pushToast(error instanceof Error ? error.message : "Refresh failed", "error", 3600);
  }
}

function openTitleMenu(event: MouseEvent): void {
  event.preventDefault();
  titleMenu.open = true;
  titleMenu.x = event.clientX;
  titleMenu.y = event.clientY;
}

function handleCollapseAll(): void {
  closeTitleMenu();
  files.collapseAllTreeNodes();
}

async function handleRevealSelected(): Promise<void> {
  closeTitleMenu();

  const selectedPath = files.activeSelectedPaths.value[0] || files.currentPath.value;
  if (!selectedPath) {
    ui.pushToast("No selected item to reveal", "info", 2200);
    return;
  }

  const selectedEntry = files.activeEntries.value.find((entry) => entry.path === selectedPath) ?? null;
  const targetPath =
    selectedEntry && selectedEntry.file_type !== "directory"
      ? getVirtualPathParent(selectedEntry.path) || files.currentPath.value
      : selectedPath;

  if (!targetPath) {
    ui.pushToast("No tree item available to reveal", "info", 2200);
    return;
  }

  const location = resources.resolveVirtualPath(targetPath);
  if (!location) {
    ui.pushToast("Cannot locate the selected item in Tree View", "error", 3200);
    return;
  }

  files.directoryExpanded.value.add(`agent:${location.agent_id}`);

  let current = targetPath;
  const chain: string[] = [current];
  while (true) {
    const parent = getVirtualPathParent(current);
    if (!parent) {
      break;
    }
    chain.unshift(parent);
    current = parent;
  }

  for (const item of chain) {
    await files.expandDirectory(item);
  }

  await nextTick();
  const target = document.querySelector<HTMLElement>(`[data-tree-path="${CSS.escape(targetPath)}"]`);
  if (!target) {
    ui.pushToast("Tree item is not visible yet", "info", 2200);
    return;
  }

  target.scrollIntoView({ block: "nearest", inline: "nearest" });
}
</script>

<template>
  <section class="panel-card sidebar-panel sidebar-section tree-view-panel">
    <div class="section-header sidebar-section-header" @contextmenu="openTitleMenu">
      <div class="section-title-group">
        <h2 class="panel-heading">Tree View</h2>
        <span v-if="files.treeViewStatus.value" class="panel-meta">{{ files.treeViewStatus.value }}</span>
      </div>
      <div class="section-header-actions">
        <TooltipAnchor label="Refresh" :disabled="!files.currentPath.value">
          <button
            class="icon-button"
            type="button"
            aria-label="Refresh"
            :disabled="!files.currentPath.value"
            @click="handleRefreshClick"
          >
            <ActionIcon name="refresh" />
          </button>
        </TooltipAnchor>
      </div>
    </div>

    <div class="sidebar-section-body">
      <TreeView />
    </div>

    <teleport to="body">
      <div
        v-if="titleMenu.open"
        class="context-menu"
        :style="{ left: `${titleMenu.x}px`, top: `${titleMenu.y}px` }"
      >
        <button class="text-button menu-button context-menu-item" type="button" @click.stop="handleCollapseAll">
          Collapse All
        </button>
        <button class="text-button menu-button context-menu-item" type="button" @click.stop="handleRevealSelected">
          Reveal Selected Item
        </button>
      </div>
    </teleport>
  </section>
</template>
