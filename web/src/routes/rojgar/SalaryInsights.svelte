<script lang="ts">
  import { salary } from "../../lib/rojgar/sample";
  import { viewStore } from "../../stores/view.svelte";

  let role = $state(salary.role);
  let city = $state(salary.city);
  const inr = new Intl.NumberFormat("en-IN");
  const k = (n: number) => `₹${Math.round(n / 1000)}k`;
  const left = ((salary.mid - salary.low) / (salary.high - salary.low)) * 100;
  const midPct = left;
</script>

<div class="rj-page" data-testid="salaries-page">
  <div class="rj-page-head"><div><h1 class="page-title">Salary insights</h1><p class="page-subtitle">{viewStore.isEmployer ? "See what similar jobs pay before you set your pay." : "See what similar jobs pay before you apply."}</p></div></div>
  <div class="card" style="padding:var(--space-md);margin-bottom:var(--space-lg)">
    <div class="rj-search">
      <input class="input" aria-label="Role" bind:value={role} data-testid="salaries-input-role" />
      <input class="input" style="max-width:220px" aria-label="City" bind:value={city} data-testid="salaries-input-city" />
      <button type="button" class="btn btn-primary" data-testid="salaries-show">Show pay</button>
    </div>
  </div>

  <div class="rj-grid-2">
    <div class="rj-col">
      <section class="card" data-testid="salaries-result">
        <h3 class="rj-heading" style="margin:0">{role} in {city}</h3>
        <p class="rj-small rj-muted">Based on {salary.jobs} jobs posted on Rojgar in the last 6 months. Per month.</p>
        <div class="rj-gap-sm" style="gap:var(--space-xl);margin:var(--space-md) 0">
          <div><div class="rj-tiny rj-muted">Lowest</div><div class="rj-pay">₹{inr.format(salary.low)}</div></div>
          <div><div class="rj-tiny rj-muted">Middle</div><div class="rj-pay rj-green">₹{inr.format(salary.mid)}</div></div>
          <div><div class="rj-tiny rj-muted">Highest</div><div class="rj-pay">₹{inr.format(salary.high)}</div></div>
        </div>
        <div class="rj-range"><span>{k(salary.low)}</span><div class="rj-range-track"><div class="rj-range-fill" style="left:{Math.max(midPct - 20, 0)}%;right:{Math.max(100 - midPct - 25, 0)}%"></div></div><span>{k(salary.high)}</span></div>
      </section>
      <section class="card">
        <h3 class="rj-heading" style="margin:0 0 var(--space-sm)">By experience</h3>
        <div class="rj-table-scroll"><table class="table"><thead><tr><th>Experience</th><th>Middle pay</th><th>Jobs</th></tr></thead><tbody>{#each salary.bands as b}<tr><td>{b.band}</td><td><b>₹{inr.format(b.mid)}</b></td><td>{b.jobs}</td></tr>{/each}</tbody></table></div>
      </section>
    </div>
    <aside class="rj-col">
      <section class="card rj-callout"><h3 class="rj-heading" style="margin:0">Where the numbers come from</h3><p class="rj-small" style="margin-top:var(--space-xs)">Only pay on real jobs posted on Rojgar. No guesses and no outside data.</p></section>
      <section class="card"><h3 class="rj-heading" style="margin:0">Not enough jobs yet</h3><p class="rj-small rj-muted" style="margin-top:var(--space-xs)">Example: "Pastry chef in Kota" has 2 jobs. Rojgar shows pay only when 5 or more jobs back it, so numbers stay fair.</p></section>
      <p class="rj-sample-note">Sample numbers. Real insights arrive in a later step.</p>
    </aside>
  </div>
</div>
