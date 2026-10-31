<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import { adminAccounts, adminJobs, adminStats, reports as sampleReports } from "../../lib/rojgar/sample";

  let reports = $state(sampleReports.map((r) => ({ ...r })));
  let jobQ = $state("");
  let acctQ = $state("");
  const jobs = $derived(adminJobs.filter((j) => (j.title + j.biz).toLowerCase().includes(jobQ.toLowerCase())));
  const accts = $derived(adminAccounts.filter((a) => a.name.toLowerCase().includes(acctQ.toLowerCase())));
  const tone = (s: string) => (s === "Open" || s === "Active" ? "badge-success" : s === "Paused" ? "badge-warning" : "badge-danger");

  function act(i: number, action: string) {
    reports = reports.filter((_, n) => n !== i);
    toastStore.show(`${action} done (sample data, not stored yet).`, "success");
  }
</script>

<div class="rj-page" data-testid="admin-page">
  <div class="rj-page-head"><div><h1 class="page-title">Platform admin</h1><p class="page-subtitle">Keep Rojgar fair and safe.</p></div></div>

  <div class="rj-stats">
    {#each adminStats as s}<div class="card stat-card"><div class="stat-label">{s.label}</div><div class="stat-value">{s.value}</div>{#if s.hint}<div class="stat-hint rj-green">{s.hint}</div>{/if}</div>{/each}
  </div>

  <section class="card" style="margin-bottom:var(--space-lg)" data-testid="admin-reports">
    <div class="rj-between" style="margin-bottom:var(--space-md)"><h2 class="section-title" style="margin:0">Reports</h2><span class="badge badge-warning">{reports.length} open</span></div>
    <div class="rj-table-scroll">
      <table class="table"><thead><tr><th>What</th><th>Reason</th><th>Reported</th><th></th></tr></thead>
        <tbody>
          {#each reports as r, i}
            <tr>
              <td><b>{r.kind}:</b> {r.what}</td><td>{r.reason}</td><td>{r.when}</td>
              <td><div class="rj-gap-sm">{#each r.actions as a}<button type="button" class="btn btn-sm" class:btn-danger={a.startsWith("Remove") || a.startsWith("Suspend")} class:btn-secondary={a === "Pause" || a === "Open chat"} class:btn-ghost={a === "Dismiss"} onclick={() => act(i, a)} data-testid="admin-report-{i}-{a.toLowerCase().replaceAll(' ', '-')}">{a}</button>{/each}</div></td>
            </tr>
          {:else}
            <tr><td colspan="4" class="rj-muted">No open reports.</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <div class="rj-grid-even">
    <section class="card">
      <div class="rj-between" style="margin-bottom:var(--space-sm)"><h2 class="section-title" style="margin:0">Jobs</h2><input class="input" style="max-width:200px" placeholder="Search jobs" aria-label="Search jobs" bind:value={jobQ} data-testid="admin-search-jobs" /></div>
      <div class="rj-table-scroll"><table class="table"><thead><tr><th>Job</th><th>Business</th><th>Status</th></tr></thead><tbody>{#each jobs as j}<tr><td>{j.title}</td><td>{j.biz}</td><td><span class="badge {tone(j.status)}">{j.status}</span></td></tr>{/each}</tbody></table></div>
    </section>
    <section class="card">
      <div class="rj-between" style="margin-bottom:var(--space-sm)"><h2 class="section-title" style="margin:0">Accounts</h2><input class="input" style="max-width:200px" placeholder="Search accounts" aria-label="Search accounts" bind:value={acctQ} data-testid="admin-search-accounts" /></div>
      <div class="rj-table-scroll"><table class="table"><thead><tr><th>Name</th><th>Type</th><th>Status</th></tr></thead><tbody>{#each accts as a}<tr><td>{a.name}</td><td>{a.type}</td><td><span class="badge {tone(a.status)}">{a.status}</span></td></tr>{/each}</tbody></table></div>
    </section>
  </div>
  <p class="rj-sample-note" style="margin-top:var(--space-md)">Sample data. The real admin gate and reports arrive in a later step.</p>
</div>
