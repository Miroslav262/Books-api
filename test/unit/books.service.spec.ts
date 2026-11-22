import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { BooksService } from '../../src/modules/books/books.service';
import type { PrismaService } from '../../src/prisma.service';
import type { FilesService } from '../../src/modules/files/files.service';

describe('BooksService', () => {
  let service: BooksService;

  let prisma: {
    book: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    user: {
      findUnique: jest.Mock;
    };
  };

  let filesService: {
    deleteFile: jest.Mock;
    saveBookImage: jest.Mock;
    getBookImage: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      book: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
      },
    };

    filesService = {
      deleteFile: jest.fn(),
      saveBookImage: jest.fn(),
      getBookImage: jest.fn(),
    };

    service = new BooksService(
      prisma as unknown as PrismaService,
      filesService as unknown as FilesService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getBooks', () => {
    it('должен вернуть список книг', async () => {
      const books = [
        { id: 1, title: 'Clean Code', author: 'Robert Martin' },
        { id: 2, title: 'Effective Java', author: 'Joshua Bloch' },
      ];

      prisma.book.findMany.mockResolvedValue(books);

      const result = await service.getBooks();

      expect(result).toEqual(books);
      expect(prisma.book.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: { id: 'asc' },
      });
    });

    it('должен вернуть пустой список, если книг нет', async () => {
      prisma.book.findMany.mockResolvedValue([]);

      const result = await service.getBooks();

      expect(result).toEqual([]);
    });

    it('должен искать книги по названию или автору без учета регистра', async () => {
      prisma.book.findMany.mockResolvedValue([]);

      await service.getBooks('clean');

      expect(prisma.book.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            {
              title: {
                contains: 'clean',
                mode: 'insensitive',
              },
            },
            {
              author: {
                contains: 'clean',
                mode: 'insensitive',
              },
            },
          ],
        },
        orderBy: { id: 'asc' },
      });
    });

    it('должен передать ошибку базы данных вызывающему коду', async () => {
      const error = new Error('Database error');
      prisma.book.findMany.mockRejectedValue(error);

      await expect(service.getBooks()).rejects.toThrow(error);
    });
  });

  describe('getBook', () => {
    it('должен вернуть книгу по идентификатору', async () => {
      const book = { id: 1, title: 'Clean Code' };
      prisma.book.findUnique.mockResolvedValue(book);

      const result = await service.getBook(1);

      expect(result).toEqual(book);
      expect(prisma.book.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('должен выбросить NotFoundException, если книга не найдена', async () => {
      prisma.book.findUnique.mockResolvedValue(null);

      await expect(service.getBook(999)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );
    });
  });

  describe('createBook', () => {
    const dto = {
      title: 'Clean Code',
      author: 'Robert Martin',
      genre: 'Programming',
      condition: 'NEW',
      price: 30,
      exchangeAvailable: true,
      description: 'A programming book',
    } as any;

    it('должен создать книгу для существующего пользователя', async () => {
      const owner = { id: 1, username: 'user1' };
      const createdBook = { id: 10, ...dto, ownerId: 1 };

      prisma.user.findUnique.mockResolvedValue(owner);
      prisma.book.create.mockResolvedValue(createdBook);

      const result = await service.createBook(dto, 1);

      expect(result).toEqual(createdBook);
      expect(prisma.book.create).toHaveBeenCalledWith({
        data: {
          ...dto,
          description: 'A programming book',
          ownerId: 1,
          inCatalog: false,
        },
      });
    });

    it('должен выбросить NotFoundException, если владелец не существует', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.createBook(dto, 999)).rejects.toThrow(
        new NotFoundException('Owner not found'),
      );

      expect(prisma.book.create).not.toHaveBeenCalled();
    });

    it('должен использовать пустое описание, если оно не указано', async () => {
      const dtoWithoutDescription = {
        ...dto,
        description: undefined,
      };

      prisma.user.findUnique.mockResolvedValue({ id: 1 });
      prisma.book.create.mockResolvedValue({ id: 10 });

      await service.createBook(dtoWithoutDescription, 1);

      expect(prisma.book.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          description: '',
        }),
      });
    });
  });

  describe('buyBook', () => {
    it('должен передать книгу новому владельцу', async () => {
      const book = { id: 1, ownerId: 2 };

      prisma.book.findUnique.mockResolvedValue(book);
      prisma.book.update.mockResolvedValue({
        ...book,
        ownerId: 3,
        inCatalog: false,
      });

      const result = await service.buyBook(1, 3);

      expect(result.ownerId).toBe(3);
      expect(prisma.book.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          ownerId: 3,
          inCatalog: false,
        },
      });
    });

    it('должен запретить покупку собственной книги', async () => {
      prisma.book.findUnique.mockResolvedValue({
        id: 1,
        ownerId: 3,
      });

      await expect(service.buyBook(1, 3)).rejects.toThrow(
        new BadRequestException('You cannot buy your own book'),
      );

      expect(prisma.book.update).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если книга не найдена', async () => {
      prisma.book.findUnique.mockResolvedValue(null);

      await expect(service.buyBook(999, 3)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );
    });
  });

  describe('publishBook', () => {
    it('должен опубликовать книгу ее владельца', async () => {
      prisma.book.findUnique.mockResolvedValue({
        id: 1,
        ownerId: 5,
      });
      prisma.book.update.mockResolvedValue({
        id: 1,
        inCatalog: true,
        exchangeAvailable: true,
      });

      const result = await service.publishBook(1, 5);

      expect(result.inCatalog).toBe(true);
      expect(prisma.book.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          inCatalog: true,
          exchangeAvailable: true,
        },
      });
    });

    it('должен запретить публикацию чужой книги', async () => {
      prisma.book.findUnique.mockResolvedValue({
        id: 1,
        ownerId: 5,
      });

      await expect(service.publishBook(1, 10)).rejects.toThrow(
        new ForbiddenException('You are not the owner of this book'),
      );

      expect(prisma.book.update).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если книга не найдена', async () => {
      prisma.book.findUnique.mockResolvedValue(null);

      await expect(service.publishBook(999, 5)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );
    });
  });

  describe('updateBook', () => {
    it('должен обновить книгу владельца', async () => {
      const dto = { title: 'Updated title' };

      prisma.book.findUnique.mockResolvedValue({
        id: 1,
        ownerId: 5,
      });
      prisma.book.update.mockResolvedValue({
        id: 1,
        ownerId: 5,
        title: 'Updated title',
      });

      const result = await service.updateBook(1, dto, 5);

      expect(result.title).toBe('Updated title');
      expect(prisma.book.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: dto,
      });
    });

    it('должен запретить обновление чужой книги', async () => {
      prisma.book.findUnique.mockResolvedValue({
        id: 1,
        ownerId: 5,
      });

      await expect(
        service.updateBook(1, { title: 'New title' }, 10),
      ).rejects.toThrow(
        new ForbiddenException('You are not the owner of this book'),
      );

      expect(prisma.book.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteBook', () => {
    it('должен удалить книгу владельца', async () => {
      const book = { id: 1, ownerId: 5 };

      prisma.book.findUnique.mockResolvedValue(book);
      prisma.book.delete.mockResolvedValue(book);

      const result = await service.deleteBook(1, 5);

      expect(result).toEqual(book);
      expect(prisma.book.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('должен запретить удаление чужой книги', async () => {
      prisma.book.findUnique.mockResolvedValue({
        id: 1,
        ownerId: 5,
      });

      await expect(service.deleteBook(1, 10)).rejects.toThrow(
        new ForbiddenException('You are not the owner of this book'),
      );

      expect(prisma.book.delete).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если книга не найдена', async () => {
      prisma.book.findUnique.mockResolvedValue(null);

      await expect(service.deleteBook(999, 5)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );
    });
  });

  describe('getBookImage', () => {
    it('должен вернуть файл изображения и его путь', async () => {
      const file = Buffer.from('image');
      const imagePath = 'books/1.jpg';

      prisma.book.findUnique.mockResolvedValue({
        image: imagePath,
      });
      filesService.getBookImage.mockResolvedValue(file);

      const result = await service.getBookImage(1);

      expect(result).toEqual({
        file,
        path: imagePath,
      });
      expect(filesService.getBookImage).toHaveBeenCalledWith(imagePath);
    });

    it('должен выбросить NotFoundException, если книга не найдена', async () => {
      prisma.book.findUnique.mockResolvedValue(null);

      await expect(service.getBookImage(999)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );

      expect(filesService.getBookImage).not.toHaveBeenCalled();
    });

    it('должен выбросить NotFoundException, если у книги нет изображения', async () => {
      prisma.book.findUnique.mockResolvedValue({
        image: null,
      });

      await expect(service.getBookImage(1)).rejects.toThrow(
        new NotFoundException('Book image not found'),
      );
    });
  });

  describe('updateBookImage', () => {
    it('должен сохранить изображение и обновить путь в базе данных', async () => {
      const buffer = Buffer.from('image');
      const imagePath = 'books/1.jpg';

      prisma.book.findUnique.mockResolvedValue({
        id: 1,
        image: null,
      });
      filesService.saveBookImage.mockResolvedValue(imagePath);
      prisma.book.update.mockResolvedValue({
        id: 1,
        image: imagePath,
      });

      const result = await service.updateBookImage(1, buffer, '.jpg');

      expect(filesService.saveBookImage).toHaveBeenCalledWith(
        1,
        buffer,
        '.jpg',
      );
      expect(result.image).toBe(imagePath);
    });

    it('должен удалить старое изображение перед сохранением нового', async () => {
      const buffer = Buffer.from('new image');

      prisma.book.findUnique.mockResolvedValue({
        id: 1,
        image: 'books/old.jpg',
      });
      filesService.deleteFile.mockResolvedValue(undefined);
      filesService.saveBookImage.mockResolvedValue('books/new.jpg');
      prisma.book.update.mockResolvedValue({
        id: 1,
        image: 'books/new.jpg',
      });

      await service.updateBookImage(1, buffer, '.jpg');

      expect(filesService.deleteFile).toHaveBeenCalledWith('books/old.jpg');

      expect(filesService.deleteFile).toHaveBeenCalledTimes(1);
      expect(filesService.saveBookImage).toHaveBeenCalledTimes(1);

      expect(filesService.deleteFile.mock.invocationCallOrder[0]).toBeLessThan(
        filesService.saveBookImage.mock.invocationCallOrder[0],
      );
    });

    it('должен выбросить NotFoundException, если книга не найдена', async () => {
      prisma.book.findUnique.mockResolvedValue(null);

      await expect(
        service.updateBookImage(999, Buffer.from('image'), '.jpg'),
      ).rejects.toThrow(new NotFoundException('Book not found'));

      expect(filesService.saveBookImage).not.toHaveBeenCalled();
    });
  });
});
