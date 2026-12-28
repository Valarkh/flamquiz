from pathlib import Path
from hashlib import sha256
import json
import re
import sys

root = Path(__file__).resolve().parents[2]
report_path = root / 'reports/M138/M138-01.md'
acceptance_path = root / 'tests/M138/ACCEPTATION.md'
checks = []

def check(name, condition):
    checks.append({'check': name, 'pass': bool(condition)})

report = report_path.read_text(encoding='utf-8') if report_path.exists() else ''
acceptance = acceptance_path.read_text(encoding='utf-8') if acceptance_path.exists() else ''

for defect in range(1, 13):
    check(f'F-{defect:02d} possède une correction', f'F-{defect:02d}' in report)
for test_id in range(1, 16):
    check(f'T{test_id:02d} est documenté', f'T{test_id:02d}' in acceptance)
for term in ('operationId', 'baseRevision', 'CAS', 'profileId', 'operationReceipts', 'rewardEvents', 'lastSeenRevision', 'Ne pas ouvrir aux familles'):
    check(f'Architecture contient {term}', term in report)
for term in ('backend réel', 'deux appareils physiques', 'Simulation', 'Navigateur réel'):
    check(f'Acceptation distingue {term}', term.lower() in acceptance.lower())

expected_hashes = {
    'FlamQuiz-vivante.html': '1d5107cdc98c844007a241c8053df6f061990308c9b45d3752e0cdc68b6fbfde',
    'reports/M136/M136-01.md': '28d3f96a1398617ef1f1954e2c2bd291b40c1cbd90fd9b3c31a057f490ca3be4',
    'reports/M137-SYNC/M137-SYNC-01.md': '77129f54842620f2eb5b2f58a8278672f2a1b694c5e3586edbc47eede234d885'
}
for name, expected in expected_hashes.items():
    path = root / name
    actual = sha256(path.read_bytes()).hexdigest() if path.exists() else ''
    check(f'Preservation {name}', actual == expected)

secret_patterns = {
    'GitHub token': re.compile(r'gh[pousr]_[A-Za-z0-9_]{20,}'),
    'GitHub fine-grained token': re.compile(r'github_pat_[A-Za-z0-9_]{20,}'),
    'API key': re.compile(r'AIza[0-9A-Za-z_-]{20,}'),
    'Private key': re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY-----')
}
for path in (report_path, acceptance_path):
    text = path.read_text(encoding='utf-8') if path.exists() else ''
    for label, pattern in secret_patterns.items():
        check(f'Absence {label} dans {path.name}', not pattern.search(text))

for result in checks:
    print(('PASS' if result['pass'] else 'FAIL') + ' ' + result['check'])
failed = [result for result in checks if not result['pass']]
print(json.dumps({'checks': len(checks), 'passed': len(checks) - len(failed), 'failed': len(failed)}, ensure_ascii=False))
sys.exit(1 if failed else 0)
