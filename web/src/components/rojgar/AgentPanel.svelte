<!--
  The Rojgar AI Agent panel. The chat itself is the embedded Chipp agent
  (EmbeddedAgentPanel); this wrapper only adds the card and the title.
  Context holds page codes only, never names, emails or record ids.
-->
<script lang="ts">
  import EmbeddedAgentPanel from "../../lib/embedded-agent/EmbeddedAgentPanel.svelte";
  import Icon from "./Icon.svelte";

  let { context, blurb }: { context: Record<string, string>; blurb: string } = $props();
</script>

<aside class="rj-agent rj-sticky" data-testid="agent-panel">
  <div class="rj-agent-title">
    <div class="rj-agent-mark"><Icon name="sparkle" size={18} /></div>
    <h2 class="section-title" style="margin:0">Rojgar AI Agent</h2>
  </div>
  <p class="rj-small rj-muted">{blurb}</p>
  <EmbeddedAgentPanel {context} />
</aside>
