# Chạy InvenTree bằng waitress trong venv của đúng phiên bản. Hai chế độ:
#   python serve.py prepare <home>              dựng một lần dữ liệu chuẩn vào <home>/golden (vài phút)
#   python serve.py run <home> <live> <port>    chép dữ liệu chuẩn ra <live> và phục vụ ở 127.0.0.1:<port>
# <home> = external/inventree/<phiên bản>, gồm src/, venv/, gtk/, dl/frontend-build.zip.
# InvenTree không có endpoint reset và khởi động mất khoảng 15 giây, nên reset làm ngay trong tiến trình:
# chặn request mới, chờ request đang chạy xong, khôi phục SQLite (backup API) và media, xóa cache Django.
# Địa chỉ reset là /__qc_internal/reset, chỉ wrapper.mjs gọi (token nội bộ QC_INTERNAL_TOKEN).
import base64
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import threading
import time
import urllib.request
import zipfile
from pathlib import Path

HOST = '127.0.0.1'
ADMIN = 'qc_admin'
USER_PASSWORD = 'Qa-Passw0rd!2026'
ALL = ('view', 'add', 'change', 'delete')
VIEW = ('view',)
EVERY_ROLE = ('part_category', 'part', 'pricing', 'bom', 'stock_location', 'stock', 'build',
              'purchase_order', 'sales_order', 'return_order', 'transfer_order')
# Người dùng chuẩn và quyền theo vai trò (nhóm InvenTree). Vai trò không nêu thì không có quyền.
USERS = {
    'qa_manager': {role: ALL for role in EVERY_ROLE},
    'qa_buyer': {**{role: VIEW for role in EVERY_ROLE}, 'purchase_order': ALL, 'stock': ('view', 'add', 'change')},
    'qa_viewer': {role: VIEW for role in EVERY_ROLE},
}
# Bật các tính năng nghiệp vụ mặc định đang tắt; tắt mọi việc cần gọi ra ngoài.
SETTINGS = {
    'RETURNORDER_ENABLED': True,
    'TRANSFERORDER_ENABLED': True,
    'STOCK_ENABLE_EXPIRY': True,
    'PROJECT_CODES_ENABLED': True,
    'INVENTREE_UPDATE_CHECK_INTERVAL': 0,
    'PLUGIN_UPDATE_CHECK': False,
    'PRICING_AUTO_UPDATE': False,
}


def environment(home: Path, data: Path, port: int) -> dict:
    """Biến môi trường cấu hình InvenTree (theo tài liệu start/config); data chứa db và media."""
    golden = home / 'golden'
    dlls = home / 'gtk' / 'mingw64' / 'bin'
    backend = next((home / 'src').iterdir()) / 'src' / 'backend' / 'InvenTree'
    return {
        'INVENTREE_DB_ENGINE': 'sqlite3',
        'INVENTREE_DB_NAME': str(data / 'db.sqlite3'),
        'INVENTREE_MEDIA_ROOT': str(data / 'media'),
        'INVENTREE_STATIC_ROOT': str(golden / 'static'),
        'INVENTREE_BACKUP_DIR': str(data / 'backup'),
        'INVENTREE_CONFIG_FILE': str(data / 'config.yaml'),
        'INVENTREE_PLUGIN_FILE': str(data / 'plugins.txt'),
        'INVENTREE_PLUGIN_DIR': str(data / 'plugins'),
        'INVENTREE_OIDC_PRIVATE_KEY_FILE': str(data / 'oidc.pem'),
        'INVENTREE_SECRET_KEY': 'qc-local-only-secret-key-for-temporary-data-0123456789',
        'INVENTREE_SITE_URL': f'http://{HOST}:{port}',
        'INVENTREE_PLUGINS_ENABLED': 'False',
        'INVENTREE_DEBUG': 'False',
        'INVENTREE_LOG_LEVEL': 'WARNING',
        'INVENTREE_TIMEZONE': 'UTC',
        'DJANGO_SETTINGS_MODULE': 'InvenTree.settings',
        'PYTHONPATH': str(backend),
        'PYTHONUTF8': '1',
        'WEASYPRINT_DLL_DIRECTORIES': str(dlls),
        'FONTCONFIG_PATH': str(home / 'gtk' / 'mingw64' / 'etc' / 'fonts'),
        # Chặn gọi ra ngoài: mọi HTTP qua proxy không tồn tại, trừ địa chỉ cục bộ.
        'HTTP_PROXY': 'http://127.0.0.1:9',
        'HTTPS_PROXY': 'http://127.0.0.1:9',
        'NO_PROXY': '127.0.0.1,localhost',
    }


