import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { UserController } from './user.controller';
import { UserRestController } from './user-rest.controller';
import { UserService } from './user.service';
import { User, UserSchema } from './schemas/user.schema';
import { ProductClientService } from './clients/product.client';
import { KafkaProducerService } from './kafka/kafka.producer';
import { KafkaConsumerService } from './kafka/kafka.consumer';
import { DeadLetterQueueHandler } from '../shared/kafka/dlq.handler';

@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: User.name, schema: UserSchema }],
      'user', // Sử dụng connection 'user'
    ),
    // Kafka Producer Client
    ClientsModule.register([
      {
        name: 'KAFKA_PRODUCER',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'user-service-producer',
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
        },
      },
    ]),
  ],
  controllers: [UserController, UserRestController, KafkaConsumerService],
  providers: [UserService, ProductClientService, KafkaProducerService],
  exports: [UserService], // Export để KafkaConsumerService có thể inject
})
export class UserModule {}

