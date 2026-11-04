<!--
  Top bar: the "Preview as" switch (sample-data build only) and the
  notifications bell. The switch goes away when real accounts land (step 3).
-->
<script lang="ts">
  import { push } from "svelte-spa-router";
  import { viewStore } from "../../stores/view.svelte";
  import { notifications, type AccountType } from "../../lib/rojgar/sample";
  import Icon from "./Icon.svelte";

  let open = $state(false);
  const list = $derived(notifications[viewStore.accountType]);
  const unread = $derived(list.filter((n) => n.unread).length);

  const views: { key: AccountType; label: string }[] = [
    { key: "employer", label: "Employer" },
    { key: "seeker", label: "Job seeker" },
    { key: "admin", label: "Admin" },
  ];

  function pick(key: AccountType) {
    viewStore.set(key);
    open = false;
    push("/");
  }
</script>

<div class="rj-topbar" data-testid="topbar">
  <div class="rj-preview-as" data-testid="topbar-preview-as">
    <span>Preview as</span>
    <div class="rj-seg" role="group" aria-label="Preview as">
      {#each views as v}
        <button type="button" class:on={viewStore.accountType === v.key} onclick={() => pick(v.key)} data-testid="topbar-view-{v.key}">{v.label}</button>
      {/each}
    </div>
  </div>

  <div class="rj-bell-wrap">
    <button type="button" class="rj-bell icon-btn" aria-label="Notifications" aria-expanded={open} onclick={() => (open = !open)} data-testid="topbar-bell">
      <Icon name="bell" size={20} />
      {#if unread > 0}<span class="rj-bell-count" data-testid="topbar-bell-count">{unread}</span>{/if}
    </button>
    {#if open}
      <div class="rj-popover" data-testid="topbar-notifications">
        <div class="rj-between" style="padding:var(--space-sm)"><strong>Notifications</strong><button type="button" class="btn btn-ghost btn-sm" onclick={() => (open = false)} data-testid="topbar-notifications-close">Close</button></div>
        {#each list as n}
          <a class="rj-notice" class:unread={n.unread} href={n.href} onclick={() => (open = false)}>
            <div class="grow" style="min-width:0">
              <div class="rj-strong rj-small">{n.title}</div>
              <div class="rj-tiny rj-muted">{n.body} · {n.when}</div>
            </div>
          </a>
        {/each}
      </div>
    {/if}
  </div>
</div>
