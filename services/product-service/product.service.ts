import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from './schemas/product.schema';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { KafkaProducerService } from './kafka/kafka.producer';

@Injectable()
export class ProductService {
  constructor(
    @InjectModel(Product.name, 'product') private productModel: Model<ProductDocument>, // Sử dụng connection 'product'
    private kafkaProducer: KafkaProducerService,
  ) {}

  async create(createProductDto: CreateProductDto): Promise<Product> {
    const createdProduct = new this.productModel(createProductDto);
    const savedProduct = await createdProduct.save();
    // Publish event to Kafka
    await this.kafkaProducer.publishProductCreated(savedProduct);
    return savedProduct;
  }

  async findOne(id: string): Promise<Product | null> {
    return this.productModel.findById(id).exec();
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    category?: string,
  ): Promise<{
    products: Product[];
    total: number;
    page: number;
    limit: number;
  }> {
    const skip = (page - 1) * limit;
    const query = category ? { category } : {};

    const [products, total] = await Promise.all([
      this.productModel.find(query).skip(skip).limit(limit).exec(),
      this.productModel.countDocuments(query).exec(),
    ]);

    return {
      products,
      total,
      page,
      limit,
    };
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<Product | null> {
    const updatedProduct = await this.productModel
      .findByIdAndUpdate(id, updateProductDto, { new: true })
      .exec();
    if (updatedProduct) {
      // Publish event to Kafka
      await this.kafkaProducer.publishProductUpdated(updatedProduct);
    }
    return updatedProduct;
  }

  async remove(id: string): Promise<boolean> {
    const result = await this.productModel.findByIdAndDelete(id).exec();
    if (result) {
      // Publish event to Kafka
      await this.kafkaProducer.publishProductDeleted(id);
    }
    return !!result;
  }
}