def copy_data(source: Path, live: Path) -> None:
    """Khôi phục db, media và file cấu hình từ dữ liệu chuẩn (db chép bằng backup API của SQLite)."""
    live.mkdir(parents=True, exist_ok=True)
    src = sqlite3.connect(source / 'db.sqlite3')
    dst = sqlite3.connect(live / 'db.sqlite3', timeout=10)
    try:
        src.backup(dst)
    finally:
        dst.close()
        src.close()
    media = live / 'media'
    if media.exists():
        shutil.rmtree(media)
    shutil.copytree(source / 'media', media)


class Gate:
    """Bọc WSGI: đếm request đang chạy; reset chạy một mình."""

    def __init__(self, app, golden: Path, live: Path, token: str):
        self.app, self.golden, self.live, self.token = app, golden, live, token
        self.cond = threading.Condition()
        self.active = 0
        self.resetting = False

    def __call__(self, environ, start_response):
        if environ.get('PATH_INFO', '') == '/__qc_internal/reset':
            return self.reset(environ, start_response)
        with self.cond:
            self.cond.wait_for(lambda: not self.resetting, timeout=20)
            self.active += 1
        try:
            result = self.app(environ, start_response)
            try:
                body = b''.join(result)  # đọc hết trong cổng để không còn truy vấn nào chạy sau đó
            finally:
                if hasattr(result, 'close'):
                    result.close()
            return [body]
        finally:
            with self.cond:
                self.active -= 1
                self.cond.notify_all()

    def reset(self, environ, start_response):
        def answer(status, payload):
            body = json.dumps(payload).encode()
            start_response(status, [('Content-Type', 'application/json'), ('Content-Length', str(len(body)))])
            return [body]

        if environ.get('REQUEST_METHOD') != 'POST' or environ.get('HTTP_X_QC_INTERNAL') != self.token:
            return answer('403 Forbidden', {'message': 'sai token'})
        started = time.time()
        with self.cond:
            if self.resetting:
                return answer('409 Conflict', {'message': 'đang reset'})
            self.resetting = True
        try:
            with self.cond:
                if not self.cond.wait_for(lambda: self.active == 0, timeout=8):
                    return answer('500 Internal Server Error', {'message': 'còn request chưa xong'})
            from django.core.cache import caches
            from django.db import connections
            connections.close_all()
            copy_data(self.golden, self.live)
            for cache in caches.all():
                cache.clear()
            return answer('200 OK', {'ok': True, 'ms': int((time.time() - started) * 1000)})
        finally:
            with self.cond:
                self.resetting = False
                self.cond.notify_all()


def run(home: Path, live: Path, port: int, public_port: int, golden: Path | None) -> None:
    if golden:
        copy_data(golden, live)
        for name in ('config.yaml', 'plugins.txt', 'oidc.pem'):
            shutil.copyfile(golden / name, live / name)
    env = environment(home, live, public_port)
    os.environ.update(env)
    os.chdir(live)
    sys.path.insert(0, env['PYTHONPATH'])
    from django.core.wsgi import get_wsgi_application
    from waitress import serve
    app = get_wsgi_application()
    if golden:
        app = Gate(app, golden, live, os.environ['QC_INTERNAL_TOKEN'])
    serve(app, host=HOST, port=port, threads=8, _quiet=True)


def call(port: int, auth: str, method: str, path: str, body=None):
    request = urllib.request.Request(
        f'http://{HOST}:{port}{path}', method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={'Authorization': auth, 'Content-Type': 'application/json'})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(request, timeout=60) as response:
        return json.loads(response.read() or 'null')


