import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { MongoClient, Db } from 'mongodb';

@Injectable()
export class MongoDBService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MongoDBService.name);

  private client: MongoClient;
  private database: Db;

  constructor() {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
      throw new Error('MONGODB_URI is not defined');
    }

    this.client = new MongoClient(uri);
  }

  async onModuleInit() {
    try {
      await this.client.connect();

      this.database = this.client.db(
        process.env.MONGODB_DATABASE ?? 'books_logs',
      );

      await this.database.command({ ping: 1 });

      this.logger.log('MongoDB connected successfully');
      this.logger.log(`Database: ${this.database.databaseName}`);
    } catch (error: unknown) {
      this.logger.error(
        'MongoDB connection failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }

  async onModuleDestroy() {
    await this.client.close();
    this.logger.log('MongoDB connection closed');
  }

  getDb(): Db {
    if (!this.database) {
      throw new Error('MongoDB is not connected');
    }

    return this.database;
  }
}
