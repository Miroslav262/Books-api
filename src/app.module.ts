import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma.module';
import { BooksModule } from './modules/books-module/books.module';

@Module({
  imports: [PrismaModule,
  BooksModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