def prepare(home: Path) -> None:
    password = os.environ['QC_ADMIN_PASSWORD']
    golden = home / 'golden'
    if golden.exists():
        sys.exit(f'Đã có {golden}: xóa tay nếu muốn dựng lại')
    (golden / 'media').mkdir(parents=True)
    env = {**os.environ, **environment(home, golden, 3490), 'DJANGO_SUPERUSER_PASSWORD': password}
    backend = Path(env['PYTHONPATH'])

    def manage(*args):
        print('manage', args[0], flush=True)
        subprocess.run([sys.executable, str(backend / 'manage.py'), *args], env=env, cwd=golden, check=True,
                       stdout=subprocess.DEVNULL)

    # Giao diện dựng sẵn do dự án phát hành: đặt đúng chỗ "frontend-download" đặt, rồi collectstatic.
    with zipfile.ZipFile(home / 'dl' / 'frontend-build.zip') as archive:
        archive.extractall(backend / 'web' / 'static' / 'web')
    manage('migrate', '--noinput')
    manage('createsuperuser', '--noinput', '--username', ADMIN, '--email', f'{ADMIN}@example.test')
    manage('collectstatic', '--noinput')

    port = 3498 if home.name.endswith('.0') else 3497
    server = subprocess.Popen([sys.executable, __file__, 'raw', str(home), str(golden), str(port)], env=env)
    try:
        auth = 'Basic ' + base64.b64encode(f'{ADMIN}:{password}'.encode()).decode()
        deadline = time.time() + 90
        while True:
            try:
                call(port, auth, 'GET', '/api/user/me/')
                break
            except OSError:
                if time.time() > deadline or server.poll() is not None:
                    raise
                time.sleep(0.5)
        for key, value in SETTINGS.items():
            call(port, auth, 'PATCH', f'/api/settings/global/{key}/', {'value': value})
        for username, roles in USERS.items():
            group = call(port, auth, 'POST', '/api/user/group/', {'name': f'{username}_role'})
            for rule in group['roles']:
                allowed = roles.get(rule['name'], ())
                call(port, auth, 'PATCH', f"/api/user/ruleset/{rule['pk']}/",
                     {f'can_{action}': action in allowed for action in ALL})
            user = call(port, auth, 'POST', '/api/user/', {
                'username': username, 'email': f'{username}@example.test', 'first_name': 'QA',
                'last_name': username.split('_')[1], 'group_ids': [group['pk']]})
            call(port, auth, 'PATCH', f"/api/user/{user['pk']}/set-password/",
                 {'password': USER_PASSWORD, 'override_warning': True})
            mine = 'Basic ' + base64.b64encode(f'{username}:{USER_PASSWORD}'.encode()).decode()
            granted = call(port, mine, 'GET', '/api/user/me/roles/')
            print(username, 'groups', len(call(port, auth, 'GET', f"/api/user/{user['pk']}/")['groups']),
                  'po', granted['roles'].get('purchase_order'), flush=True)
    finally:
        server.kill()
        server.wait()
    db = sqlite3.connect(golden / 'db.sqlite3')
    db.execute('PRAGMA wal_checkpoint(TRUNCATE)')
    db.close()
    print('xong', golden, flush=True)


if __name__ == '__main__':
    mode, home = sys.argv[1], Path(sys.argv[2]).resolve()
    if mode == 'prepare':
        prepare(home)
    elif mode == 'raw':  # chỉ dùng khi prepare: phục vụ thẳng trên thư mục đã cho
        run(home, Path(sys.argv[3]).resolve(), int(sys.argv[4]), 3490, None)
    elif mode == 'run':
        live, port = Path(sys.argv[3]).resolve(), int(sys.argv[4])
        run(home, live, port, int(os.environ['QC_PUBLIC_PORT']), home / 'golden')
    else:
        sys.exit('Dùng: serve.py prepare|run <home> [<live> <port>]')
