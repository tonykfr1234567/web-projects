"""Public repository zero-leak security & privacy audit gate.

Runs both locally and in GitHub Actions to guarantee no secrets, private credentials,
non-example email addresses, personal local filesystem paths, blocked binaries, or
oversized files ever enter the public repository.
"""
from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
MAX_FILE_BYTES = 5 * 1024 * 1024

BLOCKED_EXTS = {
    '.db', '.db-journal', '.sqlite', '.sqlite3', '.pem', '.key', '.p12', '.pfx',
    '.env', '.blend', '.glb', '.mp4', '.mov', '.wav', '.mp3',
    '.xlsx', '.xls', '.docx', '.doc', '.pdf', '.zip', '.7z', '.gdoc', '.gsheet',
    '.pyc', '.jar', '.exe', '.dll',
}

ALLOWED_EMAIL_DOMAINS = {
    'example.com',
    'example.org',
    'example.net',
    'users.noreply.github.com',
    'localhost',
}

EMAIL_RE = re.compile(r'(?<![A-Za-z0-9._%+-])([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})(?![A-Za-z0-9._%+-])')


def _secret_patterns():
    cn_my_drive_trad = '\u6211\u7684\u96f2\u7aef\u786c\u789f'
    cn_my_drive_simp = '\u6211\u7684\u4e91\u7aef\u786c\u76d8'
    cn_workflow = '\u5de5\u4f5c\u6d41'
    cn_cjk_range = '\u4e00-\u9fff'
    return [
        ('private_key', re.compile('-----BEGIN ' + r'(?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----')),
        ('github_token', re.compile(r'\b(?:' + 'gh' + r'[pousr]_[A-Za-z0-9]{30,}|' + 'github_pat' + r'_[A-Za-z0-9_]{40,})\b')),
        ('api_sk_key', re.compile(r'\b' + 'sk' + r'-[A-Za-z0-9_-]{32,}\b')),
        ('google_api_key', re.compile(r'\b' + 'AI' + 'za' + r'[0-9A-Za-z\-_]{35}\b')),
        ('aws_access_key', re.compile(r'\b' + 'AK' + 'IA' + r'[0-9A-Z]{16}\b')),
        ('local_windows_user_path', re.compile(r'[A-Za-z]:[/\\]{1,2}Users[/\\]{1,2}[A-Za-z0-9._-]+', re.I)),
        ('local_dropbox_path', re.compile(r'[A-Za-z]:[/\\]{1,2}Dropbox[/\\]{1,2}', re.I)),
        (
            'private_cloud_drive_root',
            re.compile(
                r'(?:[A-Za-z]:[/\\]{1,2})?(?:My Drive|OneDrive|iCloud Drive|Google Drive)[/\\]'
                + r'|(?:[HG]:[/\\]{1,2})?' + cn_my_drive_trad
                + r'|(?:[HG]:[/\\]{1,2})?' + cn_my_drive_simp,
                re.I,
            ),
        ),
        (
            'private_workspace_path',
            re.compile(
                r'[A-Za-z0-9_]+' + cn_workflow
                + r'|[' + cn_cjk_range + r']+gmail_PM'
                + r'|(?<![A-Za-z0-9_])[HG]:[/\\]{1,2}[^\s"\x27`]+',
                re.I,
            ),
        ),
    ]


def main() -> int:
    patterns = _secret_patterns()
    violations: list[dict] = []
    scanned = 0

    for p in sorted(ROOT.rglob('*')):
        if not p.is_file():
            continue
        rel = str(p.relative_to(ROOT)).replace('\\', '/')
        if rel.startswith('.git/'):
            continue
        scanned += 1
        ext = p.suffix.lower()
        if ext in BLOCKED_EXTS or p.name.lower() in {'.env', '.telemetry_export_key'}:
            violations.append({'file': rel, 'rule': 'blocked_extension_or_filename'})
            continue
        sz = p.stat().st_size
        if sz > MAX_FILE_BYTES:
            violations.append({'file': rel, 'rule': 'file_too_large', 'bytes': sz})
            continue
        for label, rgx in patterns:
            if rgx.search(rel):
                violations.append({'file': rel, 'rule': f'path:{label}'})
                break
        if ext in {'.png', '.ico', '.webp', '.jpg', '.jpeg'}:
            continue
        if rel == 'scripts/security_audit.py' or rel.endswith('package-lock.json'):
            continue

        txt = p.read_text(encoding='utf-8', errors='ignore')
        for label, rgx in patterns:
            if rgx.search(txt):
                violations.append({'file': rel, 'rule': label})

        for m in EMAIL_RE.finditer(txt):
            addr = m.group(1)
            domain = addr.rsplit('@', 1)[-1].lower()
            if domain not in ALLOWED_EMAIL_DOMAINS:
                violations.append({'file': rel, 'rule': 'non_example_email', 'sample': addr[:40]})
                break

    if violations:
        print(f'SECURITY_AUDIT_FAILED: {len(violations)} violation(s) across {scanned} files')
        for v in violations[:20]:
            print('  -', v)
        return 1

    print(f'SECURITY_AUDIT_OK: scanned={scanned} violations=0')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
