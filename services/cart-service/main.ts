import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { CartAppModule } from './app.module';

async function bootstrap() {
  const httpPort = parseInt(process.env.CART_SERVICE_HTTP_PORT || '3003', 10);
  const grpcUrl = process.env.CART_SERVICE_GRPC_URL || '0.0.0.0:5003';

  const app = await NestFactory.create(CartAppModule);
  app.enableCors();

  // Setup gRPC microservice
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'cart',
      protoPath: join(process.cwd(), 'proto/cart.proto'),
      url: grpcUrl,
    },
  });

  // Setup Kafka microservice
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: 'cart-service',
        brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
      },
      consumer: {
        groupId: 'cart-service-consumer',
      },
    },
  });

  await app.startAllMicroservices();
  await app.listen(httpPort);

  console.log('🚀 Cart Service started:');
  console.log('   📡 gRPC:', grpcUrl);
  console.log('   🌐 REST:', `http://localhost:${httpPort}`);
  console.log('   📨 Kafka:', process.env.KAFKA_BROKER || 'localhost:9092');
}

bootstrap();

