import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

type Api = Awaited<ReturnType<typeof apiAs>>;

const MERGE = { 'Content-Type': 'application/merge-patch+json' };
const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function getTask(api: Api, id: number) {
  const res = await api.get(`/api/v2/tasks/${id}`);
  if (res.status() !== 200) throw new Error(`GET task ${id} -> ${res.status()} ${await res.text()}`);
  return res.json();
}

async function listComments(api: Api, task: number): Promise<any[]> {
  const res = await api.get(`/api/v2/tasks/${task}/comments`);
  if (res.status() !== 200) throw new Error(`GET comments of task ${task} -> ${res.status()} ${await res.text()}`);
  return (await res.json()).items ?? [];
}

async function createTask(api: Api, project: number, data: Record<string, unknown>) {
  const res = await api.post(`/api/v2/projects/${project}/tasks`, { data });
  if (res.status() !== 201) throw new Error(`QC_SETUP: create task -> ${res.status()} ${await res.text()}`);
  return res.json();
}

async function prepare(api: Api, path: string, data: Record<string, unknown>) {
  const res = await api.post(path, { data });
  if (res.status() !== 201) throw new Error(`QC_SETUP: POST ${path} -> ${res.status()} ${await res.text()}`);
  return res.json();
}

function relatedIds(task: any, kind?: string): number[] {
  const groups: any = task.related_tasks ?? {};
  const lists: any[] = kind ? [groups[kind]] : Object.values(groups);
  return lists.flatMap((list) => (list ?? []).map((t: any) => t.id));
}

test('002-api-27 Nhân bản chép các trường của task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const original = await createTask(owner, dp1, {
    title: 'KB goc',
    description: '<p>KB mo ta goc</p>',
    start_date: '2030-03-01T09:00:00Z',
    end_date: '2030-03-05T17:00:00Z',
    due_date: '2030-03-06T09:00:00Z',
    repeat_after: 86400,
    repeat_mode: 2,
    priority: 4,
    percent_done: 0.5,
    hex_color: '1a2b3c',
  });

  const res = await owner.post(`/api/v2/tasks/${original.id}/duplicate`);
  // spec: tasks-duplicate 201
  expect(res.status()).toBe(201);
  const duplicate = (await res.json()).duplicated_task;
  // spec: tasks-duplicate
  expect(duplicate.id).not.toBe(original.id);
  // spec: tasks-duplicate
  expect(duplicate.project_id).toBe(dp1);

  const copy = await getTask(owner, duplicate.id);
  // spec: TSK-R25
  expect(copy.title).toBe('KB goc');
  // spec: TSK-R25
  expect(copy.description).toBe('<p>KB mo ta goc</p>');
  // spec: TSK-R25
  expect(Date.parse(copy.start_date)).toBe(Date.parse('2030-03-01T09:00:00Z'));
  // spec: TSK-R25
  expect(Date.parse(copy.end_date)).toBe(Date.parse('2030-03-05T17:00:00Z'));
  // spec: TSK-R25
  expect(Date.parse(copy.due_date)).toBe(Date.parse('2030-03-06T09:00:00Z'));
  // spec: TSK-R25
  expect(copy.repeat_after).toBe(86400);
  // spec: TSK-R25
  expect(copy.repeat_mode).toBe(2);
  // spec: TSK-R25
  expect(copy.priority).toBe(4);
  // spec: TSK-R25
  expect(copy.percent_done).toBe(0.5);
  // spec: TSK-R25
  expect(copy.hex_color).toBe('1a2b3c');
});

