import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cart, CartDocument } from './schemas/cart.schema';
import { CreateCartDto } from './dto/create-cart.dto';
import { UpdateCartDto } from './dto/update-cart.dto';
import { AddItemToCartDto } from './dto/add-item.dto';
import { KafkaProducerService } from './kafka/kafka.producer';
import { ProductClientService } from './clients/product.client';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(Cart.name, 'cart')
    private cartModel: Model<CartDocument>,
    private kafkaProducer: KafkaProducerService,
    private productClient: ProductClientService,
  ) {}

  async create(createCartDto: CreateCartDto): Promise<Cart> {
    const createdCart = new this.cartModel({
      userId: createCartDto.userId,
      items: [],
      total: 0,
    });
    const savedCart = await createdCart.save();
    await this.kafkaProducer.publishCartCreated(savedCart);
    return savedCart;
  }

  async findOne(id: string): Promise<Cart | null> {
    return this.cartModel.findById(id).exec();
  }

  async findByUserId(userId: string): Promise<Cart | null> {
    return this.cartModel.findOne({ userId }).exec();
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    userId?: string,
  ): Promise<{
    carts: Cart[];
    total: number;
    page: number;
    limit: number;
  }> {
    const skip = (page - 1) * limit;
    const query = userId ? { userId } : {};

    const [carts, total] = await Promise.all([
      this.cartModel.find(query).skip(skip).limit(limit).exec(),
      this.cartModel.countDocuments(query).exec(),
    ]);

    return {
      carts,
      total,
      page,
      limit,
    };
  }

  async update(id: string, updateCartDto: UpdateCartDto): Promise<Cart | null> {
    const updatedCart = await this.cartModel
      .findByIdAndUpdate(id, updateCartDto, { new: true })
      .exec();
    if (updatedCart) {
      await this.kafkaProducer.publishCartUpdated(updatedCart);
    }
    return updatedCart;
  }

  async remove(id: string): Promise<boolean> {
    const result = await this.cartModel.findByIdAndDelete(id).exec();
    if (result) {
      await this.kafkaProducer.publishCartDeleted(id);
    }
    return !!result;
  }

  async addItem(cartId: string, addItemDto: AddItemToCartDto): Promise<Cart | null> {
    const cart = await this.cartModel.findById(cartId).exec();
    if (!cart) {
      return null;
    }

    // Lấy thông tin product từ Product Service
    const product = await this.productClient.getProduct(addItemDto.productId);
    if (!product) {
      throw new Error('Product not found');
    }

    // Kiểm tra xem product đã có trong cart chưa
    const existingItemIndex = cart.items.findIndex(
      (item) => item.productId === addItemDto.productId,
    );

    if (existingItemIndex >= 0) {
      // Cập nhật quantity
      cart.items[existingItemIndex].quantity += addItemDto.quantity;
      cart.items[existingItemIndex].subtotal =
        cart.items[existingItemIndex].price * cart.items[existingItemIndex].quantity;
    } else {
      // Thêm item mới
      cart.items.push({
        productId: product.id,
        productName: product.name,
        price: product.price,
        quantity: addItemDto.quantity,
        subtotal: product.price * addItemDto.quantity,
      });
    }

    // Tính lại total
    cart.total = cart.items.reduce((sum, item) => sum + item.subtotal, 0);

    const updatedCart = await cart.save();
    await this.kafkaProducer.publishCartUpdated(updatedCart);
    return updatedCart;
  }

  async removeItem(cartId: string, productId: string): Promise<Cart | null> {
    const cart = await this.cartModel.findById(cartId).exec();
    if (!cart) {
      return null;
    }

    cart.items = cart.items.filter((item) => item.productId !== productId);
    cart.total = cart.items.reduce((sum, item) => sum + item.subtotal, 0);

    const updatedCart = await cart.save();
    await this.kafkaProducer.publishCartUpdated(updatedCart);
    return updatedCart;
  }
}

