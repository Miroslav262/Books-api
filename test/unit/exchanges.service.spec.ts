import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  // @ts-ignore
} from '@nestjs/common';
import { ExchangeStatus } from '@prisma/client';

import { ExchangesService } from '../../src/modules/exchanges/exchanges.service';
import type { PrismaService } from '../../src/prisma.service';

describe('ExchangesService', () => {
  let service: ExchangesService;

  let prisma: {
    user: {
      findUnique: jest.Mock;
    };
    book: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    exchange: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
      },
      book: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      exchange: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    service = new ExchangesService(prisma as unknown as PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createRequest', () => {
    const dto = {
      fromUserId: 1,
      toUserId: 2,
      offeredBookId: 10,
      requestedBookId: 20,
    };

    it('должен создать заявку на обмен', async () => {
      const requester = { id: 1, username: 'requester' };
      const owner = { id: 2, username: 'owner' };

      const requesterBook = {
        id: 10,
        ownerId: 1,
      };

      const ownerBook = {
        id: 20,
        ownerId: 2,
      };

      const createdExchange = {
        id: 100,
        requesterId: 1,
        ownerId: 2,
        requesterBookId: 10,
        ownerBookId: 20,
        status: ExchangeStatus.PENDING,
      };

      prisma.user.findUnique
        .mockResolvedValueOnce(requester)
        .mockResolvedValueOnce(owner);

      prisma.book.findUnique
        .mockResolvedValueOnce(requesterBook)
        .mockResolvedValueOnce(ownerBook);

      prisma.exchange.create.mockResolvedValue(createdExchange);

      const result = await service.createRequest(dto, 1);

      expect(result).toEqual(createdExchange);

      expect(prisma.exchange.create).toHaveBeenCalledWith({
        data: {
          requesterId: 1,
          ownerId: 2,
          requesterBookId: 10,
          ownerBookId: 20,
          status: ExchangeStatus.PENDING,
        },
        include: {
          requester: {
            select: {
              id: true,
              username: true,
            },
          },
          owner: {
            select: {
              id: true,
              username: true,
            },
          },
          requesterBook: true,
          ownerBook: true,
        },
      });
    });

    it('должен запретить создание заявки от имени другого пользователя', async () => {
      await expect(service.createRequest(dto, 3)).rejects.toThrow(
        new ForbiddenException(
          'You cannot create an exchange request for another user',
        ),
      );

      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.exchange.create).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если заявитель не найден', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);

      await expect(service.createRequest(dto, 1)).rejects.toThrow(
        new NotFoundException('Requester not found'),
      );

      expect(prisma.exchange.create).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если владелец книги не найден', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce(null);

      await expect(service.createRequest(dto, 1)).rejects.toThrow(
        new NotFoundException('Owner not found'),
      );

      expect(prisma.exchange.create).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если предлагаемая книга не найдена', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({ id: 2 });

      prisma.book.findUnique.mockResolvedValueOnce(null);

      await expect(service.createRequest(dto, 1)).rejects.toThrow(
        new NotFoundException('Offered book not found'),
      );

      expect(prisma.exchange.create).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если запрашиваемая книга не найдена', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({ id: 2 });

      prisma.book.findUnique
        .mockResolvedValueOnce({ id: 10, ownerId: 1 })
        .mockResolvedValueOnce(null);

      await expect(service.createRequest(dto, 1)).rejects.toThrow(
        new NotFoundException('Requested book not found'),
      );

      expect(prisma.exchange.create).not.toHaveBeenCalled();
    });

    it('должен запретить обмен книгой, которая не принадлежит заявителю', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({ id: 2 });

      prisma.book.findUnique
        .mockResolvedValueOnce({ id: 10, ownerId: 3 })
        .mockResolvedValueOnce({ id: 20, ownerId: 2 });

      await expect(service.createRequest(dto, 1)).rejects.toThrow(
        new ForbiddenException('You do not own the offered book'),
      );

      expect(prisma.exchange.create).not.toHaveBeenCalled();
    });

    it('должен запретить обмен книгой, которая не принадлежит указанному владельцу', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({ id: 2 });

      prisma.book.findUnique
        .mockResolvedValueOnce({ id: 10, ownerId: 1 })
        .mockResolvedValueOnce({ id: 20, ownerId: 3 });

      await expect(service.createRequest(dto, 1)).rejects.toThrow(
        new ForbiddenException(
          'The requested book does not belong to the owner',
        ),
      );

      expect(prisma.exchange.create).not.toHaveBeenCalled();
    });

    it('должен передать ошибку базы данных при создании заявки', async () => {
      const error = new Error('Database error');

      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({ id: 2 });

      prisma.book.findUnique
        .mockResolvedValueOnce({ id: 10, ownerId: 1 })
        .mockResolvedValueOnce({ id: 20, ownerId: 2 });

      prisma.exchange.create.mockRejectedValue(error);

      await expect(service.createRequest(dto, 1)).rejects.toThrow(error);
    });
  });

  describe('getUserExchanges', () => {
    it('должен вернуть ожидающие заявки пользователя', async () => {
      const exchanges = [
        {
          id: 1,
          requesterId: 5,
          ownerId: 2,
          status: ExchangeStatus.PENDING,
        },
      ];

      prisma.exchange.findMany.mockResolvedValue(exchanges);

      const result = await service.getUserExchanges(5);

      expect(result).toEqual(exchanges);

      expect(prisma.exchange.findMany).toHaveBeenCalledWith({
        where: {
          status: ExchangeStatus.PENDING,
          OR: [{ ownerId: 5 }, { requesterId: 5 }],
        },
        include: {
          requester: {
            select: {
              id: true,
              username: true,
            },
          },
          owner: {
            select: {
              id: true,
              username: true,
            },
          },
          requesterBook: true,
          ownerBook: true,
        },
        orderBy: {
          id: 'desc',
        },
      });
    });

    it('должен вернуть пустой список, если заявок нет', async () => {
      prisma.exchange.findMany.mockResolvedValue([]);

      const result = await service.getUserExchanges(5);

      expect(result).toEqual([]);
    });

    it('должен передать ошибку базы данных вызывающему коду', async () => {
      const error = new Error('Database error');

      prisma.exchange.findMany.mockRejectedValue(error);

      await expect(service.getUserExchanges(5)).rejects.toThrow(error);
    });
  });

  describe('acceptExchange', () => {
    const exchange = {
      id: 100,
      ownerId: 2,
      requesterId: 1,
      requesterBookId: 10,
      ownerBookId: 20,
      status: ExchangeStatus.PENDING,
    };

    const requesterBook = {
      id: 10,
      ownerId: 1,
    };

    const ownerBook = {
      id: 20,
      ownerId: 2,
    };

    it('должен принять заявку и выполнить транзакцию обмена', async () => {
      prisma.exchange.findUnique.mockResolvedValue(exchange);

      prisma.book.findUnique
        .mockResolvedValueOnce(requesterBook)
        .mockResolvedValueOnce(ownerBook);

      prisma.book.update.mockResolvedValue({});
      prisma.exchange.update.mockResolvedValue({
        ...exchange,
        status: ExchangeStatus.ACCEPTED,
      });

      prisma.$transaction.mockResolvedValue([]);

      const result = await service.acceptExchange(100, 2);

      expect(result).toEqual({
        success: true,
        message: 'Exchange accepted',
      });

      expect(prisma.book.update).toHaveBeenCalledTimes(2);
      expect(prisma.exchange.update).toHaveBeenCalledWith({
        where: { id: 100 },
        data: {
          status: ExchangeStatus.ACCEPTED,
        },
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('должен выбросить NotFoundException, если заявка не найдена', async () => {
      prisma.exchange.findUnique.mockResolvedValue(null);

      await expect(service.acceptExchange(999, 2)).rejects.toThrow(
        new NotFoundException('Exchange not found'),
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('должен запретить принятие заявки посторонним пользователем', async () => {
      prisma.exchange.findUnique.mockResolvedValue(exchange);

      await expect(service.acceptExchange(100, 3)).rejects.toThrow(
        new ForbiddenException('Only the book owner can accept the exchange'),
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('должен запретить принятие заявки, которая уже не ожидает решения', async () => {
      prisma.exchange.findUnique.mockResolvedValue({
        ...exchange,
        status: ExchangeStatus.REJECTED,
      });

      await expect(service.acceptExchange(100, 2)).rejects.toThrow(
        new BadRequestException('Exchange is not pending'),
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если одна из книг не найдена', async () => {
      prisma.exchange.findUnique.mockResolvedValue(exchange);

      prisma.book.findUnique
        .mockResolvedValueOnce(requesterBook)
        .mockResolvedValueOnce(null);

      await expect(service.acceptExchange(100, 2)).rejects.toThrow(
        new NotFoundException('Exchange books not found'),
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('должен передать ошибку транзакции вызывающему коду', async () => {
      const error = new Error('Transaction failed');

      prisma.exchange.findUnique.mockResolvedValue(exchange);

      prisma.book.findUnique
        .mockResolvedValueOnce(requesterBook)
        .mockResolvedValueOnce(ownerBook);

      prisma.book.update.mockResolvedValue({});
      prisma.exchange.update.mockResolvedValue({});

      prisma.$transaction.mockRejectedValue(error);

      await expect(service.acceptExchange(100, 2)).rejects.toThrow(error);
    });
  });

  describe('rejectExchange', () => {
    const exchange = {
      id: 100,
      ownerId: 2,
      requesterId: 1,
      status: ExchangeStatus.PENDING,
    };

    it('должен отклонить заявку ее владельцем', async () => {
      prisma.exchange.findUnique.mockResolvedValue(exchange);
      prisma.exchange.update.mockResolvedValue({
        ...exchange,
        status: ExchangeStatus.REJECTED,
      });

      const result = await service.rejectExchange(100, 2);

      expect(result).toEqual({
        success: true,
        message: 'Exchange rejected',
      });

      expect(prisma.exchange.update).toHaveBeenCalledWith({
        where: { id: 100 },
        data: {
          status: ExchangeStatus.REJECTED,
        },
      });
    });

    it('должен позволить заявителю отклонить собственную заявку', async () => {
      prisma.exchange.findUnique.mockResolvedValue(exchange);
      prisma.exchange.update.mockResolvedValue({
        ...exchange,
        status: ExchangeStatus.REJECTED,
      });

      const result = await service.rejectExchange(100, 1);

      expect(result.success).toBe(true);
      expect(prisma.exchange.update).toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если заявка не найдена', async () => {
      prisma.exchange.findUnique.mockResolvedValue(null);

      await expect(service.rejectExchange(999, 2)).rejects.toThrow(
        new NotFoundException('Exchange not found'),
      );

      expect(prisma.exchange.update).not.toHaveBeenCalled();
    });

    it('должен запретить отклонение заявки посторонним пользователем', async () => {
      prisma.exchange.findUnique.mockResolvedValue(exchange);

      await expect(service.rejectExchange(100, 3)).rejects.toThrow(
        new ForbiddenException('You are not a participant of this exchange'),
      );

      expect(prisma.exchange.update).not.toHaveBeenCalled();
    });

    it('должен запретить отклонение заявки, которая уже не ожидает решения', async () => {
      prisma.exchange.findUnique.mockResolvedValue({
        ...exchange,
        status: ExchangeStatus.ACCEPTED,
      });

      await expect(service.rejectExchange(100, 2)).rejects.toThrow(
        new BadRequestException('Exchange is not pending'),
      );

      expect(prisma.exchange.update).not.toHaveBeenCalled();
    });

    it('должен передать ошибку базы данных вызывающему коду', async () => {
      const error = new Error('Database error');

      prisma.exchange.findUnique.mockResolvedValue(exchange);
      prisma.exchange.update.mockRejectedValue(error);

      await expect(service.rejectExchange(100, 2)).rejects.toThrow(error);
    });
  });
});
