"""Offline structural audit of the Campaign Prisma proposal; NOT Prisma validate."""
from pathlib import Path
import re
import sys

schema = Path(__file__).resolve().parents[1] / 'prisma' / 'schema.campaign.proposal.prisma'
s = schema.read_text(encoding='utf-8')
blocks = {}
for m in re.finditer(r'^model\s+(\w+)\s*\{', s, re.M):
    start = m.end(); depth = 1; pos = start
    while depth and pos < len(s):
        if s[pos] == '{': depth += 1
        if s[pos] == '}': depth -= 1
        pos += 1
    blocks[m.group(1)] = s[start:pos-1]

errors = []
checks = 0
for model, body in blocks.items():
    uniques = []
    for line in body.splitlines():
        line = line.strip()
        if re.search(r'\s@id(?:\s|$)', line) or re.search(r'\s@unique(?:\s|$)', line):
            uniques.append([line.split()[0]])
        mat = re.search(r'@@(?:unique|id)\(\[([^]]+)\]', line)
        if mat:
            uniques.append([p.strip() for p in mat.group(1).split(',')])
    blocks[model] = (body, uniques)

for model, (body, _) in blocks.items():
    for line in body.splitlines():
        if '@relation(' not in line or 'references:' not in line:
            continue
        m = re.match(r'\s*(\w+)\s+(\w+)\??\s+@relation\(', line)
        if not m: continue
        target = m.group(2)
        fields = re.search(r'fields:\s*\[([^]]+)\]', line)
        refs = re.search(r'references:\s*\[([^]]+)\]', line)
        if not fields or not refs: continue
        local = [x.strip() for x in fields.group(1).split(',')]
        remote = [x.strip() for x in refs.group(1).split(',')]
        checks += 1
        if target not in blocks:
            errors.append(f'{model}.{m.group(1)}: unknown model {target}')
            continue
        if len(local) != len(remote):
            errors.append(f'{model}.{m.group(1)}: field/reference arity mismatch')
        if remote not in blocks[target][1]:
            errors.append(f'{model}.{m.group(1)}: {target} {remote} is not a declared unique key')
        for f in local:
            if not re.search(r'^\s*'+re.escape(f)+r'\s+\w+', body, re.M):
                errors.append(f'{model}.{m.group(1)}: local field {f} missing')
        for f in remote:
            if not re.search(r'^\s*'+re.escape(f)+r'\s+\w+', blocks[target][0], re.M):
                errors.append(f'{model}.{m.group(1)}: target field {f} missing')

print(f'Models: {len(blocks)}; foreign-key declarations checked: {checks}; errors: {len(errors)}')
for err in errors: print('ERROR:', err)
print('NOTE: This is a limited offline reference audit, NOT prisma validate.')
sys.exit(bool(errors))
