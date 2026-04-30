import { createApp } from "vue";
import App from "./App.vue";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/components.css";

Object.assign(globalThis, {
  __ONEKEY_FILES_COMPAT__: {
    loadAgents: "loadAgents",
    openPreview: "openPreview",
  },
});

createApp(App).mount("#app");
