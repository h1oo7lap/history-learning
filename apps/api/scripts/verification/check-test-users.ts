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
    const users = await prisma.user.findMany({
        select: {
            id: true,
            email: true,
            role: true,
            createdAt: true
        },
        orderBy: {
            createdAt: 'desc'
        }
    });

    console.log('DATABASE: history_learning_backfill_test');
    console.log('TOTAL USERS:', users.length);
    console.table(users);
}

main()
    .catch(e => {
        console.error(e);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
