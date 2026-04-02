import { onBeforeUnmount, onMounted } from "vue";
import { useNavigationStore } from "@/stores/navigation";

export function useNavigation() {
  const navigation = useNavigationStore();

  function handleKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "l") {
      event.preventDefault();
      navigation.enterPathBarEditMode();
    }
  }

  onMounted(() => {
    navigation.installHistoryListener();
    window.addEventListener("keydown", handleKeydown);
  });

  onBeforeUnmount(() => {
    navigation.uninstallHistoryListener();
    window.removeEventListener("keydown", handleKeydown);
  });

  return navigation;
}
