import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { ProductAppModule } from './app.module';

async function bootstrap() {
  // Tạo hybrid application: hỗ trợ cả REST và gRPC
  const app = await NestFactory.create(ProductAppModule);

  // Kết nối gRPC microservice
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'product',
      protoPath: join(process.cwd(), 'proto/product.proto'),
      url: process.env.PRODUCT_SERVICE_GRPC_URL || '0.0.0.0:5002',
    },
  });

  // Kết nối Kafka microservice (consumer)
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: 'product-service',
        brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
      },
      consumer: {
        groupId: 'product-service-consumer',
      },
    },
  });

  // Enable CORS cho REST API
  app.enableCors();

  // Khởi động cả REST và gRPC
  await app.startAllMicroservices();
  await app.listen(process.env.PRODUCT_SERVICE_HTTP_PORT || 3002);

  console.log('🚀 Product Service started:');
  console.log('   📡 gRPC:', process.env.PRODUCT_SERVICE_GRPC_URL || '0.0.0.0:5002');
  console.log('   🌐 REST:', `http://localhost:${process.env.PRODUCT_SERVICE_HTTP_PORT || 3002}`);
  console.log('   📨 Kafka:', process.env.KAFKA_BROKER || 'localhost:9092');
}

bootstrap();

