import json
import os
from pathlib import Path
import subprocess
import tempfile
from datetime import datetime

base = Path('/var/lib/kartakontenta')
keys = base / 'insights-transport'
path = base / 'social-insights.json'
data = subprocess.run(
    ['ssh', '-i', str(keys / 'id_ed25519'), '-o', 'IdentitiesOnly=yes',
     '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
     '-o', 'UserKnownHostsFile=' + str(keys / 'known_hosts'),
     '-o', 'ConnectTimeout=7', 'root@132.243.123.236'],
    check=True, capture_output=True, timeout=20,
).stdout
if len(data) > 2_000_000:
    raise ValueError('Snapshot exceeds the import limit')
snapshot = json.loads(data)
new_at = datetime.fromisoformat(snapshot['collectedAt'])
if not isinstance(snapshot.get('posts'), list) or not isinstance(snapshot.get('accounts'), list):
    raise ValueError('Invalid snapshot')
if not path.exists() or new_at > datetime.fromisoformat(json.loads(path.read_bytes())['collectedAt']):
    with tempfile.NamedTemporaryFile(dir=base, delete=False) as tmp:
        try:
            tmp.write(data)
            tmp.flush()
            os.fsync(tmp.fileno())
            os.replace(tmp.name, path)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
print(f'Snapshot verified: {len(snapshot["posts"])} items')
