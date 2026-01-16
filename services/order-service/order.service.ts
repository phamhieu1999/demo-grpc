import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument, OrderStatus } from './schemas/order.schema';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { UpdateOrderStatusDto } from './dto/update-status.dto';
import { KafkaProducerService } from './kafka/kafka.producer';
import { CartClientService } from './clients/cart.client';

@Injectable()
export class OrderService {
  constructor(
    @InjectModel(Order.name, 'order')
    private orderModel: Model<OrderDocument>,
    private kafkaProducer: KafkaProducerService,
    private cartClient: CartClientService,
  ) {}

  async create(createOrderDto: CreateOrderDto): Promise<Order> {
    // Lấy cart từ Cart Service
    const cart = await this.cartClient.getCart(createOrderDto.cartId);
    if (!cart) {
      throw new Error('Cart not found');
    }

    if (!cart.items || cart.items.length === 0) {
      throw new Error('Cart is empty');
    }

    // Tính shipping fee (ví dụ: 5% của subtotal, tối thiểu 50000)
    const shippingFee = Math.max(cart.total * 0.05, 50000);
    const total = cart.total + shippingFee;

    const createdOrder = new this.orderModel({
      userId: createOrderDto.userId,
      cartId: createOrderDto.cartId,
      items: cart.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        price: item.price,
        quantity: item.quantity,
        subtotal: item.subtotal,
      })),
      subtotal: cart.total,
      shippingFee,
      total,
      status: OrderStatus.PENDING,
      shippingAddress: createOrderDto.shippingAddress,
      paymentMethod: createOrderDto.paymentMethod,
    });

    const savedOrder = await createdOrder.save();
    await this.kafkaProducer.publishOrderCreated(savedOrder);
    return savedOrder;
  }

  async findOne(id: string): Promise<Order | null> {
    return this.orderModel.findById(id).exec();
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    userId?: string,
    status?: string,
  ): Promise<{
    orders: Order[];
    total: number;
    page: number;
    limit: number;
  }> {
    const skip = (page - 1) * limit;
    const query: any = {};
    if (userId) query.userId = userId;
    if (status) query.status = status;

    const [orders, total] = await Promise.all([
      this.orderModel.find(query).skip(skip).limit(limit).exec(),
      this.orderModel.countDocuments(query).exec(),
    ]);

    return {
      orders,
      total,
      page,
      limit,
    };
  }

  async update(id: string, updateOrderDto: UpdateOrderDto): Promise<Order | null> {
    const updatedOrder = await this.orderModel
      .findByIdAndUpdate(id, updateOrderDto, { new: true })
      .exec();
    if (updatedOrder) {
      await this.kafkaProducer.publishOrderUpdated(updatedOrder);
    }
    return updatedOrder;
  }

  async updateStatus(
    id: string,
    updateStatusDto: UpdateOrderStatusDto,
  ): Promise<Order | null> {
    const updatedOrder = await this.orderModel
      .findByIdAndUpdate(id, { status: updateStatusDto.status }, { new: true })
      .exec();
    if (updatedOrder) {
      await this.kafkaProducer.publishOrderStatusUpdated(updatedOrder);
    }
    return updatedOrder;
  }

  async remove(id: string): Promise<boolean> {
    const result = await this.orderModel.findByIdAndDelete(id).exec();
    if (result) {
      await this.kafkaProducer.publishOrderDeleted(id);
    }
    return !!result;
  }
}

