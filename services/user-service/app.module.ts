import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { UserModule } from './user.module';
import { DeadLetterQueueModule } from '../shared/kafka/dlq.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    // User Service Database Connection
    MongooseModule.forRoot(
      process.env.USER_MONGODB_URI || 'mongodb://localhost:27017/user-service',
      {
        connectionName: 'user',
      },
    ),
    DeadLetterQueueModule, // Import DLQ module (sử dụng connection 'user')
    UserModule,
  ],
})
export class UserAppModule {}

