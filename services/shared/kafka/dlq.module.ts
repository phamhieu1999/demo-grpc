import { Module, Global } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { DLQMessage, DLQMessageSchema } from './schemas/dlq-message.schema';
import { DeadLetterQueueHandler } from './dlq.handler';
import { DeadLetterQueueConsumer } from './dlq.consumer';
import { DeadLetterQueueService } from './dlq.service';
import { DeadLetterQueueController } from './dlq.controller';

@Global() // Global module để tất cả services có thể sử dụng
@Module({
  imports: [
    // DLQ Database Connection - sử dụng connection của service đầu tiên (user-service)
    // Hoặc có thể tạo connection riêng nếu cần
    MongooseModule.forFeature(
      [{ name: DLQMessage.name, schema: DLQMessageSchema }],
      'user', // Sử dụng connection 'user' (có thể thay đổi)
    ),
    // Kafka Producer Client
    ClientsModule.register([
      {
        name: 'KAFKA_PRODUCER',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'dlq-service-producer',
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
        },
      },
    ]),
  ],
  controllers: [DeadLetterQueueConsumer, DeadLetterQueueController],
  providers: [DeadLetterQueueHandler, DeadLetterQueueService],
  exports: [DeadLetterQueueHandler, DeadLetterQueueService], // Export để services khác sử dụng
})
export class DeadLetterQueueModule {}

