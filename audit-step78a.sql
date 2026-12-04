BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT current_database(), current_user;
SHOW transaction_read_only;
WITH runs(label,tag,nu,na,ns) AS (VALUES
('G5','hl-e2e-g4-b831380d64ad493aae52573c9fa47590',6,6,5),
('G51A','hl-e2e-g4-ae555f43b88d47a18f1411c396cbd07c',1,1,1),
('G51B','hl-e2e-g4-db527ea433dd47afa5acee756832bd21',3,0,0),
('G51D','hl-e2e-g4-074d6ff8d9174c24bf30a4d75341063b',3,3,3)
), checks AS (
SELECT r.*,u.id uid,u.email,
(SELECT count(*) FROM quiz_attempts a WHERE a."userId"=u.id AND a."quizId"=r.tag||'-quiz') attempts,
(SELECT count(*) FROM quiz_attempts a WHERE a."userId"=u.id AND a."quizId"=r.tag||'-quiz' AND a."submittedAt" IS NOT NULL) submitted,
(SELECT count(*) FROM quiz_attempts a WHERE a."userId"=u.id AND a."quizId"=r.tag||'-quiz' AND (a."quizRevisionId" IS DISTINCT FROM r.tag||'-revision-1' OR (a."submittedAt" IS NOT NULL AND (a.passed IS DISTINCT FROM true OR a."correctAnswers" IS DISTINCT FROM 3 OR a."totalQuestions" IS DISTINCT FROM 3)))) bad_quiz,
(SELECT count(*) FROM campaign_enrollments e WHERE e."userId"=u.id AND e."releaseId"=r.tag||'-release' AND e.status='COMPLETED') completed_enrollment,
(SELECT count(*) FROM node_progress n WHERE n."userId"=u.id AND n."nodeId"=r.tag||'-node' AND n.status='COMPLETED') completed_node,
(SELECT count(*) FROM lesson_revision_completions l WHERE l."userId"=u.id AND l."lessonRevisionId"=r.tag||'-lr') lesson,
(SELECT count(*) FROM node_activity_progress n JOIN quiz_attempts a ON a.id=n."quizAttemptId" WHERE n."userId"=u.id AND n."activityId"=r.tag||'-qa' AND n.status='COMPLETED' AND a."userId"=u.id AND a."quizRevisionId"=r.tag||'-revision-1' AND a."submittedAt" IS NOT NULL AND a.passed) quiz_evidence,
(SELECT count(*) FROM node_activity_progress n JOIN lesson_revision_completions l ON l.id=n."lessonCompletionId" WHERE n."userId"=u.id AND n."activityId"=r.tag||'-la' AND n.status='COMPLETED' AND l."userId"=u.id AND l."lessonRevisionId"=r.tag||'-lr') lesson_evidence,
(SELECT count(*) FROM reward_grants g WHERE g."userId"=u.id AND g."campaignId"=r.tag||'-campaign') grants,
(SELECT count(*) FROM reward_grants g JOIN reward_policies p ON p.id=g."policyId" JOIN exp_transactions t ON t.id=g."expTransactionId" WHERE g."userId"=u.id AND g."campaignId"=r.tag||'-campaign' AND g."releaseId"=r.tag||'-release' AND p."releaseId"=g."releaseId" AND p.scope=g.scope AND t."userId"=u.id AND t.amount=g."grantedExp" AND p."expAmount"=g."grantedExp" AND NOT g."cardGranted" AND ((g.scope='NODE' AND g."grantedExp"=30 AND g."nodeIdentityId"=r.tag||'-identity' AND p."nodeId"=r.tag||'-node') OR (g.scope='CAMPAIGN' AND g."grantedExp"=100 AND g."nodeIdentityId" IS NULL AND p."nodeId" IS NULL))) valid_grants
FROM runs r LEFT JOIN users u ON u.email LIKE r.tag||'-%@example.com'
)
SELECT label, count(uid) users, sum(attempts) attempts,sum(submitted) submitted,sum(grants) grants,
CASE WHEN current_database()='history_learning' THEN CASE WHEN count(uid)=0 THEN 'PASS' ELSE 'FAIL' END
WHEN count(uid)=nu AND sum(attempts)=na AND sum(submitted)=ns AND bool_and(bad_quiz=0 AND attempts<=1 AND submitted<=1 AND completed_enrollment=submitted AND completed_node=submitted AND lesson=attempts AND quiz_evidence=submitted AND lesson_evidence>=submitted AND grants=2*submitted AND valid_grants=grants) THEN 'PASS' ELSE 'FAIL' END result
FROM checks GROUP BY label,nu,na,ns ORDER BY label;
SELECT 'balance_mismatch',count(*) FROM users u LEFT JOIN (SELECT "userId",sum(amount) balance FROM exp_transactions GROUP BY "userId") t ON t."userId"=u.id WHERE u."totalExp" IS DISTINCT FROM coalesce(t.balance,0);
SELECT 'applied',count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL;
SELECT 'unfinished',count(*) FROM "_prisma_migrations" WHERE finished_at IS NULL AND rolled_back_at IS NULL;
ROLLBACK;
