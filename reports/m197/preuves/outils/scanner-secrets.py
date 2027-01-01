from pathlib import Path
import re
import sys

patterns = {
    'supabase_secret': re.compile(rb'sb_secret_[A-Za-z0-9_-]+'),
    'supabase_publishable': re.compile(rb'sb_publishable_[A-Za-z0-9_-]+'),
    'jwt': re.compile(rb'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+'),
    'private_key': re.compile(rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
    'github_token': re.compile(rb'(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})'),
    'url_userinfo': re.compile(rb'https?://[^\s/:@]+:[^\s/@]+@'),
    'assigned_secret': re.compile(rb'(?i)(?:SECRET_KEY|SERVICE_ROLE_KEY|SUPABASE_SERVICE_ROLE_KEY|PIN_PEPPER|AI_API_KEY)=(?!%)[^\s\'";]{4,}'),
}
roots = [Path(arg) for arg in sys.argv[1:]]
findings = []
files = 0
for root in roots:
    candidates = [root] if root.is_file() else root.rglob('*')
    for path in candidates:
        if not path.is_file() or path.suffix.lower() in {'.png', '.jpg', '.jpeg', '.webp', '.zip'}:
            continue
        files += 1
        data = path.read_bytes()
        for category, pattern in patterns.items():
            count = len(pattern.findall(data))
            if count:
                findings.append((str(path), category, count))
print(f'files_scanned={files}')
print(f'finding_groups={len(findings)}')
for path, category, count in findings:
    print(f'{path}: {category} count={count} (value not displayed)')
