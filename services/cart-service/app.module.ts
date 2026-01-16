import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { CartModule } from './cart.module';
import { DeadLetterQueueModule } from '../shared/kafka/dlq.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MongooseModule.forRoot(
      process.env.CART_MONGODB_URI || 'mongodb://localhost:27017/cart-service',
      {
        connectionName: 'cart',
      },
    ),
    DeadLetterQueueModule, // Import DLQ module
    CartModule,
  ],
})
export class CartAppModule {}

