/**
 * Which kind of Rojgar account the screens show. Build step 1 runs on sample
 * data, so a switch in the top bar picks the view (employer, job seeker or
 * admin) and remembers it in this browser. Step 3 replaces the source with
 * the saved account type; step 11 gates "admin" on ROJGAR_ADMIN_EMAILS.
 */
import { defineStore } from "../lib/devpanel/store.svelte";
import type { AccountType } from "../lib/rojgar/sample";

const KEY = "rojgar.preview.accountType";

function read(): AccountType {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    if (v === "employer" || v === "seeker" || v === "admin") return v;
  } catch {
    // Private mode: fall back to the default.
  }
  return "employer";
}

const state = defineStore<{ accountType: AccountType }>("view", { accountType: read() });

export const viewStore = {
  get accountType(): AccountType {
    return state.accountType;
  },
  get isEmployer() {
    return state.accountType === "employer";
  },
  get isSeeker() {
    return state.accountType === "seeker";
  },
  get isAdmin() {
    return state.accountType === "admin";
  },
  set(type: AccountType) {
    state.accountType = type;
    try {
      globalThis.localStorage?.setItem(KEY, type);
    } catch {
      // Not saved; the choice still works for this tab.
    }
  },
};
