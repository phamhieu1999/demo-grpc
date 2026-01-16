import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { ProductModule } from './product.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    // Product Service Database Connection
    MongooseModule.forRoot(
      process.env.PRODUCT_MONGODB_URI || 'mongodb://localhost:27017/product-service',
      {
        connectionName: 'product',
      },
    ),
    ProductModule,
  ],
})
export class ProductAppModule {}

