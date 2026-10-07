import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  console.log('Очистка тестовых данных...');

  await prisma.quoteDislike.deleteMany();
  await prisma.quoteLike.deleteMany();
  await prisma.reviewDislike.deleteMany();
  await prisma.reviewLike.deleteMany();

  await prisma.exchange.deleteMany();
  await prisma.quote.deleteMany();
  await prisma.review.deleteMany();
  await prisma.book.deleteMany();
  await prisma.user.deleteMany();

  console.log('Создание пользователей...');

  const alice = await prisma.user.create({
    data: {
      id: 1,
      username: 'alice',
      email: 'alice@example.com',
      passwordHash:
        '$2b$10$TrRAPX9KGCpL0IlfgEe2heW3yPQ97bQrPTVvDpbL2ZXCEaLIeH9Pm',
      bio: 'Люблю классическую литературу и исторические романы.',
      avatar: 'uploads/avatars/1.png',
    },
  });

  const marcus = await prisma.user.create({
    data: {
      id: 2,
      username: 'marcus',
      email: 'marcus@example.com',
      passwordHash:
        '$2b$10$.qLqaMYiUjDIwxRtmX7BTO1R37FHeER.aiGC6OzNM2v0BWZCGYWYu',
      bio: 'Собираю фантастику и современные романы.',
      avatar: 'uploads/avatars/2.png',
    },
  });

  const charlie = await prisma.user.create({
    data: {
      id: 3,
      username: 'charlie',
      email: 'charlie@example.com',
      passwordHash:
        '$2b$10$wVaHlHyTk.wgdz6nvvbxzehlCdY.k8GA4/teDvFD1ERm38qlQHO1q',
      bio: 'Интересуюсь детективами и триллерами.',
      avatar: 'uploads/avatars/3.png',
    },
  });

  console.log('Создание книг...');

  const book1 = await prisma.book.create({
    data: {
      id: 1,
      title: 'Мастер и Маргарита',
      author: 'Михаил Булгаков',
      genre: 'Роман',
      condition: 'USED',
      price: 31.0,
      exchangeAvailable: true,
      description: 'Классический роман Михаила Булгакова.',
      inCatalog: true,
      image: 'uploads/books/1.png',
      ownerId: alice.id,
    },
  });

  const book2 = await prisma.book.create({
    data: {
      id: 2,
      title: '1984',
      author: 'Джордж Оруэлл',
      genre: 'Антиутопия',
      condition: 'USED',
      price: 35.0,
      exchangeAvailable: true,
      description: 'Знаменитая антиутопия о тоталитарном обществе.',
      inCatalog: true,
      image: 'uploads/books/2.png',
      ownerId: marcus.id,
    },
  });

  const book3 = await prisma.book.create({
    data: {
      id: 3,
      title: 'Шерлок Холмс',
      author: 'Артур Конан Дойл',
      genre: 'Детектив',
      condition: 'NEW',
      price: 40.0,
      exchangeAvailable: false,
      description: 'Сборник рассказов о знаменитом детективе.',
      inCatalog: true,
      image: 'uploads/books/3.png',
      ownerId: charlie.id,
    },
  });

  console.log('Создание отзывов...');

  const review1 = await prisma.review.create({
    data: {
      id: 1,
      bookId: book1.id,
      userId: marcus.id,
      text: 'Очень интересный роман, перечитывал несколько раз.',
      rating: 5,
    },
  });

  const review2 = await prisma.review.create({
    data: {
      id: 2,
      bookId: book2.id,
      userId: alice.id,
      text: 'Сильная и актуальная антиутопия.',
      rating: 5,
    },
  });

  const review3 = await prisma.review.create({
    data: {
      id: 3,
      bookId: book3.id,
      userId: marcus.id,
      text: 'Отличный вариант для любителей классических детективов.',
      rating: 4,
    },
  });

  console.log('Создание лайков и дизлайков отзывов...');

  await prisma.reviewLike.createMany({
    data: [
      {
        reviewId: review1.id,
        userId: alice.id,
      },
      {
        reviewId: review2.id,
        userId: charlie.id,
      },
      {
        reviewId: review3.id,
        userId: alice.id,
      },
    ],
  });

  await prisma.reviewDislike.createMany({
    data: [
      {
        reviewId: review1.id,
        userId: charlie.id,
      },
      {
        reviewId: review2.id,
        userId: marcus.id,
      },
      {
        reviewId: review3.id,
        userId: charlie.id,
      },
    ],
  });

  console.log('Создание цитат...');

  const quote1 = await prisma.quote.create({
    data: {
      id: 1,
      text: 'Рукописи не горят.',
      createdAt: new Date('2026-10-01'),
      userId: alice.id,
      bookId: book1.id,
    },
  });

  const quote2 = await prisma.quote.create({
    data: {
      id: 2,
      text: 'Большой Брат следит за тобой.',
      createdAt: new Date('2026-10-02'),
      userId: marcus.id,
      bookId: book2.id,
    },
  });

  const quote3 = await prisma.quote.create({
    data: {
      id: 3,
      text: 'Элементарно, Ватсон.',
      createdAt: new Date('2026-10-03'),
      userId: charlie.id,
      bookId: book3.id,
    },
  });

  console.log('Создание лайков и дизлайков цитат...');

  await prisma.quoteLike.createMany({
    data: [
      {
        quoteId: quote1.id,
        userId: marcus.id,
      },
      {
        quoteId: quote2.id,
        userId: charlie.id,
      },
      {
        quoteId: quote3.id,
        userId: alice.id,
      },
    ],
  });

  await prisma.quoteDislike.createMany({
    data: [
      {
        quoteId: quote1.id,
        userId: charlie.id,
      },
      {
        quoteId: quote2.id,
        userId: alice.id,
      },
      {
        quoteId: quote3.id,
        userId: marcus.id,
      },
    ],
  });

  console.log('Создание предложений обмена...');

  await prisma.exchange.createMany({
    data: [
      {
        id: 1,
        status: 'PENDING',
        requesterId: marcus.id,
        ownerId: alice.id,
        ownerBookId: book1.id,
        requesterBookId: book2.id,
      },
      {
        id: 2,
        status: 'ACCEPTED',
        requesterId: charlie.id,
        ownerId: marcus.id,
        ownerBookId: book2.id,
        requesterBookId: book3.id,
      },
      {
        id: 3,
        status: 'COMPLETED',
        requesterId: alice.id,
        ownerId: charlie.id,
        ownerBookId: book3.id,
        requesterBookId: book1.id,
      },
    ],
  });

  console.log('Seed успешно выполнен!');
}

main()
  .catch((error) => {
    console.error('Ошибка seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
