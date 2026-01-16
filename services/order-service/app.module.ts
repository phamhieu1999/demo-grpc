import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { OrderModule } from './order.module';
import { DeadLetterQueueModule } from '../shared/kafka/dlq.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MongooseModule.forRoot(
      process.env.ORDER_MONGODB_URI || 'mongodb://localhost:27017/order-service',
      {
        connectionName: 'order',
      },
    ),
    DeadLetterQueueModule, // Import DLQ module
    OrderModule,
  ],
})
export class OrderAppModule {}

