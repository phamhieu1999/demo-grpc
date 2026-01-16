import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { UserAppModule } from './app.module';

async function bootstrap() {
  // Tạo hybrid application: hỗ trợ cả REST và gRPC
  const app = await NestFactory.create(UserAppModule);

  // Kết nối gRPC microservice
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: 'user',
      protoPath: join(process.cwd(), 'proto/user.proto'),
      url: process.env.USER_SERVICE_GRPC_URL || '0.0.0.0:5001',
    },
  });

  // Kết nối Kafka microservice (consumer)
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: 'user-service',
        brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
      },
      consumer: {
        groupId: 'user-service-consumer',
      },
    },
  });

  // Enable CORS cho REST API
  app.enableCors();

  // Khởi động cả REST và gRPC
  await app.startAllMicroservices();
  await app.listen(process.env.USER_SERVICE_HTTP_PORT || 3001);

  console.log('🚀 User Service started:');
  console.log('   📡 gRPC:', process.env.USER_SERVICE_GRPC_URL || '0.0.0.0:5001');
  console.log('   🌐 REST:', `http://localhost:${process.env.USER_SERVICE_HTTP_PORT || 3001}`);
  console.log('   📨 Kafka:', process.env.KAFKA_BROKER || 'localhost:9092');
}

bootstrap();

