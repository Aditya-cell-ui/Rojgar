<script lang="ts">
  let { value }: { value: number } = $props();
</script>

<div class="rj-ring" style="--p:{value}%" role="img" aria-label="{value}% match" data-testid="match-ring">{value}%</div>
