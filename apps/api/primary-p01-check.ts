import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './src/generated/prisma/client.js';

const url = process.env.DATABASE_URL;
if (!url || new URL(url).pathname !== '/history_learning_backfill_test') {
    throw new Error('Safety stop: TEST database required');
}

const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url })
});

async function main() {
    const where = { slug: { startsWith: 'primary-' } };

    const lessons = await prisma.lesson.count({ where });
    const quizzes = await prisma.quiz.count({
        where: { lesson: where }
    });
    const lessonRevisions = await prisma.lessonRevision.count({
        where: { lesson: where }
    });
    const quizRevisions = await prisma.quizRevision.count({
        where: { quiz: { lesson: where } }
    });

    console.log(JSON.stringify({
        database: 'history_learning_backfill_test',
        lessons,
        quizzes,
        lessonRevisions,
        quizRevisions
    }, null, 2));
}

main()
    .catch(e => {
        console.error(e);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
