<script lang="ts">
  let { n }: { n: number } = $props();
  const full = $derived(Math.round(n));
</script>

<span class="rj-stars" aria-label="{n} out of 5">{"★".repeat(full)}{"☆".repeat(5 - full)}</span>
