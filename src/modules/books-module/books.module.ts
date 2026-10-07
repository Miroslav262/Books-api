import { Module } from '@nestjs/common';

import { BooksController } from './books.controller';
import { BooksService } from './books.service';
import { PrismaModule } from '../../prisma.module';
import { FilesModule } from '../files/files.module';

@Module({
  imports: [
    PrismaModule,
    FilesModule,
  ],
  controllers: [BooksController],
  providers: [BooksService],
  exports: [BooksService],
})
export class BooksModule {}
