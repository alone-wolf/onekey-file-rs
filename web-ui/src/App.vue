<script setup lang="ts">
import { computed, onMounted } from "vue";
import AppShell from "@/components/shell/AppShell.vue";
import { useAuth } from "@/composables/useAuth";
import FileManagerView from "@/views/FileManagerView.vue";
import LoginView from "@/views/LoginView.vue";

const auth = useAuth();

const showLoading = computed(() => !auth.authChecked.value && auth.loading.value);
const showLogin = computed(
  () => auth.authChecked.value && auth.authEnabled.value && !auth.isAuthenticated.value,
);
const showApp = computed(
  () =>
    auth.authChecked.value &&
    (auth.isAuthenticated.value || (!auth.authEnabled.value && !auth.loading.value)),
);

onMounted(() => {
  void auth.bootstrap();
});
</script>

<template>
  <main :class="['app-root', { 'app-root--shell': showApp }]">
    <section v-if="showLoading" class="center-card">
      <p class="eyebrow">OneKey Files</p>
      <h1>Checking session</h1>
      <p class="summary">Restoring the current web session and verifying server auth mode.</p>
    </section>

    <LoginView v-else-if="showLogin" />

    <AppShell v-else-if="showApp">
      <FileManagerView />
    </AppShell>
  </main>
</template>
