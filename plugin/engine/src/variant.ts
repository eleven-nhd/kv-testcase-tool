// Biến thể: cùng bộ test, cùng reset, seed và đăng nhập, chỉ khác bản app được khởi động.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { configPathOf, InputError, readConfigFile, sha256, type Config } from './common.ts';
import { programPath } from './server.ts';

const ALLOWED = ['command', 'cwd', 'env', 'port', 'health', 'healthExpect'];

export const checkVariantName = (name: string) => {
  if (!/^[\w.-]+$/.test(name) || name.includes('..')) throw new InputError(`Tên biến thể không hợp lệ: ${name}`);
  return name;
};

/**
 * Đọc "variants.<tên>.target" từ config của project, hoặc từ file khác (để phiên sinh test không thấy biến thể).
 * Đường dẫn tương đối trong lệnh của biến thể tính từ gốc project chứa file khai báo nó.
 */
export function loadVariant(project: string, base: Config, name: string, file?: string) {
  checkVariantName(name);
  const path = file ? resolve(file) : configPathOf(project);
  const root = !file ? resolve(project) : basename(dirname(path)) === 'qc' ? dirname(dirname(path)) : dirname(path);
  const variants = readConfigFile(path).variants ?? {};
  if (!Object.hasOwn(variants, name)) {
    throw new InputError(`${path} không có variants["${name}"] (đang có: ${Object.keys(variants).join(', ') || 'không có'})`);
  }
  const target = variants[name]?.target;
  const extra = Object.keys(target ?? {}).filter((k) => !ALLOWED.includes(k));
  if (!target || extra.length) {
    throw new InputError(`variants["${name}"].target thiếu hoặc có trường không được đổi: ${extra.join(', ')} (được đổi: ${ALLOWED.join(', ')})`);
  }
  if (base.target.mode !== 'managed') throw new InputError('Biến thể cần target.mode "managed": engine phải tự khởi động app sạch');
  const port: number = target.port ?? base.target.port;
  const merged: Config = {
    ...base,
    target: {
      ...base.target, ...target, port,
      env: { ...base.target.env, ...target.env },
      baseUrl: `http://${base.target.host}:${port}`,
      // Lệnh không bị ghi đè thì vẫn tính đường dẫn theo project gốc.
      root: target.command ? root : resolve(project),
    },
  };
  return { config: merged, source: path, definitionHash: sha256(JSON.stringify(variants[name])) };
}

/** Băm file chương trình, để biết bản gốc và biến thể có thật sự khác nhau. Lệnh tìm trong PATH thì bỏ qua. */
export function programHash(config: Config, project: string): string | null {
  const root = resolve(config.target.root ?? project);
  const head = config.target.command[0]?.replaceAll('{root}', root);
  if (!head || !/[\\/]/.test(head)) return null;
  const path = programPath(head, root);
  return existsSync(path) && statSync(path).isFile() ? createHash('sha256').update(readFileSync(path)).digest('hex') : null;
}
