import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { OrderAppModule } from './app.module';

async function bootstrap() {
  const httpPort = parseInt(process.env.ORDER_SERVICE_HTTP_PORT || '3004', 10);
  const grpcUrl = process.env.ORDER_SERVICE_GRPC_URL || '0.0.0.0:5004';

  const app = await NestFactory.create(OrderAppModule);
  app.enableCors();

  // Setup gRPC microservice
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'order',
      protoPath: join(process.cwd(), 'proto/order.proto'),
      url: grpcUrl,
    },
  });

  // Setup Kafka microservice
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: 'order-service',
        brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
      },
      consumer: {
        groupId: 'order-service-consumer',
      },
    },
  });

  await app.startAllMicroservices();
  await app.listen(httpPort);

  console.log('🚀 Order Service started:');
  console.log('   📡 gRPC:', grpcUrl);
  console.log('   🌐 REST:', `http://localhost:${httpPort}`);
  console.log('   📨 Kafka:', process.env.KAFKA_BROKER || 'localhost:9092');
}

bootstrap();

