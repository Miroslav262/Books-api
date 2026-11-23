import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';

import amqp, { Channel, ChannelModel } from 'amqplib';

@Injectable()
export class RabbitMQService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMQService.name);

  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;

  private readonly exchange = process.env.RABBITMQ_EXCHANGE || 'email_exchange';

  private readonly queue = process.env.RABBITMQ_QUEUE || 'email_queue';

  private readonly routingKey =
    process.env.RABBITMQ_ROUTING_KEY || 'email.register';

  async onModuleInit(): Promise<void> {
    await this.connect();
  }

  async connect(): Promise<void> {
    const url = process.env.RABBITMQ_URL || 'amqp://localhost:5672';

    this.connection = await amqp.connect(url);
    this.channel = await this.connection.createChannel();

    await this.channel.assertExchange(this.exchange, 'direct', {
      durable: true,
    });

    await this.channel.assertQueue(this.queue, { durable: true });

    await this.channel.bindQueue(this.queue, this.exchange, this.routingKey);

    this.logger.log('Connected to RabbitMQ');
    this.logger.log(`Exchange: ${this.exchange}`);
    this.logger.log(`Queue: ${this.queue}`);
    this.logger.log(`Routing key: ${this.routingKey}`);
  }

  publish(event: string, data: Record<string, unknown>): boolean {
    if (!this.channel) {
      throw new Error('RabbitMQ channel is not initialized');
    }

    return this.channel.publish(
      this.exchange,
      this.routingKey,
      Buffer.from(
        JSON.stringify({
          event,
          ...data,
        }),
      ),
      {
        persistent: true,
        contentType: 'application/json',
        timestamp: Date.now(),
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close();
    await this.connection?.close();

    this.logger.log('RabbitMQ connection closed');
  }
}
