import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { CartController } from './cart.controller';
import { CartRestController } from './cart-rest.controller';
import { CartService } from './cart.service';
import { Cart, CartSchema } from './schemas/cart.schema';
import { ProductClientService } from './clients/product.client';
import { KafkaProducerService } from './kafka/kafka.producer';
import { KafkaConsumerService } from './kafka/kafka.consumer';
import { DeadLetterQueueHandler } from '../shared/kafka/dlq.handler';

@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: Cart.name, schema: CartSchema }],
      'cart',
    ),
    ClientsModule.register([
      {
        name: 'KAFKA_PRODUCER',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'cart-service-producer',
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
        },
      },
    ]),
  ],
  controllers: [CartController, CartRestController, KafkaConsumerService],
  providers: [CartService, ProductClientService, KafkaProducerService],
  exports: [CartService], // Export để KafkaConsumerService có thể inject
})
export class CartModule {}

