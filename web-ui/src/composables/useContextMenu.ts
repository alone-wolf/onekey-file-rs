import { onBeforeUnmount, onMounted } from "vue";
import { useUiStore } from "@/stores/ui";

export function useContextMenu() {
  const ui = useUiStore();

  function handleDocumentClick(): void {
    ui.closeContextMenu();
  }

  onMounted(() => {
    document.addEventListener("click", handleDocumentClick);
  });

  onBeforeUnmount(() => {
    document.removeEventListener("click", handleDocumentClick);
  });

  return ui;
}
