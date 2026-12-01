<!-- Aviso discreto da atualização automática do desktop (baixa, instala e reinicia sozinho). -->
<script lang="ts">
	import { app } from '$lib/state.svelte';
	import ProgressBar from '$lib/components/ProgressBar.svelte';
	import { RefreshCw } from 'lucide-svelte';

	const u = $derived(app.selfUpdate);
</script>

{#if u}
	<div class="notice pop" role="status" aria-live="polite">
		<RefreshCw size={16} class="spin" />
		<div class="min-w-0 flex-1">
			<ProgressBar
				value={u.progress / 100}
				indeterminate={u.progress === 0 && !u.restarting}
				label={u.restarting ? `Reiniciando na v${u.version}…` : `Atualizando para v${u.version}…`}
				detail={u.restarting ? undefined : `${u.progress}%`}
			/>
		</div>
	</div>
{/if}

<style>
	.notice {
		position: fixed;
		left: 18px;
		bottom: 18px;
		z-index: 60;
		display: flex;
		align-items: center;
		gap: 10px;
		width: min(340px, calc(100vw - 36px));
		padding: 11px 12px;
		background: var(--tp-panel);
		box-shadow: inset 0 2px 0 #2f3d36, inset 2px 0 0 #2f3d36, inset -2px 0 0 #0a0e0c, inset 0 -2px 0 #0a0e0c, 0 0 0 2px #000, 0 8px 24px rgba(0, 0, 0, 0.5);
		border-left: 4px solid var(--tp-green);
		font-size: 13px;
	}
	.notice :global(.spin) {
		flex: none;
		color: var(--tp-green);
		animation: tp-spin 1.2s linear infinite;
	}
	@media (prefers-reduced-motion: reduce) {
		.notice :global(.spin) {
			animation: none;
		}
	}
</style>