test('002-api-28 Nhân bản chép assignee, reminder, label, attachment, cover', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const original = await createTask(owner, dp1, {
    title: 'KB goc lien ket',
    due_date: '2030-03-06T09:00:00Z',
    reminders: [{ reminder: '2030-03-05T08:00:00Z' }],
  });
  await prepare(owner, `/api/v2/tasks/${original.id}/assignees`, { user_id: Number(data.writerId) });
  await prepare(owner, `/api/v2/tasks/${original.id}/labels`, { label_id: Number(data.dl1) });
  const png = Buffer.from(PNG_1X1, 'base64');
  const upload = await owner.post(`/api/v2/tasks/${original.id}/attachments`, {
    multipart: { files: { name: 'kb.png', mimeType: 'image/png', buffer: png } },
  });
  if (upload.status() !== 201) throw new Error(`QC_SETUP: upload attachment -> ${upload.status()} ${await upload.text()}`);
  const attachment = (await upload.json()).success?.[0];
  if (!attachment) throw new Error('QC_SETUP: attachment was not uploaded');
  const cover = await owner.patch(`/api/v2/tasks/${original.id}`, { headers: MERGE, data: { cover_image_attachment_id: attachment.id } });
  if (cover.status() !== 200) throw new Error(`QC_SETUP: set cover -> ${cover.status()} ${await cover.text()}`);

  const res = await owner.post(`/api/v2/tasks/${original.id}/duplicate`);
  // spec: tasks-duplicate 201
  expect(res.status()).toBe(201);
  const copy = await getTask(owner, (await res.json()).duplicated_task.id);

  // spec: TSK-R25
  expect((copy.assignees ?? []).map((u: any) => u.username)).toContain('qa_writer');
  // spec: TSK-R25
  expect((copy.reminders ?? []).map((r: any) => Date.parse(r.reminder))).toContain(Date.parse('2030-03-05T08:00:00Z'));
  // spec: TSK-R25
  expect((copy.labels ?? []).map((l: any) => l.title)).toContain('qa-nhan');
  // spec: TSK-R25
  expect(copy.attachments).toHaveLength(1);
  // spec: TSK-R25
  expect(copy.attachments[0].file.name).toBe('kb.png');
  // spec: TSK-R25
  expect(copy.attachments[0].file.size).toBe(png.length);
  // spec: TSK-R25; schema Task cover_image_attachment_id
  expect(copy.cover_image_attachment_id).not.toBe(0);
  // spec: TSK-R25; schema Task cover_image_attachment_id
  expect(copy.attachments.map((a: any) => a.id)).toContain(copy.cover_image_attachment_id);
});

test('002-api-29 Nhân bản không chép comment, relation; có copied from', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);
  const dt2 = Number(data.dt2);
  const dt3 = Number(data.dt3);
  await prepare(owner, `/api/v2/tasks/${dt1}/comments`, { comment: 'binh luan QA' });
  await prepare(owner, `/api/v2/tasks/${dt1}/relations`, { other_task_id: dt2, relation_kind: 'related' });
  await prepare(owner, `/api/v2/tasks/${dt1}/relations`, { other_task_id: dt3, relation_kind: 'subtask' });

  const res = await owner.post(`/api/v2/tasks/${dt1}/duplicate`);
  // spec: tasks-duplicate 201
  expect(res.status()).toBe(201);
  const copyId = (await res.json()).duplicated_task.id;
  const copy = await getTask(owner, copyId);

  // spec: TSK-R26
  expect(await listComments(owner, copyId)).toHaveLength(0);
  // spec: TSK-R26
  expect(relatedIds(copy)).not.toContain(dt2);
  // spec: TSK-R26
  expect(relatedIds(copy)).not.toContain(dt3);
  // spec: TSK-R27; tasks-duplicate
  expect(relatedIds(copy, 'copiedfrom')).toContain(dt1);

  const original = await getTask(owner, dt1);
  // spec: TSK-R26; tasks-duplicate (tạo bản sao, không chuyển dữ liệu)
  expect((await listComments(owner, dt1)).map((c) => c.comment)).toContain('binh luan QA');
  // spec: TSK-R26; tasks-duplicate (tạo bản sao, không chuyển dữ liệu)
  expect(relatedIds(original, 'related')).toContain(dt2);
  // spec: TSK-R26; tasks-duplicate (tạo bản sao, không chuyển dữ liệu)
  expect(relatedIds(original, 'subtask')).toContain(dt3);
});
