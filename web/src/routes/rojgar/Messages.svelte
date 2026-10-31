<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import { employerConvos, seekerConvos, type Convo } from "../../lib/rojgar/sample";
  import { viewStore } from "../../stores/view.svelte";

  const emp = viewStore.isEmployer;
  const convos = $state<Convo[]>((emp ? employerConvos : seekerConvos).map((c) => ({ ...c, thread: [...c.thread] })));
  let activeId = $state(convos[0].id);
  let text = $state("");
  const active = $derived(convos.find((c) => c.id === activeId) ?? convos[0]);

  function open(id: string) {
    activeId = id;
    const c = convos.find((x) => x.id === id);
    if (c) c.unread = 0;
  }
  function send() {
    const t = text.trim();
    if (!t) return;
    active.thread = [...active.thread, { me: true, text: t, meta: `${emp ? "Priya" : "Ravi"} · now` }];
    active.last = t;
    text = "";
  }
</script>

<div class="rj-page" data-testid="messages-page">
  <div class="rj-page-head"><div><h1 class="page-title">Messages</h1><p class="page-subtitle">{emp ? "Chat with candidates you invited or who applied." : "Employers can write to you. You can write back, or write after you apply."}</p></div></div>
  <div class="rj-chat">
    <div class="rj-chat-list" data-testid="messages-list">
      {#each convos as c}
        <button type="button" class="rj-chat-row" class:on={c.id === activeId} onclick={() => open(c.id)} data-testid="messages-convo-{c.id}">
          <div class="rj-avatar" class:green={c.tone === "green"}>{c.initials}</div>
          <div class="grow" style="min-width:0"><b class="rj-small">{c.name}</b><div class="rj-tiny rj-muted">{c.job}</div><div class="rj-small rj-ellipsis">{c.last}</div></div>
          {#if c.unread}<span class="badge badge-accent">{c.unread}</span>{/if}
        </button>
      {/each}
    </div>
    <div class="rj-chat-thread">
      <div class="rj-chat-head">
        <div><b>{active.name}</b><div class="rj-tiny rj-muted">{active.job}</div></div>
        <div class="rj-gap-sm">
          <a class="btn btn-ghost btn-sm" href={emp ? "#/candidate/p1" : "#/company/sharma"} data-testid="messages-view-profile">View {emp ? "profile" : "company"}</a>
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => toastStore.show("Blocked (sample data).", "info")} data-testid="messages-block">Block</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => toastStore.show("Reported. An admin will look (sample data).", "info")} data-testid="messages-report">Report</button>
        </div>
      </div>
      <div class="rj-chat-body" data-testid="messages-thread">
        {#each active.thread as m}<div class="rj-bubble" class:me={m.me}>{m.text}<small>{m.meta}</small></div>{/each}
      </div>
      <form class="rj-chat-foot" onsubmit={(e) => { e.preventDefault(); send(); }}>
        <input class="input" placeholder="Write a message" aria-label="Message" bind:value={text} data-testid="messages-input" />
        <button type="submit" class="btn btn-primary" data-testid="messages-send">Send</button>
      </form>
    </div>
  </div>
  <p class="rj-small rj-muted" style="margin-top:var(--space-sm)">{emp ? "You can message up to 30 new people a day." : "Report or block anyone who bothers you."}</p>
  <p class="rj-sample-note">Sample chat. Real messages arrive in a later step.</p>
</div>
