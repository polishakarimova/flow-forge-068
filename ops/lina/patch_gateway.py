"""Prepare the small integration patch against the installed Lina gateway."""
import argparse
from pathlib import Path

ANCHOR = 'log = logging.getLogger(\'lina.hermes\')\n'
IMPORT = 'from lina_queue_command import handle as queue_publication\n'
GROUP_START = '    async def _handle_group_work(self, event):\n'
DM_START = '    async def _handle_work_message(self, event):\n'
HANDLER = (
    '        queued = await queue_publication(event, OWNER)\n'
    '        if queued is not None:\n'
    '            return queued\n'
)

def patch(text):
    if IMPORT in text:
        if text.count(HANDLER) == 2:
            return text
        raise ValueError('Gateway already has an incomplete queue integration')
    expected = {ANCHOR: 1, GROUP_START: 1, DM_START: 1}
    if any(text.count(fragment) != count for fragment, count in expected.items()):
        raise ValueError('Gateway differs from the tested version')
    text = text.replace(ANCHOR, ANCHOR + IMPORT)
    for anchor in (GROUP_START, DM_START):
        text = text.replace(anchor, anchor + HANDLER)
    return text


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    patched = patch(args.source.read_text(encoding='utf-8'))
    compile(patched, str(args.output), 'exec')
    with args.output.open('x', encoding='utf-8') as result:
        result.write(patched)
