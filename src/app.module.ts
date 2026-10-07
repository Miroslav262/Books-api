import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma.module';
import { BooksModule } from './modules/books-module/books.module';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { ExchangesModule } from './modules/exchanges/exchanges.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { QuotesModule } from './modules/quotes/quotes.module';


@Module({
  imports: [
    PrismaModule,
    UsersModule,
    BooksModule,
    AuthModule,
    ExchangesModule,
    ReviewsModule,
    QuotesModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
