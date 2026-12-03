import type { APIRequestContext } from '@playwright/test';

export async function resetApp(request: APIRequestContext): Promise<void> {
  const res = await request.fetch("/__reset", { method: "POST" });
  if (!res.ok()) throw new Error('QC_RESET_FAILED: mã ' + res.status());
}
