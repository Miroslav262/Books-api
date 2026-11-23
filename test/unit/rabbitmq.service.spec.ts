// @ts-ignore
import { Logger } from '@nestjs/common';
import amqp from 'amqplib';
import { RabbitMQService } from '../../src/modules/rabbitmq/rabbitmq.service';


jest.mock('amqplib', () => ({
  __esModule: true,
  default: {
    connect: jest.fn(),
  },
}));

describe('RabbitMQService', () => {
  let service: RabbitMQService;

  let mockChannel: {
    assertExchange: jest.Mock;
    assertQueue: jest.Mock;
    bindQueue: jest.Mock;
    publish: jest.Mock;
    close: jest.Mock;
  };

  let mockConnection: {
    createChannel: jest.Mock;
    close: jest.Mock;
  };

  const mockLoggerLog = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation(() => {});

  beforeEach(() => {
    jest.clearAllMocks();

    mockChannel = {
      assertExchange: jest.fn().mockResolvedValue(undefined),
      assertQueue: jest.fn().mockResolvedValue(undefined),
      bindQueue: jest.fn().mockResolvedValue(undefined),
      publish: jest.fn().mockReturnValue(true),
      close: jest.fn().mockResolvedValue(undefined),
    };

    mockConnection = {
      createChannel: jest.fn().mockResolvedValue(mockChannel),
      close: jest.fn().mockResolvedValue(undefined),
    };

    (amqp.connect as jest.Mock).mockResolvedValue(mockConnection);

    service = new RabbitMQService();
  });

  afterAll(() => {
    mockLoggerLog.mockRestore();
  });

  describe('onModuleInit', () => {
    it('should connect to RabbitMQ during module initialization', async () => {
      await service.onModuleInit();

      expect(amqp.connect).toHaveBeenCalledWith('amqp://localhost:5672');

      expect(mockConnection.createChannel).toHaveBeenCalledTimes(1);
    });
  });

  describe('connect', () => {
    it('should connect and configure exchange, queue and binding', async () => {
      await service.connect();

      expect(amqp.connect).toHaveBeenCalledWith('amqp://localhost:5672');

      expect(mockConnection.createChannel).toHaveBeenCalledTimes(1);

      expect(mockChannel.assertExchange).toHaveBeenCalledWith(
        'email_exchange',
        'direct',
        { durable: true },
      );

      expect(mockChannel.assertQueue).toHaveBeenCalledWith('email_queue', {
        durable: true,
      });

      expect(mockChannel.bindQueue).toHaveBeenCalledWith(
        'email_queue',
        'email_exchange',
        'email.register',
      );
    });

    it('should propagate an error if RabbitMQ connection fails', async () => {
      const error = new Error('Connection failed');

      (amqp.connect as jest.Mock).mockRejectedValue(error);

      await expect(service.connect()).rejects.toThrow(error);

      expect(mockConnection.createChannel).not.toHaveBeenCalled();
    });

    it('should propagate an error if channel creation fails', async () => {
      const error = new Error('Channel creation failed');

      mockConnection.createChannel.mockRejectedValue(error);

      await expect(service.connect()).rejects.toThrow(error);
    });

    it('should propagate an error if exchange assertion fails', async () => {
      const error = new Error('Exchange assertion failed');

      mockChannel.assertExchange.mockRejectedValue(error);

      await expect(service.connect()).rejects.toThrow(error);

      expect(mockChannel.assertQueue).not.toHaveBeenCalled();
    });

    it('should propagate an error if queue assertion fails', async () => {
      const error = new Error('Queue assertion failed');

      mockChannel.assertQueue.mockRejectedValue(error);

      await expect(service.connect()).rejects.toThrow(error);

      expect(mockChannel.bindQueue).not.toHaveBeenCalled();
    });

    it('should propagate an error if queue binding fails', async () => {
      const error = new Error('Queue binding failed');

      mockChannel.bindQueue.mockRejectedValue(error);

      await expect(service.connect()).rejects.toThrow(error);
    });
  });

  describe('publish', () => {
    it('should publish a message to RabbitMQ', async () => {
      await service.connect();

      const event = 'user.registered';

      const data = {
        userId: 1,
        email: 'test@example.com',
        username: 'testuser',
      };

      const result = service.publish(event, data);

      expect(mockChannel.publish).toHaveBeenCalledWith(
        'email_exchange',
        'email.register',
        expect.any(Buffer),
        expect.objectContaining({
          persistent: true,
          contentType: 'application/json',
          timestamp: expect.any(Number),
        }),
      );

      const publishedMessage = mockChannel.publish.mock.calls[0][2];

      expect(JSON.parse(publishedMessage.toString())).toEqual({
        event,
        ...data,
      });

      expect(result).toBe(true);
    });

    it('should return false if the channel signals backpressure', async () => {
      await service.connect();

      mockChannel.publish.mockReturnValue(false);

      const result = service.publish('user.registered', {
        userId: 1,
      });

      expect(result).toBe(false);
    });

    it('should throw an error if channel is not initialized', () => {
      expect(() => service.publish('user.registered', { userId: 1 })).toThrow(
        'RabbitMQ channel is not initialized',
      );

      expect(mockChannel.publish).not.toHaveBeenCalled();
    });
  });

  describe('onModuleDestroy', () => {
    it('should close channel and connection', async () => {
      await service.connect();

      await service.onModuleDestroy();

      expect(mockChannel.close).toHaveBeenCalledTimes(1);
      expect(mockConnection.close).toHaveBeenCalledTimes(1);
    });

    it('should not fail if channel and connection are not initialized', async () => {
      await expect(service.onModuleDestroy()).resolves.toBeUndefined();

      expect(mockChannel.close).not.toHaveBeenCalled();
      expect(mockConnection.close).not.toHaveBeenCalled();
    });

    it('should propagate an error if channel closing fails', async () => {
      const error = new Error('Channel closing failed');

      await service.connect();

      mockChannel.close.mockRejectedValue(error);

      await expect(service.onModuleDestroy()).rejects.toThrow(error);

      expect(mockConnection.close).not.toHaveBeenCalled();
    });
  });
});
