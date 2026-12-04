"""Read-only offline checks for Stage 23. Run from api directory."""
from pathlib import Path
import hashlib, re, sys
root = Path.cwd()
schema = root/'prisma/schema.prisma'
s12 = root/'scripts/stage14/stage12_migration.REVIEW_ONLY.sql'
s13 = root/'scripts/stage14/stage13_guards.REVIEW_ONLY.sql'
# The Stage 14 paths are a common layout; allow manual path arguments.
if len(sys.argv) == 4:
    schema, s12, s13 = map(Path, sys.argv[1:])
files = [('schema',schema),('stage12',s12),('stage13',s13)]
missing = [str(p) for _,p in files if not p.is_file()]
if missing:
    print('MISSING FILES:', *missing, sep='\n  ')
    print('Usage: python scripts/stage23/audit-stage23.py prisma/schema.prisma PATH_TO_STAGE12_SQL PATH_TO_STAGE13_SQL')
    sys.exit(2)
contents = {}
for name,p in files:
    b=p.read_bytes(); contents[name]=b.decode('utf-8-sig')
    print(f'{name}: {p} | SHA256 {hashlib.sha256(b).hexdigest()}')
models = set(re.findall(r'(?m)^model\s+(\w+)', contents['schema']))
required = {'Campaign','CampaignRelease','CampaignNodeIdentity','CampaignNode','NodeActivity','RewardPolicy','RewardGrant','NodeProgress','CampaignEnrollment','LessonRevision','QuizRevision'}
missing_models = sorted(required-models)
print('Campaign models missing:', missing_models or 'none')
checks = {
 'NODE reward unique index': 'reward_grants_once_per_stable_node' in contents['stage12'],
 'CAMPAIGN reward unique index': 'reward_grants_once_per_campaign' in contents['stage12'],
 'campaign policy unique index': 'reward_policies_one_campaign_policy_per_release' in contents['stage12'],
 'progress evidence check': 'node_activity_progress_completed_evidence_check' in contents['stage12'],
 'release guard': 'stage13_release_parent_guard' in contents['stage13'],
 'activity completion guard': 'stage13_activity_completion_guard' in contents['stage13'],
 'completed attempt guard': 'stage13_completed_attempt_guard' in contents['stage13'],
}
for k,v in checks.items(): print(('PRESENT' if v else 'MISSING')+': '+k)
print('NOTE: text checks only; not a database migration safety certification.')
if missing_models or not all(checks.values()): sys.exit(1)
