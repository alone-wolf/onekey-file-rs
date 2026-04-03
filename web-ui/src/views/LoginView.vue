<script setup lang="ts">
import { reactive } from "vue";
import { useAuth } from "@/composables/useAuth";

const auth = useAuth();
const form = reactive({
  username: "admin",
  password: "change-me",
});

async function handleSubmit(): Promise<void> {
  try {
    await auth.login(form.username.trim(), form.password);
    form.password = "";
  } catch {
    // UI state is already updated in the auth store.
  }
}
</script>

<template>
  <section class="center-card auth-card">
    <p class="eyebrow">OneKey Files</p>
    <h1>Sign in to the server</h1>
    <p class="summary">
      The new Vue frontend keeps the current single-user Basic Auth login flow and then switches
      to runtime JWT usage.
    </p>

    <form class="auth-form" @submit.prevent="handleSubmit">
      <label class="field">
        <span>Username</span>
        <input v-model="form.username" autocomplete="username" required type="text" />
      </label>

      <label class="field">
        <span>Password</span>
        <input
          v-model="form.password"
          autocomplete="current-password"
          required
          type="password"
        />
      </label>

      <p v-if="auth.authError.value" class="error-banner">
        {{ auth.authError.value }}
      </p>

      <button class="button button--primary" :disabled="auth.loginPending.value" type="submit">
        {{ auth.loginPending.value ? "Signing In..." : "Sign In" }}
      </button>
    </form>
  </section>
</template>
