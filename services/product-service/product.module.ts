import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ProductController } from './product.controller';
import { ProductRestController } from './product-rest.controller';
import { ProductService } from './product.service';
import { Product, ProductSchema } from './schemas/product.schema';
import { UserClientService } from './clients/user.client';
import { KafkaProducerService } from './kafka/kafka.producer';
import { KafkaConsumerService } from './kafka/kafka.consumer';
import { UserKafkaClientService } from './kafka/user-kafka.client';
import { CartKafkaClientService } from './kafka/cart-kafka.client';
import { OrderKafkaClientService } from './kafka/order-kafka.client';

@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: Product.name, schema: ProductSchema }],
      'product', // Sử dụng connection 'product'
    ),
    // Kafka Producer Client
    ClientsModule.register([
      {
        name: 'KAFKA_PRODUCER',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'product-service-producer',
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
        },
      },
    ]),
  ],
  controllers: [ProductController, ProductRestController, KafkaConsumerService],
  providers: [
    ProductService,
    UserClientService,
    KafkaProducerService,
    UserKafkaClientService,
    CartKafkaClientService,
    OrderKafkaClientService,
  ],
})
export class ProductModule {}

